const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  app = $("#app");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const ic = (name, n = 19) =>
  `<i data-lucide="${name}" width="${n}" height="${n}"></i>`;
const btn = (a, t, i = "", c = "", label = "") =>
  `<button type="button" class="${c}" data-action="${esc(a)}" ${label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : ""}>${i ? ic(i) : ""}${t}</button>`;
const plus = (a, t) => btn(a, t, "plus", "primary"),
  arrow = (a, t = "View all") => btn(a, t + ic("arrow-right", 16), "", "link");
const row = (...x) => '<div class="row">' + x.join("") + "</div>",
  empty = (t) => '<p class="empty">' + t + "</p>";
const icons = () => lucide.createIcons({ attrs: { "stroke-width": 1.85 } });
const date = (d = new Date()) =>
    new Date(+d + 21600000).toISOString().slice(0, 10),
  shift = (d, n) => date(new Date(Date.parse(d) + 86400000 * n)),
  day = (d) => new Date(d).getUTCDay();
let today = date(),
  cursor = today;
const fmt = (d, opts = { day: "numeric", month: "short" }) =>
  new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
const time = (t) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2, 5) +
      (+t.slice(0, 2) < 12 ? " AM" : " PM")
    : "";
const levels = ["Class 5–7", "Class 8–10", "Class 11–12", "University"],
  pages = [
    "Dashboard",
    "My Tasks",
    "Schedule",
    "Notes",
    "Academics",
    "Wellness",
    "AI Coach",
    "Student profile",
  ],
  symbols = [
    "layout-dashboard",
    "square-check-big",
    "calendar-days",
    "notebook-pen",
    "graduation-cap",
    "heart-pulse",
    "sparkles",
    "user",
  ];
const scales = [
  "80:5,70:4,60:3.5,50:3,40:2,33:1,0:0",
  "80:4,75:3.75,70:3.5,65:3.25,60:3,55:2.75,50:2.5,45:2.25,40:2,0:0",
];
const fresh = (name, level = 3) => ({
  name,
  level,
  scale: scales[+(level === 3)],
  tasks: [],
  events: [],
  notes: [],
  courses: [],
  logs: [],
  results: [],
  reports: [],
  remind: true,
});
function demo() {
  let d = fresh("Ayesha Rahman");
  d.institution = "University of Dhaka";
  d.goal = "Finish one algebra practice set before each lecture.";
  d.courses = [
    "Data Structures",
    "Linear Algebra",
    "Digital Logic",
    "English",
    "Physics",
  ].map((name, i) => ({
    name,
    id: "c" + i,
    credits: 3,
    syllabus: [
      "Trees\nGraphs\nSorting",
      "Matrices\nEigenvalues",
      "Logic gates\nCircuits",
      "Essay writing",
      "Optics",
    ][i],
    done: [],
  }));
  d.tasks = [
    "Complete linked list assignment",
    "Practice matrix problems",
    "Prepare lab report",
    "Read chapter 4",
  ].map((name, i) => ({
    id: "t" + i,
    name,
    date: today,
    time: ["10:00", "13:00", "16:30", "19:00"][i],
    course: "c" + i,
    priority: ["High", "Medium", "Low", "Medium"][i],
    done: i === 3,
  }));
  d.events = ["09:00", "11:00", "14:00"].map((start, i) => ({
    id: "e" + i,
    date: today,
    start,
    end: ["10:15", "12:15", "15:30"][i],
    course: "c" + i,
    name: d.courses[i].name,
    location: ["Room 302", "Room 205", "Lab 01"][i],
    repeat: "Weekly",
    kind: "Class",
  }));
  d.logs = [95, 155, 110, 190, 140, 65, 125].map((amount, i) => ({
    id: "l" + i,
    type: "Study",
    amount,
    date: shift(today, i - 6),
    course: "c" + (i % 3),
  }));
  d.logs.push(
    { id: "w", type: "Water", amount: 1200, date: today },
    {
      id: "m",
      type: "Food",
      name: "Rice and dal",
      amount: "1 plate",
      date: today,
    },
  );
  d.results = [78, 54, 81].map((score, i) => ({
    id: "r" + i,
    course: "c" + i,
    score,
    total: 100,
    kind: "Midterm",
    term: "Semester 1",
    weight: 1,
  }));
  return d;
}
let user,
  db = demo(),
  page = 0,
  filter = "All",
  range = "Week",
  queue = Promise.resolve(),
  timer,
  term = "",
  mobile = false,
  inWorkspace = false,
  demoGradingEdited = false;
async function api(url, data, method = "POST") {
  const res = await fetch(
    "/api/" + url,
    data
      ? {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!res.ok) throw Error(await res.text());
  return res.json();
}
function toast(msg, sticky = false) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").className = "visible";
  if (!sticky) timer = setTimeout(() => ($("#toast").className = ""), 10000);
}
function save() {
  render();
  if (!user) return;
  const state = structuredClone(db);
  queue = queue
    .then(async () => {
      user.version = (
        await api(
          "state",
          { state, version: user.version, username: user.username },
          "PUT",
        )
      ).version;
    })
    .catch((e) => {
      toast("Changes not saved. " + e.message, true);
      return false;
    });
  return queue;
}
const course = (id) => db.courses.find((c) => c.id === id),
  color = (id) =>
    ["purple", "blue", "orange", "pink", "green"][
      db.courses.findIndex((c) => c.id === id) % 5
    ] || "green";
