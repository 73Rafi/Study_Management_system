# School Management SSO

StudyNest accepts one-time student tickets from DevLoop School Management System. The browser receives the ticket in the URL fragment, immediately removes it from the address bar, and posts it to this server. This server redeems the ticket directly with the school server over HTTPS using a shared secret, then creates StudyNest's normal HttpOnly session cookie.

## Configure local development

Both apps now read their local `.env` file on startup. The local `.env` files are ignored by Git and contain the same random `STUDYNEST_SSO_SECRET`; the School Management `.env` also points to the local StudyNest URL, and StudyNest's `.env` points to the School Management exchange API.

After starting both apps with their usual commands, sign in to the school system and choose **Open StudyNest**. The link opens the StudyNest dashboard directly. For deployment, configure these environment variables in the server environment instead of using the local `.env` files. Use HTTPS for both sites and keep the shared secret server-side.

To rotate the shared secret, update `STUDYNEST_SSO_SECRET` in both ignored `.env` files while the apps are stopped, then start them again. Generate a value with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

On first SSO sign-in, StudyNest creates a local planner account mapped to the school's stable `school_id` and `student_code`. Later SSO sign-ins open the same planner. The StudyNest dashboard opens immediately, and the level is refreshed from the student's current school grade: classes 5–7 use Class 5–7, 8–10 use Class 8–10, 11–12 use Class 11–12, and higher grades use University. A level change also updates the default grading scale while preserving the student's planner entries. The account receives a random password that is never shown or stored in plain text. Existing StudyNest accounts are not automatically merged with school accounts.

The school ticket expires after 60 seconds and can be redeemed only once. StudyNest calls the exchange endpoint with `X-Requested-With: devloop-sms` and `X-StudyNest-SSO-Secret`; the school backend returns the verified student ID, code, school, name and class grade. StudyNest sets its own session cookie after validating that response.
