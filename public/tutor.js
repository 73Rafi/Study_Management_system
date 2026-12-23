let tutorOwner,
  turns = [],
  draft = "",
  pending = null,
  chatError = "";

function tutorCard() {
  if (tutorOwner !== user?.username) {
    pending?.controller.abort();
    tutorOwner = user?.username;
    turns = [];
    pending = null;
    draft = "";
    chatError = "";
  }
  if (!user)
    return card(
      "Study chat",
      "messages-square",
      "",
      "<p>Ask a question in English or বাংলা and work through it with a tutor. Sign in to start a conversation.</p>" +
        btn("login", "Sign in to chat", "log-in", "primary"),
    );
  return `<section id="tutor-panel" aria-label="Study chat">
    <div class="heading">${ic("messages-square", 22)}<h3>Study chat</h3>
    <button type="button" id="new-chat" class="link" ${!turns.length && !pending && !chatError ? "hidden" : ""}>New chat</button></div>
    <div id="tutor-history" role="region" aria-label="Conversation" tabindex="0">${chatHistory()}</div>
      <p id="tutor-status" role="status">${esc(pending ? pending.status : chatError)}</p>
    <form id="tutor-form"><label for="tutor-input">Your question</label>
    <textarea id="tutor-input" rows="2" maxlength="2000" placeholder="Ask about a topic or type a follow-up…" required>${esc(draft)}</textarea>
    <div class="tutor-controls"><small>Local AI · Chat clears on refresh</small>
    ${pending ? '<button id="stop-tutor" class="light" type="button">Stop reply</button>' : '<button class="primary" type="submit">Send ' + ic("send", 16) + "</button>"}</div></form></section>`;
}
function bubble(role, text) {
  return `<div class="chat-bubble ${role}"><strong>${role === "user" ? "You" : "Tutor"}</strong><div>${esc(text)}</div></div>`;
}
function chatHistory() {
  if (!turns.length && !pending)
    return `<div class="chat-intro"><h4>What are you working on?</h4>
    <p>Ask for an explanation, a worked example or a practice question.</p><div class="row">
    ${["Explain fractions with an example", "Quiz me on photosynthesis"].map((q) => `<button class="light" type="button" data-question="${q}">${q}</button>`).join("")}</div></div>`;
  return (
    turns.map((m) => bubble(m.role, m.content)).join("") +
    (pending
      ? bubble("user", pending.question) + bubble("assistant", pending.answer)
      : "")
  );
}
function refreshTutor(focus = false) {
  const panel = document.querySelector("#tutor-panel");
  if (!panel) return;
  panel.outerHTML = tutorCard();
  icons();
  const history = document.querySelector("#tutor-history");
  history.scrollTop = history.scrollHeight;
  if (focus)
    document.querySelector("#tutor-input").focus({ preventScroll: true });
}
async function askTutor() {
  const question = draft.trim();
  if (!user || pending || !question) return;
  const request = {
    question,
    answer: "",
    status: "Connecting to the local tutor…",
    controller: new AbortController(),
  };
  pending = request;
  draft = "";
  chatError = "";
  refreshTutor(true);
  try {
    const response = await fetch("/api/tutor", {
      method: "POST",
      signal: request.controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: db.level,
        messages: [...turns.slice(-8), { role: "user", content: question }],
      }),
    });
    if (!response.ok) throw Error(await response.text());
    let buffer = "",
      complete = false;
    for await (const chunk of response.body.pipeThrough(
      new TextDecoderStream(),
    )) {
      if (pending !== request) return;
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.status) request.status = event.status;
        if (event.text) request.answer += event.text;
        if (event.done) complete = true;
      }
      const history = document.querySelector("#tutor-history");
      const status = document.querySelector("#tutor-status");
      if (status) status.textContent = request.status;
      if (history) {
        const atBottom =
          history.scrollTop + history.clientHeight >= history.scrollHeight - 30;
        history.querySelector(".assistant:last-child > div").textContent =
          request.answer;
        if (atBottom) history.scrollTop = history.scrollHeight;
      }
    }
    if (!complete || !request.answer.trim())
      throw Error("The reply was interrupted. Please try again.");
    turns.push(
      { role: "user", content: question },
      { role: "assistant", content: request.answer },
    );
  } catch (error) {
    if (pending !== request) return;
    chatError = request.controller.signal.aborted
      ? "Reply stopped."
      : error.message;
    if (!draft) draft = question;
  } finally {
    if (pending === request) {
      pending = null;
      refreshTutor();
    }
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id === "tutor-input") draft = e.target.value;
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "tutor-form") return;
  e.preventDefault();
  askTutor();
});
document.addEventListener("keydown", (e) => {
  if (
    e.target.id === "tutor-input" &&
    e.key === "Enter" &&
    !e.shiftKey &&
    !e.isComposing
  ) {
    e.preventDefault();
    if (!pending) e.target.form.requestSubmit();
  }
});
document.addEventListener("click", (e) => {
  if (e.target.closest("#stop-tutor")) pending?.controller.abort();
  if (e.target.closest("#new-chat")) {
    pending?.controller.abort();
    pending = null;
    turns = [];
    draft = "";
    chatError = "";
    refreshTutor(true);
  }
  const suggestion = e.target.closest("#tutor-panel [data-question]");
  if (suggestion) {
    draft = suggestion.dataset.question;
    askTutor();
  }
});
