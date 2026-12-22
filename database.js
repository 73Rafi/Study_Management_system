const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const root = __dirname;
const filename =
  process.env.DATABASE_PATH ||
  (process.env.USER_FILE
    ? process.env.USER_FILE + ".sqlite"
    : path.join(root, "data", "studynest.sqlite"));
fs.mkdirSync(path.dirname(filename), { recursive: true });
const db = new DatabaseSync(filename);
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA foreign_keys=ON;
  PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, username TEXT NOT NULL, login_key TEXT NOT NULL UNIQUE,
    hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id), name TEXT NOT NULL, level INTEGER NOT NULL,
    remind INTEGER NOT NULL, institution TEXT NOT NULL, goal TEXT NOT NULL, grading_text TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS grading_bands (
    user_id INTEGER REFERENCES users(id), minimum REAL NOT NULL, points REAL NOT NULL,
    PRIMARY KEY(user_id, minimum)
  );
  CREATE TABLE IF NOT EXISTS completed_topics (
    user_id INTEGER REFERENCES users(id), course_id TEXT NOT NULL, topic INTEGER NOT NULL,
    PRIMARY KEY(user_id, course_id, topic)
  );
  CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS water_goals (
    user_id INTEGER PRIMARY KEY REFERENCES users(id), daily_ml INTEGER NOT NULL CHECK (daily_ml > 0)
  );
