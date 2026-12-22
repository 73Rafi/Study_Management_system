const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { DatabaseSync } = require("node:sqlite"),
  { spawn } = require("node:child_process");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "studynest-check-")),
  file = path.join(temp, "test.sqlite"),
  base = "http://127.0.0.1:3163";
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: 3163, DATABASE_PATH: file, NODE_ENV: "test" },
  windowsHide: true,
  stdio: "inherit",
});
const stopped = new Promise((resolve) => server.once("exit", resolve));
(async () => {
  let br;
  try {
    br = await chromium.launch({
      executablePath:
        process.env.CHROMIUM ||
        [
          chromium.executablePath(),
          "/usr/bin/chromium",
          "C:/Program Files/Google/Chrome/Application/chrome.exe",
        ].find((p) => fs.existsSync(p)),
      args: ["--no-sandbox"],
    });
    const p = await br.newPage({ viewport: { width: 1440, height: 1000 } });
    let errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null)
        throw Error("Test server exited during startup.");
      if (
        await fetch(base).then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    await p.goto(base);
    await p
      .getByRole("heading", { name: "Your studies, in good order." })
      .waitFor();
    await p.getByRole("button", { name: "Try the demo" }).click();
    await p.waitForSelector(".hero");
    assert.equal((await p.request.post(base + "/api/tutor", {data:{}})).status(),401);
    assert.equal(
      (await p.request.put(base + "/api/state", { data: {} })).status(),
      401,
    );
    for (let width of [390, 820, 1100, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      for (let i = 0; i < 8; i++) {
        await p.evaluate((i) => {
          page = i;
          render();
        }, i);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow " + i + " " + width,
        );
      }
    }
    await p.clock.install({ time: new Date("2026-04-04T02:39:00Z") });
    await p.clock.pauseAt(new Date("2026-04-04T02:40:00Z"));
    await p.evaluate(() => {
      db.events = [
        {
          name: "Test class",
          kind: "Class",
          start: "09:00",
          end: "09:45",
          date: date(),
        },
      ];
      lastMinute = "";
      tick();
    });
    assert.match(await p.innerText("#toast"), /20 minutes/);
    await p.clock.fastForward(11000);
    assert.equal(await p.locator("#toast").isVisible(), false);
    await p.clock.fastForward(1189000);
    await p.evaluate(() => tick());
    assert.match(await p.innerText("#toast"), /starts now/);
    await p.clock.fastForward(2700000);
    await p.evaluate(() => tick());
    assert.match(await p.innerText("#toast"), /has ended/);
    await p.clock.resume();
    await p.reload();
    await p.getByRole("button", { name: "Try the demo" }).click();
    const click = (a) =>
        p
          .locator('[data-action="' + a + '"]:visible')
          .first()
          .click(),
      fill = (n, v) => p.locator('[name="' + n + '"]').fill(v),
      submit = async () => {
        await p.locator("dialog .primary").click();
        await p.waitForSelector("dialog", { state: "hidden" });
      };
    for (const l of ["Class 5–7", "Class 8–10", "Class 11–12", "University"]) {
      await click("level");
      await p.selectOption("[name=level]", { label: l });
      await submit();
      assert(await p.getByRole("button",{name:"Water guide & set goal"}).isVisible());
      assert(await p.getByRole("button",{name:"Log this food"}).isVisible());
    }
    await click("signup");
    const credentials = { username: "Tester", password: "test-pass-1234" };
    for (let [k, v] of Object.entries(credentials)) await fill(k, v);
    await submit();
    const database = new DatabaseSync(file, { readOnly: true });
    assert.match(
      database.prepare("SELECT hash FROM users WHERE username=?").get("Tester")
        .hash,
      /^\$2/,
    );
    database.close();
    assert.equal((await p.request.post(base + "/api/tutor", {data:{level:1,messages:[]}})).status(),400);
    await p.getByRole("button", {name:"Ask a tutor"}).click();
    const chatRequests = [];
    await p.route("**/api/tutor", route => {
      chatRequests.push(route.request().postDataJSON());
      return route.fulfill({contentType:"application/x-ndjson", body:'{"text":"Try " }\n{"text":"one half."}\n{"done":true}\n'});
    });
    await p.getByLabel("Your question").fill("Explain fractions");
    await p.getByLabel("Your question").press("Enter");
    await p.locator(".chat-bubble.assistant").getByText("Try one half.").waitFor();
    await p.getByLabel("Your question").fill("Show me another.");
    await p.getByRole("button",{name:"Send",exact:true}).click();
    await p.waitForFunction(() => document.querySelectorAll(".chat-bubble.assistant").length === 2 && !document.querySelector("#stop-tutor"));
    assert.deepEqual(chatRequests[1].messages.map(m => m.role),["user","assistant","user"]);
    await p.getByRole("button",{name:"New chat"}).click();
    assert.equal(await p.locator(".chat-bubble").count(),0);
    await click("page:0");
    await click("tasks");
    await fill("name", "Read ব্যাকরণ");
    await submit();
    await p.locator(".box").click();
    await click("notes");
    await fill("name", "Motion");
    await p.selectOption("#formula", "F = ma");
    await submit();
    await click("page:4");
    await click("courses");
    await fill("name", "Math");
    await fill("syllabus", "Arithmetic\nAlgebra");
    await submit();
    await click("results");
    await fill("score", "77");
    await submit();
    await click("reports");
    await fill("score", "3.35");
    await submit();
    assert.equal(await p.evaluate(() => gpa(stats())), "3.75");
    const account = p.getByLabel("Account options for Tester");
    await account.click();
    assert(await p.locator(".account-options").getByText("Log out").isVisible());
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".account-menu").getAttribute("open"), null);
    await account.press("Enter");
    await p.locator(".account-options").getByRole("button", { name: "Student profile" }).click();
    await p.locator("header").getByRole("heading", { name: "Student profile" }).waitFor();
    await click("level");
    await fill("institution", "Dhaka College");
    await fill("goal", "Review algebra on Fridays");
    await submit();
    await click("scale");
    await p
      .locator(".band-row")
      .first()
      .getByLabel("Grade points")
      .fill("4.25");
    await submit();
    assert.equal(await p.evaluate(() => gp(100)), 4.25);
    await click("scale");
    await p.locator("#photo-method").click();
    await p
      .locator("#grading-text")
      .fill("Use the department conversion chart for semester grades.");
    await submit();
    assert.equal(await p.evaluate(() => gp(100)), 4.25);
    await click("scale");
    await p.locator("#photo-method").click();
    const image = await p.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 760;
      canvas.height = 255;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 760, 255);
      ctx.fillStyle = "black";
      ctx.font = "40px Arial";
      [
        "Minimum percent    Grade points",
        "80 to 100                  4.0",
        "0 to 79                      1.0",
      ].forEach((line, i) => ctx.fillText(line, 25, 55 + 75 * i));
      return canvas.toDataURL().split(",")[1];
    });
    await p
      .locator("#grade-photo")
      .setInputFiles({
        name: "scale.png",
        mimeType: "image/png",
        buffer: Buffer.from(image, "base64"),
      });
    await p.waitForFunction(
      () => document.querySelector("#grading-text").value.includes("100"),
      null,
      { timeout: 70000 },
    );
    await p.locator("#grading-text").fill("80 to 100    4.0\n0 to 79    1.0");
    await p.locator("#preview-bands").click();
    assert.equal(await p.locator(".band-row").count(), 2);
    await submit();
    assert.equal(await p.evaluate(() => gpa(stats())), "1.00");
    await click("page:2");
    await click("events");
    await fill("name", "Algebra");
    await p.selectOption("[name=repeat]", "Weekly");
    await submit();
    assert.equal(await p.evaluate(() => events(shift(today, 7)).length), 1);
    await click("page:5");
    await click("water-guide");
    assert(await p.getByRole("link", {name:"American Academy of Pediatrics"}).isVisible());
    await fill("waterGoalMl", "250");
    await submit();
    await click("water");
    await submit();
    assert.match(await p.locator(".water-summary").innerText(), /below your goal/);
    await click("water");
    await fill("amount", "150");
    await submit();
    assert.match(await p.locator(".water-summary").innerText(), /logged your personal goal/);
    await p.getByRole("button", {name:"Log this food"}).first().click();
    const suggestedFood = await p.locator('dialog [name="name"]').inputValue();
    await fill("amount", "1 serving");
    await submit();
    await p.evaluate(() => queue);
    await p.reload();
    await p.waitForSelector(".done");
    assert.equal(await p.evaluate(() => db.waterGoalMl),250);
    assert.equal(await p.evaluate(() => sum("Water")),250);
    assert.equal(await p.evaluate(() => logs("Food").at(-1).name),suggestedFood);
    await click("water-guide");
    await fill("waterGoalMl","");
    await submit();
    assert.equal(await p.locator(".water-summary progress").count(),0);
    assert.deepEqual(
      await p.evaluate(() => [
        db.institution,
        db.goal,
        db.gradingText,
        db.scale,
      ]),
      [
        "Dhaka College",
        "Review algebra on Fridays",
        "80 to 100    4.0\n0 to 79    1.0",
        "80:4,0:1",
      ],
    );
    assert.deepEqual(
      await p.evaluate(() => [
        db.notes[0].body,
        db.logs[0].amount,
        db.reports[0].score,
      ]),
      ["F = ma", "100", "3.35"],
    );
    let other = await br.newContext();
    const otherRes = await other.request.post(base + "/api/signup", {
      data: { ...credentials, username: "Other" },
    });
    assert.equal((await otherRes.json()).state, null);
    assert.equal(
      (
        await other.request.put(base + "/api/state", {
          data: { username: "Tester", version: 0 },
        })
      ).status(),
      409,
    );
    await p.request.post(base + "/api/logout", { data: {} });
    assert.equal((await p.request.get(base + "/api/me")).status(), 401);
    assert.equal(
      (
        await p.request.post(base + "/api/login", {
          data: { ...credentials, password: "wrong-pass-123" },
        })
      ).status(),
      401,
    );
    assert.equal(
      (
        await p.request.post(base + "/api/login", { data: credentials })
      ).status(),
      200,
    );
    assert.deepEqual(errors, []);
    console.log("Browser and API checks passed");
  } finally {
    if (br) await br.close();
    server.kill();
    await stopped;
    for (const suffix of ["", "-wal", "-shm"])
      fs.rmSync(file + suffix, { force: true });
    fs.rmdirSync(temp);
  }
})();
