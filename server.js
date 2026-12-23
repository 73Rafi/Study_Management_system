const express = require("express"),
  helmet = require("helmet"),
  bcrypt = require("bcrypt"),
  { rateLimit } = require("express-rate-limit"),
  path = require("node:path"),
  store = require("./database"),
  crypto = require("node:crypto");
const app = express(),
  sessions = new Map();
app.use(
  helmet({
    strictTransportSecurity: false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }),
  express.static(path.join(__dirname, "public")),
);
// The OCR worker loads its WebAssembly core and language models from this origin.
const moduleDir = path.join(__dirname, "node_modules");
app.use(
  "/ocr/js",
  express.static(path.join(moduleDir, "tesseract.js/dist"), {
    setHeaders(res) {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' data:",
      );
    },
  }),
);
app.use("/ocr/core", express.static(path.join(moduleDir, "tesseract.js-core")));
for (const lang of ["eng", "ben"]) {
  app.get("/ocr/lang/" + lang + ".traineddata.gz", (req, res) =>
    res.sendFile(
      path.join(
        moduleDir,
        "@tesseract.js-data",
        lang,
        "4.0.0_best_int",
        lang + ".traineddata.gz",
      ),
    ),
  );
}
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.headers["sec-fetch-site"] === "cross-site")
    )
      return res.sendStatus(403);
    next();
  },
  express.json({ limit: "2mb" }),
);
const token = (req) =>
  req.headers.cookie?.match(/(?:^|; *)nest=([0-9a-f]+)/)?.[1];