const cname = (id) => esc(course(id)?.name || "Personal");
const logs = (type, d = today) =>
  db.logs.filter((l) => l.type === type && l.date === d);
const sum = (type, d) =>
  logs(type, d).reduce((s, l) => s + Number(l.amount), 0);
function events(d) {
  return db.events
    .filter(
      (e) =>
        d === e.date ||
        (d > e.date &&
          (!e.until || d <= e.until) &&
          (e.repeat === "Daily" ||
            (e.repeat === "Weekly" && day(d) === day(e.date)) ||
            (e.repeat === "Monthly" && d.slice(8) === e.date.slice(8)) ||
            (e.repeat === "Yearly" && d.slice(5) === e.date.slice(5)))),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
}
function render() {
  if (!inWorkspace) return landing();
  document.body.className = "level" + db.level + (mobile ? " open" : "");
  const nav = (i) =>
    btn("page:" + i, pages[i], symbols[i], page === i ? "active" : "");
  app.innerHTML = `<aside><div class="brand"><span>${ic("graduation-cap", 28)}</span>StudyNest</div><small>WORKSPACE</small>${[0, 1, 2, 3, 4, 5, 6].map(nav).join("")}<div class="grow"></div>
 ${btn("level", "<span><small>Study level</small>" + levels[db.level] + "</span>" + ic("chevrons-up-down", 16), "school", "switch")}
 ${nav(7)}${!user ? btn("welcome", "Landing page", "arrow-left") : ""}${user ? btn("logout", "Log out", "log-out") : btn("login", "Sign in", "log-in")}</aside>
 <div class="veil" data-action="menu"></div><main><header>${btn("menu", "", "menu", "hamb", "Menu")}<h2>${pages[page]}</h2><div class="grow"></div>
 <span class="date">${ic("calendar-days", 17)}${fmt(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
 ${btn("alerts", "", "bell", "bell", "Notifications")}
 <details class="account-menu"><summary class="account" aria-label="Account options for ${esc(db.name)}">
 <b class="avatar">${esc(db.name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase())}</b>
 <span>${esc(db.name)}<small>${user ? levels[db.level] : "Demo student"}</small></span>${ic("chevron-down", 15)}
 </summary><div class="account-options">
 ${btn("page:7", "Student profile", "user")}
 ${user ? btn("logout", "Log out", "log-out") : btn("login", "Sign in", "log-in")}
 </div></details></header>
 <article>${[home, tasks, schedule, notes, academics, wellness, coach, studentProfile][page]()}</article></main>`;
  icons();
}
function card(title, icon, action, body, cls = "") {
  return `<section class="${cls}"><div class="heading">${ic(icon, 21)}<h3>${title}</h3>${action}</div>${body}</section>`;
}
function home() {
  const list = db.tasks.filter((t) => t.date === today),
    left = list.filter((t) => !t.done).length,
    classes = events(today);
  const completed = list.length - left;
  const exams = db.events
    .filter((e) => e.kind === "Exam" && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const special =
    db.level === 0
      ? card(
          "My star collection",
          "star",
          btn("page:1", "My missions", "", "link"),
          "<h2>" +
            ("⭐".repeat(Math.min(completed, 10)) || "☆") +
            " " +
            completed +
            " earned today</h2><p>Finish a mission to earn a star. Take a little break between missions!</p>",
        )
      : db.level === 1
        ? card(
            "Revision challenge",
            "target",
            btn("page:4", "My syllabus", "", "link"),
            "<p>Pick a topic and explain it in your own words. Then check your book.</p>" +
              row(
                ...db.courses.map((c) =>
                  btn(
                    "revise:" +
                      c.id +
                      ":" +
                      topics(c).findIndex((_, i) => !c.done.includes(i)),
                    esc(c.name),
                    "book",
                    "light",
                  ),
                ),
              ),
          )
        : db.level === 2
          ? card(
              "Exam countdown",
              "timer",
              btn("exam", "Add exam", "plus", "link"),
              exams
                .map((e) =>
                  row(
                    btn(
                      "events:" + e.id,
                      esc(e.name) +
                        " · " +
                        Math.round(
                          (Date.parse(e.date) - Date.parse(today)) / 86400000,
                        ) +
                        " days left",
                      "calendar",
                      "light",
                    ),
                  ),
                )
                .join("") ||
                "<p>Add your HSC or admission exams to plan revision.</p>",
            )
          : "";
  const hour = (new Date().getUTCHours() + 6) % 24;
  const greet = [
    "Hello",
    "Hey",
    "Welcome back",
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
  ][db.level];
  return `<div class="hero"><h1>${greet}, ${esc(db.name.split(" ")[0])}! <span>👋</span></h1><p>You have <b>${left} task${left === 1 ? "" : "s"}</b> and <b>${classes.length} class${classes.length === 1 ? "" : "es"}</b> today.</p>${row(plus("tasks", "Add task"), btn("notes", "New note", "notebook-pen", "light"), btn("page:6", "Ask a tutor", "messages-square", "light"))}</div>
 ${special}<div class="grid">${card(["My missions", "Today’s checklist", "Study targets", "Today’s tasks"][db.level], "square-check-big", arrow("page:1"), taskRows(list.slice(0, 5)), "taskcard")}
 ${card("Today’s schedule", "calendar-days", arrow("page:2", "View schedule"), eventRows(classes.slice(0, 4)))}
 ${progress()}${healthCard()}</div>
 ${!user ? '<p class="foot">Exploring sample data. Changes reset on refresh. ' + btn("signup", "Create a free account", "", "link") + " to save your own work.</p>" : ""}`;
}
function taskRows(list) {
  return (
    list
      .map(
        (
          t,
        ) => `<div class="task ${t.done ? "done" : ""}">${btn("check:" + t.id, t.done ? ic("check", 14) : "", "", "box", "Toggle " + t.name)}
 <button class="detail" data-action="tasks:${t.id}"><strong>${esc(t.name)}</strong><small><span class="${color(t.course)} dot">${cname(t.course)}</span>${t.date === today ? "" : " · " + fmt(t.date)}${t.time ? " " + ic("clock-3", 13) + time(t.time) : ""}</small></button>
 <span class="tag ${t.priority}">${t.priority}</span>${btn("tasks:" + t.id, "", "ellipsis", "muted", "Edit task")}</div>`,
      )
      .join("") || empty("No tasks here yet.") + plus("tasks", "Add task")
  );
}
function eventRows(list) {
  return (
    list
      .map(
        (e) =>
          `<button class="event" data-action="events:${e.id}"><span class="hour">${time(e.start)}<small>${time(e.end)}</small></span><span class="block ${color(e.course)}"><strong>${esc(e.name)}</strong><small>${ic(e.location ? "map-pin" : "calendar", 14)}${esc(e.location || e.kind)}</small></span></button>`,
      )
      .join("") ||
    empty("Your schedule is clear.") + plus("events", "Add class")
  );
}
function progress() {
  const ds = Array.from({ length: 7 }, (_, i) => shift(today, i - 6)),
    ms = ds.map((d) => sum("Study", d)),
    total = ms.reduce((a, b) => a + b);
  return card(
    "Study activity",
    "chart-no-axes-column",
    btn("logs", "Log time", "plus", "link"),
    `<div class="metric">${Math.floor(total / 60)}h ${total % 60}m <small>Last 7 days</small></div><div class="bars">${ds.map((d, i) => `<div title="${ms[i]} minutes"><div style="height:${Math.max(2, (ms[i] * 92) / Math.max(...ms, 1))}px"></div>${fmt(d, { weekday: "short" })}</div>`).join("")}</div>`,
  );
}
function tasks() {
  let list = db.tasks
    .filter(
      (t) =>
        filter === "All" ||
        (filter === "Completed"
          ? t.done
          : !t.done && (filter === "Pending" || t.date < today)),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    row(
      ...["All", "Pending", "Overdue", "Completed"].map((f) =>
        btn("filter:" + f, f, "", filter === f ? "primary" : "light"),
      ),
      plus("tasks", "Add task"),
    ) +
    card(
      "Tasks (" + list.length + ")",
      "list-todo",
      btn("catchup", "Catch up", "calendar-clock", "link"),
      taskRows(list),
    )
  );
}
function schedule() {
  let end = shift(cursor, range === "Day" ? 0 : 6);
  if (["Month", "Year"].includes(range)) {
    let d = new Date(cursor);
    d.setUTCMonth(d.getUTCMonth() + (range === "Month" ? 1 : 12), 1);
    d.setUTCDate(
      Math.min(
        +cursor.slice(-2),
        new Date(
          Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    );
    end = shift(date(d), -1);
  }
  let html = "";
  for (let d = cursor; d <= end; d = shift(d, 1)) {
    let list = events(d),
      ts = db.tasks.filter((t) => t.date === d);
    if (list.length || ts.length || range === "Day")
      html += card(
        fmt(d, {
          weekday: "short",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        "calendar",
        btn("events::" + d, "Add event", "plus", "link"),
        (list.length ? eventRows(list) : "") + (ts.length ? taskRows(ts) : ""),
      );
  }
  return (
    row(
      ...["Day", "Week", "Month", "Year"].map((f) =>
        btn("range:" + f, f, "", range === f ? "primary" : "light"),
      ),
      plus("events", "Add event"),
    ) +
    row(
      '<input type="date" id="cursor" value="' + cursor + '">',
      "through " + fmt(end, { day: "numeric", month: "long", year: "numeric" }),
      btn("print", "Print plan", "printer", "light"),
    ) +
    "<p>Asia/Dhaka · Days with scheduled work</p>" +
    (html || empty("No events or tasks planned."))
  );
}
const formulas = {
  Physics: [
    "F = ma",
    "v = u + at",
    "s = ut + ½at²",
    "v² = u² + 2as",
    "Eₖ = ½mv²",
    "V = IR",
    "P = VI",
    "E = mc²",
  ],
  Math: [
    "(a + b)² = a² + 2ab + b²",
    "a² + b² = c²",
    "x = (−b ± √(b² − 4ac)) / 2a",
    "A = πr²",
    "sin²θ + cos²θ = 1",
    "d/dx xⁿ = nxⁿ⁻¹",
  ],
  Chemistry: [
    "n = m/M",
    "PV = nRT",
    "pH = −log₁₀[H⁺]",
    "c = n/V",
    "2H₂ + O₂ → 2H₂O",
    "NaOH + HCl → NaCl + H₂O",
  ],
};
function notes() {
  return (
    row(
      "<p>Write in English or বাংলা. Insert formulas from the note editor.</p>",
      plus("notes", "New note"),
    ) +
    '<div class="tiles">' +
    db.notes
      .map((n) =>
        card(
          esc(n.name),
          "notebook",
          btn("notes:" + n.id, "Open", "", "link"),
          "<small>" +
            n.kind +
            " · " +
            cname(n.course) +
            '</small><p class="pre">' +
            esc(n.body.slice(0, 230)) +
            "</p>",
        ),
      )
      .join("") +
    "</div>" +
    (db.notes.length
      ? ""
      : empty("No notes yet. Create your first class note."))
  );
}
function scale(s = db.scale) {
  return s
    .split(",")
    .map((x) => x.split(":").map(Number))
    .sort((a, b) => b[0] - a[0]);
}
const gp = (p) => scale().find(([m]) => p >= m)?.[1] ?? 0;
const percent = (r) => (r.score * 100) / r.total;
function stats(rs = db.results) {
  let pairs = [];
  for (let t of new Set(rs.map((r) => r.term)))
    for (let c of db.courses) {
      let a = rs.filter((r) => r.course === c.id && t === r.term);
      if (a.length)
        pairs.push({
          c,
          t,
          p:
            a.reduce((s, r) => s + r.weight * percent(r), 0) /
            a.reduce((s, r) => s + +r.weight, 0),
        });
    }
  return pairs.sort((a, b) => a.p - b.p);
}
function gpa(a) {
  return a.length
    ? (
        a.reduce((s, x) => s + gp(x.p) * x.c.credits, 0) /
        a.reduce((s, x) => s + +x.c.credits, 0)
      ).toFixed(2)
    : "—";
}
const topics = (c) =>
  c.syllabus
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
function academics() {
  const all = stats(),
    terms = [...new Set(db.results.map((r) => r.term))],
    current = terms.includes(term) ? term : terms.at(-1),
    a = all.filter((x) => x.t === current);
  return (
    row(
      plus("courses", "Add subject"),
      plus("results", "Add result"),
      plus("reports", "Record GPA"),
      btn("scale", "Grading system", "sliders-horizontal", "light"),
      btn("page:6", "Study advice", "sparkles", "light"),
    ) +
    (db.reports?.length
      ? card(
          "Official results",
          "award",
          "",
          db.reports
            .map((r) =>
              row(
                btn(
                  "reports:" + r.id,
                  esc(r.term) +
                    " · " +
                    r.kind +
                    " · GPA " +
                    r.score +
                    " / " +
                    r.total,
                  "pencil",
                  "light",
                ),
              ),
            )
            .join(""),
        )
      : "") +
    card(
      "Performance",
      "graduation-cap",
      terms.length
        ? '<select id="term">' +
            terms.map((t) => option(t, t, t === current)).join("") +
            "</select>"
        : "",
      `<h2>GPA ${gpa(a)}　 CGPA ${gpa(all)} / ${gp(100)}</h2><p>Estimated from recorded assessments, weighted by subject credits. Select a result to edit it.</p>` +
        a
          .map(
            (x) =>
              "<h4>" +
              esc(x.c.name) +
              " · " +
              x.p.toFixed(1) +
              "% · " +
              gp(x.p) +
              " points</h4>" +
              row(
                ...db.results
                  .filter((r) => r.course === x.c.id && r.term === current)
                  .map((r) =>
                    btn(
                      "results:" + r.id,
                      r.kind + " " + r.score + "/" + r.total,
                      "pencil",
                      "light",
                    ),
                  ),
              ),
          )
          .join(""),
    ) +
    '<div class="tiles">' +
    db.courses
      .map((c) =>
        card(
          esc(c.name),
          "book-open",
          btn("courses:" + c.id, "Edit", "", "link"),
          "<p>" +
            c.credits +
            " credits · " +
            db.logs
              .filter((l) => l.type === "Study" && l.course === c.id)
              .reduce((s, l) => s + +l.amount, 0) +
            " min studied</p><h4>Syllabus</h4>" +
            topics(c)
              .map((x, i) =>
                row(
                  btn(
                    "topic:" + c.id + ":" + i,
                    esc(x),
                    c.done.includes(i) ? "circle-check" : "circle",
                  ),
                  btn("revise:" + c.id + ":" + i, "Revise", "plus", "link"),
                ),
              )
              .join(""),
        ),
      )
      .join("") +
    "</div>"
  );
}
function wellness() {
  return (
    '<div class="grid">' +
    healthCard() +
    progress() +
    "</div>" +
    foodGuide() +
    card(
      "Activity log",
      "history",
      btn(
        "nudge",
        db.remind ? "Reminders on" : "Reminders off",
        "bell",
        "light",
      ),
      db.logs
        .slice()
        .reverse()
        .map((l) =>
          row(
            fmt(l.date),
            l.type,
            esc(l.name || ""),
            esc(l.amount),
            l.type === "Water"
              ? "ml"
              : l.type === "Study"
                ? "min · " + cname(l.course)
                : "",
            btn("logs:" + l.id, "Edit", "", "link"),
          ),
        )
        .join("") || empty("Start by logging water, food or mood."),
    )
  );
}
function advice() {
  let r = db.results,
    latest = r.some((x) => x.term === term) ? term : r.at(-1)?.term,
    a = stats(r.filter((x) => x.term === latest)),
    w = a[0],
    c = w?.c || db.courses[0],
    idx = c ? topics(c).findIndex((_, i) => !c.done.includes(i)) : -1;
  let target = w
    ? scale()
        .filter(([m]) => m > w.p)
        .at(-1)?.[0]
    : null;
  let reported = db.reports?.at(-1);
  return {
    w,
    c,
    idx,
    a,
    html:
      (reported
        ? "<p>Official " +
          esc(reported.term) +
          " " +
          reported.kind +
          " GPA " +
          reported.score +
          "/" +
          reported.total +
          ". " +
          (reported.score / reported.total < 0.7
            ? "Review one missed concept with a teacher this week and retest it after two days."
            : "Keep a weekly review session to retain what you learned.") +
          "</p>"
        : "") +
      (w
        ? "<p>" +
          esc(latest) +
          " · GPA " +
          gpa(a) +
          " · CGPA " +
          gpa(stats()) +
          "</p><h3>" +
          esc(c.name) +
          " · " +
          w.p.toFixed(1) +
          "%</h3><p>" +
          (target
            ? "Aim for " +
              target +
              "% overall in this subject to reach the next grade band. Start with your missed questions."
            : "Maintain this grade with spaced review.") +
          "</p>"
        : "<p>Add marks in Academics to tailor this plan.</p>") +
      "<p>Spend " +
      [10, 15, 20, 25][db.level] +
      " minutes on " +
      (idx >= 0 ? esc(topics(c)[idx]) : "one difficult topic") +
      ". Close your notes, explain it aloud, then try three questions. Repeat the missed ones tomorrow.</p>" +
      (w
        ? "<p>" +
          a
            .map(
              (x) =>
                esc(x.c.name) +
                " — " +
                (x.p < 60
                  ? "revisit basics and ask a teacher about one mistake"
                  : x.p < 80
                    ? "practice a timed question"
                    : "review once this week"),
            )
            .join("<br>") +
          "</p>"
        : "") +
      (a.length > 1
        ? "<p>Reserve a second session for " +
          esc(
            [...a].sort(
              (x, y) =>
                y.c.credits * (gp(100) - gp(y.p)) -
                x.c.credits * (gp(100) - gp(x.p)),
            )[0].c.name,
          ) +
          ". Improving high-credit courses can raise your semester GPA faster.</p>"
        : ""),
  };
}
function tip() {
  return new Date().getUTCHours() % 2 === 0
    ? waterMessage()
    : foodIdeas[dailyFoodIndex()].benefit;
}
function coach() {
  let x = advice();
  return (
    tutorCard() +
    card(
      "Study plan",
      "sparkles",
      "<small>Local recommendations</small>",
      x.html +
        (x.c
          ? btn(
              "revise:" + x.c.id + ":" + x.idx,
              "Plan revision",
              "plus",
              "primary",
            )
          : plus("courses", "Add subject")),
    ) +
    card(
      "Wellness check",
      "heart",
      btn("page:5", "Log activity", "", "link"),
      "<p>" + tip() + "</p>",
    ) +
    card(
      "AI study & wellness plan",
      "bot",
      "",
      user?.ai
        ? "<p>Generate a plan with OpenAI using your level, weakest percentage, GPA, scale, unfinished topic count, study minutes, water and meal counts. Names and notes stay here.</p>" +
            btn(
              "generate",
              "Share these numbers and generate",
              "sparkles",
              "primary",
            ) +
            '<p id="answer" class="pre"></p>'
        : "<p>Ask the tutor to explain a topic, solve a practice question or help plan your next study session.</p>" +
          btn("focus-tutor", "Ask the tutor", "messages-square", "primary"),
    )
  );
}
function option(value, label, sel) {
  return `<option value="${esc(value)}" ${sel ? "selected" : ""}>${esc(label)}</option>`;
}
function field(label, key, val = "", type = "text", attr = "required") {
  let html = Array.isArray(type)
    ? '<select name="' +
      key +
      '" ' +
      attr +
      ">" +
      type
        .map((v) =>
          Array.isArray(v)
            ? option(...v, v[0] === val)
            : option(v, v, v === val),
        )
        .join("") +
      "</select>"
    : type === "area"
      ? '<textarea name="' + key + '" ' + attr + ">" + esc(val) + "</textarea>"
      : `<input type="${type}" name="${key}" value="${esc(val)}" ${attr}>`;
  return "<label>" + label + html + "</label>";
}
function modal(title, html, submit, onSave, extra = "") {
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.innerHTML =
    '<form><div class="heading"><h3 id="dialog-title">' +
    title +
    "</h3>" +
    btn("close", "", "x", "", "Close") +
    "</div>" +
    html +
    '<div id="error" role="alert"></div>' +
    (submit
      ? row(extra, '<button class="primary">' + submit + "</button>")
      : "") +
    "</form>";
  dialog.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter;
    if (b) b.disabled = true;
    try {
      await onSave(Object.fromEntries(new FormData(e.target)));
      dialog.close();
    } catch (err) {
      $("#error").textContent = err.message;
      if (b) b.disabled = false;
    }
  };
  icons();
  dialog.showModal();
}
const levelField = (l) => field("Study level", "level", levels[l], levels);
function auth(signup) {
  modal(
    signup ? "Create account" : "Sign in",
    field(
      "Username",
      "username",
      "",
      "text",
      'required autocomplete="username"',
    ) +
      field(
        "Password · 10+ characters",
        "password",
        "",
        "password",
        'required minlength="10" autocomplete="' +
          (signup ? "new" : "current") +
          '"',
      ) +
      (signup
        ? levelField(db.level) +
          (demoGradingEdited
            ? '<label class="carry-scale"><input type="checkbox" name="carryScale" checked> Use my demo grading system</label>'
            : "")
        : ""),
    signup ? "Create account" : "Sign in",
    async (v) => {
      const grading =
        signup && demoGradingEdited && v.carryScale
          ? { scale: db.scale, gradingText: db.gradingText || "" }
          : {};
      user = await api(signup ? "signup" : "login", v);
      db =
        user.state ||
        fresh(
          user.username,
          levels.indexOf(v.level) < 0 ? 3 : levels.indexOf(v.level),
        );
      Object.assign(db, grading);
      demoGradingEdited = false;
      page = 0;
      inWorkspace = true;
      window.scrollTo(0, 0);
      save();
    },
    btn(
      signup ? "login" : "signup",
      signup ? "Sign in" : "Create account",
      "",
      "link",
    ),
  );
}
function edit(k, id = "", defaults = {}) {
  db.reports ??= [];
  let list = db[k],
    old = list.find((i) => i.id === id),
    x = old || defaults;
  if (k === "results" && !db.courses.length) return edit("courses");
  const f = (l, n, t = "text", v = "", a) => field(l, n, x[n] ?? v, t, a);
  const sub = f(
      "Subject",
      "course",
      [
        ...(k === "results" ? [] : [["", "Personal"]]),
        ...db.courses.map((c) => [c.id, c.name]),
      ],
      "",
      k === "results" ? "required" : "",
    ),
    name = f("Title", "name"),
    when = f("Date", "date", "date", today),
    num = 'required min="0.01" step="any"';
  const defs = {
    tasks: () => [
      "task",
      name +
        sub +
        row(when, f("Due time", "time", "time", "", "")) +
        f("Priority", "priority", ["High", "Medium", "Low"], "Medium"),
    ],
    events: () => [
      "event",
      name +
        row(f("Type", "kind", ["Class", "Study", "Exam", "Other"]), sub) +
        f("Room or link", "location", "text", "", "") +
        when +
        row(
          f("Start", "start", "time", "09:00"),
          f("End", "end", "time", "10:00"),
        ) +
        row(
          f("Repeat", "repeat", [
            "Once",
            "Daily",
            "Weekly",
            "Monthly",
            "Yearly",
          ]),
          f("Until (optional)", "until", "date", "", ""),
        ),
    ],
    notes: () => [
      "note",
      name +
        row(
          sub,
          f("Format", "kind", [
            "Short",
            "Medium",
            "Large class note",
            ...Object.keys(formulas),
          ]),
        ) +
        '<label>Insert formula<select id="formula"><option value="">Choose a formula</option>' +
        Object.entries(formulas)
          .map(
            ([key, a]) =>
              '<optgroup label="' +
              key +
              '">' +
              a.map((s) => option(s, s, false)).join("") +
              "</optgroup>",
          )
          .join("") +
        "</select></label>" +
        f("Notes", "body", "area"),
    ],
    courses: () => [
      "subject",
      f("Subject or course", "name") +
        f("Credit weight", "credits", "number", 1, num) +
        f("Syllabus · one topic per line", "syllabus", "area", "", ""),
    ],
    reports: () => [
      "official GPA",
      f(
        "Term or semester",
        "term",
        "text",
        db.results.at(-1)?.term || "Term 1",
      ) +
        f("Exam", "kind", ["Midterm", "Final"]) +
        row(
          f("GPA", "score", "number", "", 'required min="0" step="any"'),
          f("Out of", "total", "number", gp(100), num),
        ),
    ],
    results: () => [
      "result",
      sub +
        f(
          "Term or semester",
          "term",
          "text",
          db.results.at(-1)?.term || "Term 1",
        ) +
        f("Assessment", "kind", [
          "Class performance",
          "Quiz",
          "Midterm",
          "Final",
          "Assignment",
        ]) +
        row(
          f(
            "Marks or points",
            "score",
            "number",
            "",
            'required min="0" step="any"',
          ),
          f("Out of", "total", "number", 100, num),
        ) +
        f("Relative weight", "weight", "number", 1, num),
    ],
    logs: () => [
      x.type.toLowerCase(),
      when +
        (x.type === "Study"
          ? sub + f("Minutes", "amount", "number", 25, num)
          : x.type === "Water"
            ? f("Water (ml)", "amount", "number", 100, num)
            : x.type === "Food"
              ? f("Food", "name") + f("Portion (e.g. 1 bowl)", "amount")
              : f("How do you feel?", "name", [
                  "Happy",
                  "Calm",
                  "Tired",
                  "Stressed",
                  "Sad",
                ])),
    ],
  };
  let [title, html] = defs[k]();
  modal(
    (old ? "Edit " : "Add ") + title,
    html,
    old ? "Save changes" : "Save " + title,
    (v) => {
      if (k === "events" && (v.start >= v.end || (v.until && v.until < v.date)))
        throw Error("End must follow start. Check repeat dates.");
      if (["reports", "results"].includes(k) && +v.score > +v.total)
        throw Error("Score exceeds maximum.");
      if (k === "courses")
        v.done = topics(v).flatMap((s, i) =>
          x.done?.includes(topics(x).indexOf(s)) ? [i] : [],
        );
      if (old) Object.assign(old, v);
      else
        list.push({
          ...x,
          ...v,
          id: crypto.randomUUID?.() || Math.random().toString(36).slice(2),
        });
      if (k === "results") term = v.term;
      if (k === "tasks") filter = "All";
      save();
    },
    old ? btn("delete:" + k + ":" + id, "Delete", "trash-2", "danger") : "",
  );
  if (k === "notes") noteSize();
}
function noteSize() {
  $("textarea").rows =
    { Short: 3, Medium: 7, "Large class note": 17 }[$("[name=kind]").value] ||
    10;
}
document.addEventListener("change", (e) => {
  let t = e.target;
  if (t.id === "cursor" && t.value) {
    cursor = t.value;
    render();
  }
  if (t.id === "term") {
    term = t.value;
    render();
  }
  if (t.name === "kind" && $("textarea")) noteSize();
  if (t.id === "formula" && t.value) {
    let a = $("textarea");
    a.setRangeText(t.value, a.selectionStart, a.selectionEnd, "end");
    a.focus();
    t.value = "";
  }
});
function alerts() {
  let a = events(today);
  modal(
    "Notifications",
    "<p>" +
      esc(tip()) +
      "</p><h4>Today’s reminders</h4>" +
      a
        .map(
          (e) =>
            "<p>" +
            esc(e.name) +
            " · " +
            time(e.start) +
            " – " +
            time(e.end) +
            "</p>",
        )
        .join("") +
      "<p>Alerts appear while StudyNest is open." +
      (db.level === 3 ? " Classes include a 20-minute warning." : "") +
      "</p>",
  );
}
document.addEventListener("keydown", (e) => {
  const menu = $(".account-menu[open]");
  if (e.key === "Escape" && menu) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
document.addEventListener("focusin", (e) => {
  const menu = $(".account-menu[open]");
  if (menu && !menu.contains(e.target)) menu.open = false;
});
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-action]");
  const menu = $(".account-menu[open]");
  if (menu && (b || !menu.contains(e.target))) menu.open = false;
  if (!b) return;
  let [a, id, i] = b.dataset.action.split(":");
  if (a === "close") return dialog.close();
  if (a === "menu") {
    mobile = !mobile;
    return render();
  }
  mobile = false;
  document.body.classList.remove("open");
  if (a === "page") {
    page = +id;
    window.scrollTo(0, 0);
    return render();
  }
  if (a === "demo" || a === "welcome") {
    inWorkspace = a !== "welcome";
    page = Number(id || 0);
    window.scrollTo(0, 0);
    return render();
  }
  if (a === "signup" || a === "login") return auth(a === "signup");
  if (a === "logout") {
    try {
      await queue;
      await api("logout", {});
      location.reload();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (a === "alerts") return alerts();
  if (a === "focus-tutor") {
    const panel = $("#tutor-panel");
    panel?.scrollIntoView({behavior:"smooth",block:"center"});
    setTimeout(() => $("#tutor-input")?.focus({preventScroll:true}), 200);
    return;
  }
  if (a === "level")
    return modal(
      "Student profile",
      field(
        "Display name",
        "name",
        db.name,
        "text",
        'required maxlength="80"',
      ) +
        field(
          "Institution (optional)",
          "institution",
          db.institution,
          "text",
          'maxlength="120"',
        ) +
        field(
          "Study goal (optional)",
          "goal",
          db.goal,
          "area",
          'maxlength="240" rows="2"',
        ) +
        levelField(db.level) +
        "<p>Changing levels updates the layout. Default grading scales follow your study level. Custom bands stay in place.</p>",
      "Save profile",
      (v) => {
        let l = levels.indexOf(v.level);
        if (
          (l === 3) !== (db.level === 3) &&
          db.scale === scales[+(db.level === 3)]
        )
          db.scale = scales[+(l === 3)];
        db.level = l;
        db.name = v.name.trim() || db.name;
        db.goal = v.goal.trim();
        db.institution = v.institution.trim();
        save();
      },
    );
  if (a === "water-guide") return waterGuide();
  if (a === "suggested-food" && foodIdeas[id]) {
    return edit("logs", "", { type: "Food", name: foodIdeas[id].name });
  }
  if (a === "scale") return gradingEditor();
  if (a === "delete") {
    if (
      id === "courses" &&
      ["tasks", "events", "results", "logs", "notes"].some((k) =>
        db[k].some((r) => r.course === i),
      )
    )
      return ($("#error").textContent =
        "Remove or reassign linked items first.");
    if (
      confirm(
        "Delete this entry" + (id === "events" ? " and its repeats" : "") + "?",
      )
    ) {
      db[id] = db[id].filter((x) => x.id !== i);
      dialog.close();
      save();
    }
    return;
  }
  if (
    [
      "tasks",
      "notes",
      "courses",
      "events",
      "results",
      "reports",
      "logs",
    ].includes(a)
  )
    return edit(a, id, a === "logs" ? { type: "Study" } : i ? { date: i } : {});
  if (["water", "food", "mood"].includes(a))
    return edit("logs", "", { type: a[0].toUpperCase() + a.slice(1) });
  if (a === "revise")
    return edit("tasks", "", {
      course: id,
      name: "Review " + (topics(course(id))[i] || course(id).name),
    });
  if (a === "exam") return edit("events", "", { kind: "Exam" });
  if (a === "print") return window.print();
  if (a === "filter") {
    filter = id;
    return render();
  }
  if (a === "range") {
    range = id;
    return render();
  }
  if (a === "nudge") db.remind = !db.remind;
  if (a === "topic") {
    let c = course(id);
    c.done = c.done.includes(+i)
      ? c.done.filter((n) => n !== +i)
      : [...c.done, +i];
  }
  if (a === "check") {
    let t = db.tasks.find((t) => t.id === id);
    t.done = !t.done;
  }
  if (a === "catchup") {
    let l = db.tasks.filter((t) => !t.done && t.date < today);
    if (!l.length) return toast("No overdue work.");
    if (
      !confirm(
        "Move " +
          l.length +
          " overdue tasks to the next available days, two per day from today?",
      )
    )
      return;
    l.forEach((t, j) => (t.date = shift(today, Math.floor(j / 2))));
    filter = "Pending";
  }
  if (a === "generate") {
    let { w, c, a } = advice(),
      p = $("#answer");
    p.textContent = "Preparing your plan…";
    b.disabled = true;
    try {
      p.textContent = (
        await api("coach", {
          level: db.level,
          score: w?.p ?? -1,
          pendingTopics: c ? topics(c).length - c.done.length : 0,
          gpa: gpa(a),
          max: gp(100),
          minutes: sum("Study"),
          water: sum("Water"),
          meals: logs("Food").length,
        })
      ).answer;
    } catch (err) {
      p.textContent = err.message;
    }
    b.disabled = false;
    return;
  }
  save();
});
let lastMinute = "",
  lastTip = Date.now();
function tick() {
  if (!inWorkspace) return;
  let now = new Date(),
    minute = Math.floor(+now / 60000);
  if (lastMinute === minute) return;
  lastMinute = minute;
  if (today !== date()) {
    today = date();
    render();
  }
  let msgs = [];
  for (let d of [today, shift(today, 1)])
    for (let e of events(d)) {
      let at = (t) => Date.parse(d + "T" + t + ":00+06:00") / 60000;
      if (at(e.start) === minute)
        msgs.push(e.name + " starts now · ends " + time(e.end));
      if (at(e.end) === minute) msgs.push(e.name + " has ended");
      if (db.level === 3 && e.kind === "Class" && at(e.start) - 20 === minute)
        msgs.push(
          e.name +
            " starts in 20 minutes · " +
            time(e.start) +
            " – " +
            time(e.end),
        );
    }
  if (msgs.length) toast(msgs.join(" • "));
  else if (db.remind && Date.now() - lastTip >= 3600000) {
    lastTip = Date.now();
    toast(tip());
  }
}
(async () => {
  let ssoError;
  const ticket = new URLSearchParams(location.hash.slice(1)).get("sso_ticket");
  if (ticket) {
    history.replaceState(null, "", location.pathname + location.search);
    try {
      user = await api("sso/login", { ticket });
      db = user.state || fresh(user.username);
      inWorkspace = true;
    } catch (error) {
      ssoError = error.message;
    }
  }
  try {
    if (!user && !ssoError) {
      user = await api("me");
      db = user.state || fresh(user.username);
      inWorkspace = true;
    }
  } catch {}
  render();
  if (ssoError) toast("School sign-in failed. " + ssoError);
  tick();
  setInterval(tick, 10000);
})();
