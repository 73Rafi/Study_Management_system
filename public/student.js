function landing() {
  document.body.className = "welcome";
  const feature = (pageId, color, icon, title, copy) =>
    `<button class="feature ${color}" data-action="demo:${pageId}"><span class="feature-icon">${ic(icon, 23)}</span>${ic("arrow-up-right", 18)}<strong>${title}</strong><span>${copy}</span></button>`;
  app.innerHTML = `<div class="front">
    <nav class="front-nav" aria-label="Main navigation">
      <a href="/" class="brand"><span>${ic("graduation-cap", 25)}</span>StudyNest</a>
      <div class="front-links"><a href="#workspace">The workspace</a>${btn("demo:7", "Student profile")}</div>
      <div class="front-actions">${btn("login", "Sign in")}${btn("signup", "Get started " + ic("arrow-right", 16), "", "ink-button")}</div>
    </nav>
    <main class="front-main">
      <div class="front-hero">
        <div class="front-copy"><h1>Your studies,<br><em>in good order.</em></h1>
        <p>A student planner for classes, deadlines and grades. Build a study routine that fits your life, from school to university.</p>
        <div class="front-cta">${btn("signup", "Create my workspace " + ic("arrow-right", 17), "", "ink-button")}${btn("demo:0", "Try the demo", "play", "demo-button")}</div></div>
        <div class="desk" role="img" aria-label="A spiral study planner and pencil over an illustrated campus in Dhaka">
          <div class="desk-scene"></div><div class="planner-paper" aria-hidden="true"><div class="binding"></div>
          <div class="paper-date">STUDYNEST &nbsp; / &nbsp; PLANNER</div><div class="paper-title">My study plan</div>
          <div class="paper-line"><i>✓</i> Review lecture notes</div><div class="paper-line"><i>✓</i> Practice problems</div>
          <div class="paper-line"><i></i> Read chapter four</div></div><div class="desk-pencil" aria-hidden="true"></div>
        </div>
      </div>
      <div class="front-features" id="workspace"><h2>Inside your workspace</h2>
        <div class="feature-grid">
          ${feature(2, "sage", "calendar-days", "Daily planner", "Keep classes, exams and study sessions on one schedule.")}
          ${feature(4, "lavender", "graduation-cap", "Academic progress", "Track your marks and bring your own grading system.")}
          ${feature(3, "apricot", "notebook-pen", "Class notes", "Keep ideas, formulas and revision notes together.")}
        </div>
      </div>
    </main></div>`;
  icons();
}

function studentProfile() {
  const initials = db.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const completed = db.tasks.filter((t) => t.done).length;
  const detail = (label, value) =>
    `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
  return (
    `<div class="profile-cover"><div class="profile-avatar">${esc(initials)}</div>
    <div><span>${user ? "Student profile" : "Demo student profile"}</span><h1>${esc(db.name)}</h1><p>${esc(levels[db.level])}${db.institution ? " · " + esc(db.institution) : ""}</p></div>
    ${btn("level", "Edit profile", "pencil", "light")}</div>
    <div class="profile-stats">${[
      [db.courses.length, "Subjects", "book-open"],
      [
        completed + " / " + db.tasks.length,
        "Tasks completed",
        "square-check-big",
      ],
      [gpa(stats()), "Estimated CGPA", "graduation-cap"],
    ]
      .map(
        ([value, label, icon]) =>
          `<div>${ic(icon, 20)}<b>${esc(value)}</b><span>${label}</span></div>`,
      )
      .join("")}</div>
    <div class="profile-details">
    ${card("Academic profile", "school", "", `<dl>${detail("Institution", db.institution || "No institution added")}${detail("Study goal", db.goal || "Add a goal to guide your studies.")}</dl>`)}
    ${card(
      "Grading system",
      "sliders-horizontal",
      btn("scale", "Manage", "", "link"),
      `<div class="grade-summary"><b>${gp(100)}</b> point scale</div><p>${scale().length} grade bands used for GPA estimates.</p>` +
        (db.gradingText
          ? '<details><summary>Saved grading text</summary><p class="pre">' +
            esc(db.gradingText) +
            "</p></details>"
          : "") +
        (!user && demoGradingEdited
          ? btn("signup", "Create an account to keep this scale", "", "link")
          : ""),
    )}
    </div>` +
    card(
      "Reminders",
      "bell",
      "",
      row(
        "Class alerts · Asia/Dhaka",
        btn(
          "nudge",
          db.remind ? "Wellness on" : "Wellness off",
          "bell",
          "light",
        ),
      ) + "<p>Keep StudyNest open for class alerts and wellness reminders.</p>",
    )
  );
}