const ttl = 12 * 3600000;
setInterval(() => {
  for (const [id, s] of sessions) if (s.until < Date.now()) sessions.delete(id);
}, 600000).unref();
app.post(
  ["/api/signup", "/api/login"],
  rateLimit({ windowMs: 600000, limit: 25 }),
  async (req, res) => {
    const { username, password } = req.body;
    if (
      typeof username !== "string" ||
      !/^[-_.\p{L}\p{M}0-9]{3,32}$/u.test(username) ||
      typeof password !== "string" ||
      password.length < 10 ||
      Buffer.byteLength(password) > 72
    )
      return res
        .status(400)
        .send(
          "Use a username of 3–32 letters, digits, dots, underscores or hyphens and a password of 10+ characters (max 72 bytes).",
        );
    const find = () => store.find(username);
    let u = find();
    if (req.path.endsWith("signup")) {
      const hash = await bcrypt.hash(password, 12);
      if (find()) return res.status(409).send("Username unavailable.");
      store.create(username, hash);
      u = find();
    } else if (
      !(await bcrypt.compare(
        password,
        u?.hash || "$2b$12$" + "a".repeat(53),
      )) ||
      !u
    )
      return res.status(401).send("Incorrect username or password.");
    establishSession(req, res, u);
  },
);
function reply({ id, username, version }, res) {
  const state = store.readState(id);
  res.json({ username, state, version, ai: !!process.env.OPENAI_API_KEY });
}
function establishSession(req, res, u) {
  sessions.delete(token(req));
  const id = crypto.randomBytes(32).toString("hex");
  sessions.set(id, { userId: u.id, until: Date.now() + ttl });
  res.cookie("nest", id, {
    httpOnly: true,
    sameSite: "strict",
    secure:
      req.secure ||
      req.headers["x-forwarded-proto"] === "https" ||
      process.env.NODE_ENV === "production",
    maxAge: ttl,
  });
  reply(u, res);
}
app.post(
  "/api/sso/login",
  rateLimit({ windowMs: 600000, limit: 20 }),
  async (req, res) => {
    const { ticket } = req.body || {};
    const secret = process.env.STUDYNEST_SSO_SECRET;
    const exchangeUrl = process.env.SCHOOL_SSO_EXCHANGE_URL;
    if (!secret || !exchangeUrl) return res.status(503).send("School sign-in is not configured.");
    if (typeof ticket !== "string" || !/^[A-Za-z0-9_-]{40,100}$/.test(ticket))
      return res.status(400).send("Invalid or expired school sign-in ticket.");

    let endpoint;
    try {
      endpoint = new URL(exchangeUrl);
    } catch {
      return res.status(503).send("School sign-in is not configured.");
    }
    if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost")
      return res.status(503).send("School sign-in requires HTTPS.");

    let schoolUser;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "devloop-sms",
          "X-StudyNest-SSO-Secret": secret,
        },
        body: JSON.stringify({ ticket }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return res.status(401).send("School sign-in ticket is invalid or expired.");
      schoolUser = (await response.json()).user;
    } catch (error) {
      const reason = error?.cause?.code || error?.name || "exchange_failed";
      console.error(`[sso] School ticket exchange failed: ${reason}`);
      const message = process.env.NODE_ENV === "production"
        ? "Could not verify the school sign-in. Try again."
        : `Could not verify the school sign-in (${reason}). Check SCHOOL_SSO_EXCHANGE_URL and the school server.`;
      return res.status(503).send(message);
    }

    if (
      !schoolUser ||
      schoolUser.role !== "student" ||
      !Number.isSafeInteger(schoolUser.school_id) ||
      !Number.isSafeInteger(schoolUser.grade) ||
      typeof schoolUser.student_code !== "string" ||
      !/^[\p{L}\p{M}0-9_-]{1,40}$/u.test(schoolUser.student_code) ||
      typeof schoolUser.sub !== "string" ||
      schoolUser.sub !== `school:${schoolUser.school_id}:student:${schoolUser.student_code}` ||
      typeof schoolUser.name !== "string" ||
      typeof schoolUser.school_name !== "string"
    )
      return res.status(401).send("School returned an invalid student identity.");

    let u = store.findSsoIdentity(schoolUser.sub);
    if (!u) {
      const passwordHash = await bcrypt.hash(crypto.randomBytes(48).toString("base64url"), 12);
      try {
        u = store.createSsoIdentity({
          subject: schoolUser.sub,
          schoolId: schoolUser.school_id,
          studentCode: schoolUser.student_code,
          name: schoolUser.name.slice(0, 120),
          schoolName: schoolUser.school_name.slice(0, 120),
          grade: schoolUser.grade,
          hash: passwordHash,
        });
      } catch {
        u = store.findSsoIdentity(schoolUser.sub);
        if (!u) return res.status(503).send("Could not create the StudyNest account. Try again.");
      }
    }
    u = store.syncSsoProfile(schoolUser.sub, schoolUser.grade, schoolUser.school_name) || u;
    establishSession(req, res, u);
  },
);
app.use("/api", (req, res, next) => {
  let s = sessions.get(token(req));
  if (!s || s.until < Date.now())
    return res.status(401).send("Sign in again to continue.");
  req.user = store.byId(s.userId);
  next();
});
app.get("/api/me", (q, r) => reply(q.user, r));
require("./tutor")(app);
app.post("/api/logout", (q, r) => {
  sessions.delete(token(q));
  r.clearCookie("nest").json({});
});
app.put("/api/state", (q, r) => {
  const { state, version } = q.body,
    u = q.user;
  if (q.body.username !== u.username || version !== u.version)
    return r
      .status(409)
      .send("Data changed in another window. Reload before editing.");
  if (!store.update(u.id, version, state))
    return r
      .status(409)
      .send("Data changed in another window. Reload before editing.");
  r.json({ version: version + 1 });
});
app.post(
  "/api/coach",
  rateLimit({ limit: 10, windowMs: 3600000 }),
  async (q, r) => {
    if (!process.env.OPENAI_API_KEY) return r.sendStatus(503);
    const data = Object.fromEntries(
      [
        "level",
        "score",
        "pendingTopics",
        "minutes",
        "water",
        "meals",
        "gpa",
        "max",
      ].map((k) => [k, Number(q.body[k])]),
    );
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        store: false,
        instructions:
          "Coach a Bangladesh student. Level 0 grades 5-7, 1 grades 8-10, 2 grades 11-12, 3 university. Give a friendly 90-word plan to improve weakest course (score percent, -1 missing) and GPA, one practical revision exercise, and gentle everyday wellness idea. Water ml, meals and minutes are partial logs today, never infer deficiencies. No medical advice, intake targets, or dieting.",
        input: JSON.stringify(data),
      }),
      signal: AbortSignal.timeout(20000),
    });
    const answer = (await response.json()).output?.find(
      (o) => o.type === "message",
    )?.content[0]?.text;
    if (!answer)
      return r.status(503).send("AI unavailable. Use the local plan below.");
    r.json({ answer });
  },
);
app.use((err, q, r, next) =>
  r
    .status(err.status || 500)
    .send("Request failed. Check your data and try again."),
);
const server = app.listen(process.env.PORT || 3000, "0.0.0.0");
server.once("listening", () => {
  console.log(`StudyNest is running at http://localhost:${server.address().port}`);
});
