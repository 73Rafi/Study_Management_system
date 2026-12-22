function bandRow(minimum = "", points = "") {
  const number = (label, value, limit = "") =>
    `<input aria-label="${label}" type="number" min="0" ${limit} step="any" required value="${esc(value)}">`;
  return `<div class="band-row">${number("Minimum percentage", minimum, 'max="100"')}${number("Grade points", points)}<button type="button" class="remove-band" aria-label="Remove band">${ic("x", 15)}</button></div>`;
}
function suggestedBands(text) {
  const rows = [];
  const normalized = text.replace(/[০-৯]/g, (n) =>
    String(n.charCodeAt(0) - 2534),
  );
  for (const line of normalized.split(/\r?\n|,/)) {
    const numbers = line.match(/\d+(?:\.\d+)?/g)?.map(Number);
    if (!numbers || numbers.length < 2 || numbers.length > 3) continue;
    let minimum = numbers[0];
    if (numbers.length === 3) minimum = Math.min(numbers[0], numbers[1]);
    if (/^\s*(below|less than|under|<)/i.test(line)) minimum = 0;
    rows.push([minimum, numbers.at(-1)]);
  }
  return rows;
}
function gradingEditor() {
  let photoMode = false,
    preview = false,
    busy = false;
  const markup = (rows) => rows.map(([m, p]) => bandRow(m, p)).join("");
  modal(
    "Grading system",
    `
    <div class="grade-method"><button type="button" id="manual-method" aria-pressed="true">${ic("pencil", 16)} Enter bands</button>
      <button type="button" id="photo-method" aria-pressed="false">${ic("camera", 16)} Upload photo</button></div>
    <div id="photo-panel" hidden>
      <label>Grading sheet photo<input id="grade-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <small>JPG, PNG or WebP · up to 12 MB · English and বাংলা</small>
      <p id="ocr-status" role="status"></p>
      <label>Grading text<textarea id="grading-text" maxlength="30000" rows="5" placeholder="Text from your photo appears here for review.">${esc(db.gradingText || "")}</textarea></label>
      <button class="light" type="button" id="preview-bands">Find grade bands in text</button>
    </div>
    <div id="bands-panel"><p id="band-help">Enter the lowest percentage and grade points for each band. Include a band starting at 0%.</p>
      <div class="band-labels"><span>Minimum %</span><span>Grade points</span></div>
      <div id="band-list">${markup(scale())}</div>
      <button type="button" id="add-band" class="link">${ic("plus", 15)} Add band</button>
    </div>
    ${user ? "" : "<small>Trying the demo? Create an account afterward to keep your grading system.</small>"}
    `,
    "Save grading system",
    async () => {
      let newScale = db.scale;
      if (!photoMode || preview) {
        const rows = Array.from(list.children, (row) =>
          Array.from(
            row.querySelectorAll("input"),
            (input) => input.valueAsNumber,
          ),
        ).sort((a, b) => b[0] - a[0]);
        if (!rows.length || rows.at(-1)[0] !== 0)
          throw Error("Include a band starting at 0%.");
        if (
          rows.some(
            ([m, p], i) =>
              !Number.isFinite(m) ||
              !Number.isFinite(p) ||
              m < 0 ||
              m > 100 ||
              p < 0 ||
              (i > 0 && (m === rows[i - 1][0] || p > rows[i - 1][1])),
          )
        )
          throw Error(
            "Use each minimum once. Higher percentages must earn equal or higher points.",
          );
        newScale = rows.map((pair) => pair.join(":")).join(",");
      }
      if (photoMode && !area.value.trim())
        throw Error("Choose a photo or enter its grading text first.");
      if (photoMode) db.gradingText = area.value.trim();
      db.scale = newScale;
      if (!user) demoGradingEdited = true;
      if ((await save()) === false)
        throw Error(
          "Could not save your grading system. Check the save message and retry.",
        );
      toast(
        user ? "Grading system saved." : "Grading system updated in the demo.",
      );
    },
  );
  const list = $("#band-list"),
    area = $("#grading-text"),
    status = $("#ocr-status"),
    photo = $("#grade-photo"),
    submit = dialog.querySelector(".primary");
  let manualDraft = scale();
  function update() {
    $("#manual-method").setAttribute("aria-pressed", String(!photoMode));
    $("#photo-method").setAttribute("aria-pressed", String(photoMode));
    $("#photo-panel").hidden = !photoMode;
    $("#bands-panel").hidden = photoMode && !preview;
    list
      .querySelectorAll("input")
      .forEach((input) => (input.disabled = photoMode && !preview));
    submit.disabled = busy;
    submit.textContent = photoMode
      ? preview
        ? "Save text and apply bands"
        : "Save text only"
      : "Save grading system";
    $("#band-help").textContent = photoMode
      ? "Check each suggested band against your grading sheet before applying it."
      : "Enter the lowest percentage and grade points for each band. Include a band starting at 0%.";
    $("#error").textContent = "";
    icons();
  }
  $("#manual-method").onclick = () => {
    if (!photoMode || busy) return;
    photoMode = preview = false;
    list.innerHTML = markup(manualDraft);
    update();
  };
  $("#photo-method").onclick = () => {
    if (photoMode) return;
    manualDraft = Array.from(list.children, (r) =>
      Array.from(r.querySelectorAll("input"), (i) => i.value),
    );
    photoMode = true;
    update();
  };
  area.oninput = () => {
    preview = false;
    update();
  };
  $("#preview-bands").onclick = () => {
    const rows = suggestedBands(area.value);
    if (!rows.length) {
      status.textContent =
        "No bands found. You can save the text alone or enter bands manually.";
      return;
    }
    preview = true;
    list.innerHTML = markup(rows);
    update();
    status.textContent =
      "Review the suggested bands below, including any rows the photo reader missed.";
  };
  $("#add-band").onclick = () => {
    list.insertAdjacentHTML("beforeend", bandRow());
    list.lastElementChild.querySelector("input").focus();
    icons();
  };
  list.onclick = (e) =>
    e.target.closest(".remove-band")?.closest(".band-row").remove();
  photo.onchange = async () => {
    const file = photo.files[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 12 * 1024 * 1024
    ) {
      status.textContent = "Choose a JPG, PNG or WebP image under 12 MB.";
      photo.value = "";
      return;
    }
    busy = true;
    preview = false;
    photo.disabled =
      area.disabled =
      $("#preview-bands").disabled =
      $("#manual-method").disabled =
        true;
    status.textContent = "Preparing the photo reader…";
    update();
    let worker,
      timeout,
      finished = false;
    const cancel = () => fail(new Error("Reading cancelled."));
    let fail;
    const failure = new Promise((_, reject) => {
      fail = reject;
    });
    dialog.addEventListener("close", cancel, { once: true });
    try {
      const read = async () => {
        const { default: engine } =
          await import("/ocr/js/tesseract.esm.min.js");
        if (finished) return;
        worker = await engine.createWorker(["eng", "ben"], 1, {
          workerPath: "/ocr/js/worker.min.js",
          workerBlobURL: false,
          corePath: "/ocr/core/tesseract-core-lstm.wasm.js",
          langPath: "/ocr/lang",
          errorHandler: fail,
          logger: (m) => {
            if (!finished && m.status === "recognizing text")
              status.textContent =
                "Reading photo… " + Math.round(m.progress * 100) + "%";
          },
        });
        if (finished) return worker.terminate();
        return (await worker.recognize(file)).data.text.trim();
      };
      timeout = setTimeout(() => fail(new Error("Reading timed out.")), 120000);
      const text = await Promise.race([read(), failure]);
      if (!text) throw Error("No readable text.");
      if (text.length > 30000) throw Error("Sheet too long.");
      area.value = text;
      status.textContent =
        "Review the text below. Save it as a reference or find bands to use for GPA.";
    } catch {
      status.textContent =
        "Couldn’t read this photo. Try a closer, clearer crop or type the text below.";
    } finally {
      finished = true;
      clearTimeout(timeout);
      dialog.removeEventListener("close", cancel);
      await worker?.terminate();
      if (photo.isConnected && dialog.open) {
        busy = false;
        photo.disabled =
          area.disabled =
          $("#preview-bands").disabled =
          $("#manual-method").disabled =
            false;
        update();
      }
    }
  };
}