`);
const columns = {
  tasks: ["name", "date", "time", "course", "priority", "done"],
  events: [
    "name",
    "date",
    "start",
    "end",
    "course",
    "kind",
    "location",
    "repeat",
    "until",
  ],
  notes: ["name", "course", "kind", "body"],
  courses: ["name", "credits", "syllabus"],
  logs: ["name", "date", "course", "type", "amount"],
  results: ["course", "term", "kind", "score", "total", "weight"],
  reports: ["term", "kind", "score", "total"],
};
const records = {};
for (const [table, fields] of Object.entries(columns)) {
  // Columns without type affinity preserve both text form values and numeric legacy values.
  const names = ["id", ...fields].map((n) => '"' + n + '"').join(", ");
  db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
    user_id INTEGER REFERENCES users(id), position INTEGER NOT NULL, ${names}, PRIMARY KEY(user_id, id))`);
  records[table] = {
    clear: db.prepare(`DELETE FROM ${table} WHERE user_id=?`),
    insert: db.prepare(
      `INSERT INTO ${table} (user_id, position, ${names}) VALUES (${Array(
        fields.length + 3,
      )
        .fill("?")
        .join(",")})`,
    ),
    list: db.prepare(
      `SELECT ${names} FROM ${table} WHERE user_id=? ORDER BY position`,
    ),
  };
}
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}
function writeState(id, state) {
  if (
    !state ||
    typeof state.name !== "string" ||
    ![0, 1, 2, 3].includes(state.level) ||
    typeof state.scale !== "string" ||
    !Object.keys(columns).every((k) =>
      Array.isArray(k === "reports" ? (state[k] ?? []) : state[k]),
    )
  )
    invalid("Invalid workspace.");
  const bands = state.scale
    .split(",")
    .map((b) => {
      if (!/^\s*\d+(\.\d+)?\s*:\s*\d+(\.\d+)?\s*$/.test(b))
        invalid("Invalid grading band.");
      return b.split(":").map(Number);
    })
    .sort((a, b) => a[0] - b[0]);
  if (
    bands[0][0] !== 0 ||
    bands.some(
      ([m, p], i) =>
        m > 100 ||
        !Number.isFinite(p) ||
        (i && (m === bands[i - 1][0] || p < bands[i - 1][1])),
    )
  )
    invalid("Invalid grading scale.");
  for (const [k, max] of [
    ["gradingText", 30000],
    ["institution", 120],
    ["goal", 240],
  ]) {
    if (
      state[k] != null &&
      (typeof state[k] !== "string" || state[k].length > max)
    )
      invalid("Invalid profile field.");
  }
  db.prepare("INSERT OR REPLACE INTO profiles VALUES (?,?,?,?,?,?,?)").run(
    id,
    state.name,
    state.level,
    Number(!!state.remind),
    state.institution ?? "",
    state.goal ?? "",
    state.gradingText ?? "",
  );
  if (Object.hasOwn(state, "waterGoalMl")) {
    const goal = state.waterGoalMl;
    if (goal === null) {
      db.prepare("DELETE FROM water_goals WHERE user_id=?").run(id);
    } else {
      if (!Number.isSafeInteger(goal) || goal <= 0) invalid("Invalid water goal.");
      db.prepare("INSERT OR REPLACE INTO water_goals (user_id, daily_ml) VALUES (?,?)").run(id, goal);
    }
  }
  db.prepare("DELETE FROM grading_bands WHERE user_id=?").run(id);
  const addBand = db.prepare("INSERT INTO grading_bands VALUES (?,?,?)");
  for (const [min, points] of bands) addBand.run(id, min, points);
  db.prepare("DELETE FROM completed_topics WHERE user_id=?").run(id);
  const addTopic = db.prepare("INSERT INTO completed_topics VALUES (?,?,?)");
  for (const [table, fields] of Object.entries(columns)) {
    const ops = records[table];
    ops.clear.run(id);
    for (const [i, item] of (state[table] ?? []).entries()) {
      if (!item || typeof item.id !== "string") invalid("Missing entry ID.");
      const values = fields.map((k) =>
        typeof item[k] === "boolean" ? Number(item[k]) : (item[k] ?? null),
      );
      ops.insert.run(id, i, item.id, ...values);
      if (table === "courses")
        for (const index of item.done ?? []) addTopic.run(id, item.id, index);
    }
  }
}
function readState(id) {
  const state = db
    .prepare(
      "SELECT name,level,remind,institution,goal,grading_text AS gradingText FROM profiles WHERE user_id=?",
    )
    .get(id);
  if (!state) return null;
  state.remind = !!state.remind;
  state.waterGoalMl = db.prepare("SELECT daily_ml FROM water_goals WHERE user_id=?").get(id)?.daily_ml ?? null;
  state.scale = db
    .prepare(
      "SELECT minimum,points FROM grading_bands WHERE user_id=? ORDER BY minimum DESC",
    )
    .all(id)
    .map((b) => b.minimum + ":" + b.points)
    .join(",");
  for (const [table, ops] of Object.entries(records)) {
    state[table] = ops.list
      .all(id)
      .map((row) =>
        Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)),
      );
  }
  for (const task of state.tasks) task.done = !!task.done;
  const topics = db.prepare(
    "SELECT topic FROM completed_topics WHERE user_id=? AND course_id=? ORDER BY topic",
  );
  for (const c of state.courses)
    c.done = topics.all(id, c.id).map((row) => row.topic);
  return state;
}
const addUser = db.prepare(
  "INSERT INTO users (username,login_key,hash,version) VALUES (?,?,?,?)",
);
transaction(() => {
  if (db.prepare("SELECT 1 FROM migrations WHERE name='legacy-users'").get())
    return;
  const legacy =
    process.env.LEGACY_USER_FILE ??
    (process.env.DATABASE_PATH
      ? ""
      : process.env.USER_FILE || path.join(root, "users.json"));
  if (legacy && fs.existsSync(legacy)) {
    for (const old of JSON.parse(fs.readFileSync(legacy, "utf8"))) {
      const { lastInsertRowid } = addUser.run(
        old.username,
        old.username.toLowerCase(),
        old.hash,
        old.version,
      );
      if (old.state) writeState(lastInsertRowid, old.state);
    }
  }
  db.prepare("INSERT INTO migrations VALUES ('legacy-users')").run();
});
module.exports = {
  find: (name) =>
    db.prepare("SELECT * FROM users WHERE login_key=?").get(name.toLowerCase()),
  byId: (id) => db.prepare("SELECT * FROM users WHERE id=?").get(id),
  create: (name, hash) => addUser.run(name, name.toLowerCase(), hash, 0),
  readState,
  update: (id, version, state) =>
    transaction(() => {
      const result = db
        .prepare("UPDATE users SET version=version+1 WHERE id=? AND version=?")
        .run(id, version);
      if (!result.changes) return false;
      writeState(id, state);
      return true;
    }),
};
