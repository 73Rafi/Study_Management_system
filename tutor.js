const fs = require("node:fs");
const { spawn } = require("node:child_process");
const { execFileSync, spawnSync } = require("node:child_process");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { rateLimit } = require("express-rate-limit");

const port = Number(process.env.STUDYNEST_OLLAMA_PORT || 11434);
const origin = `http://127.0.0.1:${port}`;
const model = process.env.STUDYNEST_TUTOR_MODEL || "llama3.2";
const levels = ["classes 5–7", "classes 8–10", "classes 11–12", "university"];
let starting, ownedServer;

function ollamaCommand() {
  if (process.env.STUDYNEST_OLLAMA_BIN) return process.env.STUDYNEST_OLLAMA_BIN;
  if (process.platform === "win32") {
    const candidates = [
      path.join(
        process.env.LOCALAPPDATA || "",
        "Programs",
        "Ollama",
        "ollama.exe",
      ),
      "H:\\tools\\Ollama\\ollama.exe",
    ];
    return (
      candidates.find((candidate) => candidate && fs.existsSync(candidate)) ||
      "ollama"
    );
  }
  return "ollama";
}
async function available() {
  try {
    return (
      await fetch(origin + "/api/version", { signal: AbortSignal.timeout(800) })
    ).ok;
  } catch {
    return false;
  }
}
async function startLocalModelServer() {
  if (await available()) return;
  const command = ollamaCommand();
  const child = spawn(command, ["serve"], {
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"],
    env: {
      ...process.env,
      OLLAMA_HOST: `127.0.0.1:${port}`,
      OLLAMA_NO_CLOUD: "1",
    },
  });
  ownedServer = child;
  let failed = false;
  let startupError = "";
  child.stderr?.on("data", (chunk) => {
    startupError += chunk.toString().slice(0, 1000);
  });
  child.once("error", (error) => {
    failed = true;
    startupError = error.message;
  });
  for (let i = 0; i < 35; i++) {
    await delay(200);
    if (await available()) return;
    if (failed || child.exitCode !== null) break;
  }
  await stopOwnedServer();
  throw Error(
    `Ollama could not start using ${command}.${startupError ? " " + startupError.trim() : " Check the Ollama installation and local port."}`,
  );
}
async function stopOwnedServer() {
  const child = ownedServer;
  if (!child) return;
  ownedServer = undefined;
  if (process.platform === "win32" && child.pid && child.exitCode === null) {
    spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], {
      windowsHide: true,
      stdio: "ignore",
      timeout: 5000,
    });
    return;
  }
  if (child.exitCode === null) {
    child.kill();
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      delay(5000),
    ]);
  }
}
process.on("exit", () => {
  if (
    process.platform === "win32" &&
    ownedServer?.pid &&
    ownedServer.exitCode === null
  )
    spawnSync("taskkill.exe", ["/pid", String(ownedServer.pid), "/t", "/f"], {
      windowsHide: true,
      stdio: "ignore",
      timeout: 5000,
    });
  else ownedServer?.kill();
});
// Release a model service started by this process when the terminal closes.
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    stopOwnedServer().finally(() => process.exit(0));
  });

function messagesValid(messages) {
  return (
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= 9 &&
    messages.length % 2 === 1 &&
    messages.every(
      (m, i) =>
        m &&
        m.role === (i % 2 ? "assistant" : "user") &&
        typeof m.content === "string" &&
        m.content.trim() &&
        m.content.length <= 6000,
    )
  );
}

module.exports = function registerTutor(app) {
  app.post(
    "/api/tutor",
    rateLimit({
      windowMs: 60000,
      limit: 15,
      message: "Please wait a minute before sending another question.",
    }),
    async (req, res) => {
      const { messages, level } = req.body ?? {};
      if (
        !messagesValid(messages) ||
        !Number.isInteger(level) ||
        !levels[level]
      )
        return res.status(400).send("Check the conversation and try again.");
      const disconnected = new AbortController();
      res.once("close", () => disconnected.abort());
      const signal = AbortSignal.any([
        disconnected.signal,
        AbortSignal.timeout(180000),
      ]);
      const write = (event) => res.write(JSON.stringify(event) + "\n");
      res.set({
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "X-Accel-Buffering": "no",
        "Cache-Control": "no-store",
      });
      res.flushHeaders();
      let errorMessage =
        "The tutor could not finish this reply. Please try again.";
      try {
        write({
          status:
            "Loading the tutor. The first reply can take a minute while the model starts.",
        });
        starting ??= startLocalModelServer().finally(() => {
          starting = undefined;
        });
        try {
          await starting;
        } catch (error) {
          errorMessage = error.message;
          throw error;
        }
        signal.throwIfAborted();
        const response = await fetch(origin + "/api/chat", {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            stream: true,
            keep_alive: "10m",
            options: { num_predict: 350, num_ctx: 4096 },
            messages: [
              {
                role: "system",
                content: `You are a friendly study tutor for a student in ${levels[level]} in Bangladesh. Answer their actual question in the language they use. Start with a direct answer, explain briefly and give a worked example when helpful. For a quiz ask one question at a time. Use plain text. If unsure, say so. You can see only this conversation. Keep explanations suitable for the student's level. For personal medical questions suggest speaking with a qualified professional.`,
              },
              ...messages.map(({ role, content }) => ({ role, content })),
            ],
          }),
        });
        if (!response.ok) {
          if (response.status === 404)
            errorMessage =
              "The tutor model is missing. Ask the StudyNest administrator to install the configured Ollama model.";
          throw Error("Model service unavailable");
        }
        let buffer = "",
          hasText = false;
        for await (const chunk of response.body.pipeThrough(
          new TextDecoderStream(),
        )) {
          buffer += chunk;
          const lines = buffer.split("\n");
          buffer = lines.pop();
          for (const line of lines) {
            if (!line.trim()) continue;
            const event = JSON.parse(line);
            if (event.error) throw Error("Generation failed");
            const text = event.message?.content;
            if (text) {
              write({ text });
              hasText = true;
            }
            if (event.done && hasText) {
              write({ done: true });
              return res.end();
            }
          }
        }
        throw Error("Incomplete response");
      } catch {
        if (disconnected.signal.aborted) return;
        if (signal.aborted)
          errorMessage = "The tutor timed out. Try a shorter question.";
        if (!res.headersSent) return res.status(503).send(errorMessage);
        write({ error: errorMessage });
        res.end();
      }
    },
  );
};
