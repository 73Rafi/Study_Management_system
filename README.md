<<<<<<< HEAD
# StudyNest

A responsive student planner for Bangladesh. Use Node.js 24 or later for built-in SQLite support.

## Run locally

```sh
npm ci
npm start
```

Visit http://localhost:3000. Choose **Try the demo** to explore the sample planner or **Create my workspace** to save your work. Returning students with an active session go straight to the dashboard. Open **Student profile** to edit your display name, study level, optional institution and goal, or view progress.

Run `npm test` with Playwright Chromium, system Chromium on Linux or Chrome on Windows. Set `CHROMIUM` to use another executable. Tests use a temporary SQLite database on port 3163. The server uses PORT or 3000.

## Add a grading system

Open **Academics → Grading system** or **Student profile → Grading system → Manage**.

- **Enter bands** lets you edit each minimum percentage and its grade points in separate fields. Start with the supplied bands and add or remove rows as needed.
- **Upload photo** reads a JPG, PNG or WebP grading sheet in your browser using locally served English and Bangla OCR. Review and correct the plain text. **Save text only** keeps it as a reference. To update GPA calculations, choose **Find grade bands in text**, check the percentages and points, then **Save text and apply bands**. Clear photos with marks and points on the same line work best.
- Signed-in accounts keep the reviewed text and active bands in SQLite. In the demo, choose **Create account** and leave **Use my demo grading system** selected to keep them.

## Plan your studies

- Classes 5–7 earn stars for finishing missions. Classes 8–10 get a revision challenge. Classes 11–12 see an exam countdown. University students get a course-focused dashboard and 20-minute class warnings.
- In Academics, add subjects, credits and syllabus topics, one per line. Check off topics or turn them into revision tasks. Add class, quiz, midterm and final marks under the same term label to group them. Use Record GPA for official figures.
- Each subject percentage is the weighted mean of entered percentages. With weights 30 and 70, marks of 8/10 and 60/100 yield 66%. The editable scale converts percentages to points. GPA weights subject points by credits within a term. CGPA includes every recorded subject-term pair. Incomplete terms are estimates. The illustrations of 5- and 4-point grading are editable. Verify your institution’s thresholds, elective rules, retake policy and credit requirements. Official GPAs are kept separate from estimates.
- Schedule shows a rolling day, week, month or year from the selected date. Repeat end dates are inclusive. Monthly and yearly repeats skip nonexistent dates. Editing a repeating class changes the whole series. Classes must end on the same day. Print the agenda to paper or a local PDF.
- Class alerts run in Asia/Dhaka time while the page is running. Background throttling, device sleep and closed tabs can prevent alerts. Wellness tips appear hourly for 10 seconds and can be disabled. Water, portion, mood and study entries are self-reported. Suggestions are general wellbeing prompts.
- Notes accept বাংলা and English. Use the formula menu to insert plain-text notation. The three note sizes change the writing area.

## Recommendations and privacy

Sign in, then select **Ask a tutor** on the dashboard or open **AI Coach → Study chat**. Use the chat to get a reply and follow-up help. The separate generated AI wellness plan still requires an OpenAI API key. **Ask the tutor** in that section opens the local chat. Replies appear as they are generated. Press Enter to send and Shift+Enter for another line. The conversation stays in the current tab and clears on refresh or **New chat**. The model receives the student's study level, their question and up to four recent exchanges.

Study chat uses Ollama on the StudyNest server. With Ollama installed and `llama3.2` available locally, start StudyNest normally. It connects to the local service or starts it on the first chat request. The chat displays a status while the local model loads. On a new machine, install Ollama and run `ollama pull llama3.2` once. Set `STUDYNEST_OLLAMA_BIN` if the server cannot find the Ollama program, and `STUDYNEST_TUTOR_MODEL` to select another installed local chat model. The first reply can take longer while the model loads.

Local rules use results, credit weights and unfinished topics to build a revision plan. To enable optional AI generation, set OPENAI_API_KEY on the server before starting it. A signed-in student explicitly requests each generation. The server sends numeric summaries to OpenAI Responses with storage disabled. This can incur API charges and is subject to the provider’s data policies. No names, course titles or note bodies are included. Review consent and applicable child privacy requirements before enabling third-party processing. The live provider was not tested here.

POST /api/signup and /api/login accept JSON username and password. Protected routes include GET /api/me, PUT /api/state, POST /api/logout and POST /api/coach. Credentials use bcrypt cost 12. Sessions use random HttpOnly SameSite=Strict cookies, expire after 12 hours and reset on restart. Concurrent stale writes are rejected. State requests are limited to 2 MB. A failed save requires attention before refreshing.

SQLite stores accounts, student profiles, grade bands and planner entries in relational tables in `data/studynest.sqlite`. The first startup imports accounts and workspaces from an existing `users.json` in one transaction. The original is retained as a backup. Set `DATABASE_PATH` to change the database location and `LEGACY_USER_FILE` to import a specific legacy file when initializing it. Personal records are plaintext on disk. Keep the database, its journal files and any legacy backup private. Before deploying for real students, use HTTPS with NODE_ENV=production, encrypted storage and backups, validated record schemas, safe recovery and deletion procedures, and a child-safeguarding and privacy review. Set appropriate server and proxy limits. Do not use real sensitive data in the demo.

## Bangladesh research and design decisions

- [UNICEF Bangladesh on education](https://www.unicef.org/bangladesh/en/education) identifies gaps in foundational literacy and numeracy and increasing dropout with age. Younger students get small missions and topic-by-topic revision.
- [World Bank on secondary education in Bangladesh, September 2023](https://www.worldbank.org/en/news/press-release/2023/09/22/world-bank-helps-bangladesh-improve-secondary-education) discusses learning losses and personalized and remedial learning. The planner identifies low-scoring subjects and links study plans to syllabus items.
- [UNICEF on climate-related school disruptions, January 2025](https://www.unicef.org/press-releases/nearly-quarter-billion-childrens-schooling-was-disrupted-climate-crises-2024-unicef) includes Bangladesh among the countries most affected. My Tasks → Catch up distributes overdue work at two tasks per day. A printable agenda and locally served fonts, icons and art help reduce dependence on external services. Server access is still required for account saves.

These are design responses to published research. Student usability testing and validation with Bangladeshi teachers remain to be done.

The banner is an AI-generated illustration inspired by Curzon Hall in Dhaka. Plus Jakarta Sans and Lucide licenses are included in public/.
=======
# Study_Management_system
>>>>>>> df5af58372e7ec165b4bed69620f9af4de1c96ca
