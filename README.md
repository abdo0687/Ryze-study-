# Crunchless

An exam-aware study planner, built for Ryze Hacks 2026 (Student Wellbeing and Productivity).

**Live at https://crunchless.pages.dev.** Press **Try a demo week** to see it with two made-up midterms and a normal class timetable. No account needed.

In exam weeks, students don't know whether they can cover everything in the hours they really have, and one missed day wrecks the plan. Crunchless answers "does it fit?", builds the plan, checks what you learned after each session, and moves time to what you got wrong.

## What it does

**Plan**
- **Does it fit?** For each exam, it compares the study hours you need with the hours you really have after classes, plans, sleep and a daily study cap. Each exam reads fits, tight or does not fit, and when it doesn't fit, Crunchless suggests low-weight topics to skip or shorten, naming the course each one belongs to.
- **A day-by-day plan.** Weak topics first, spaced review before each exam, breaks between sessions, an hour kept free before an exam and a lighter day after one.
- **Replan in one tap.** Mark a session done or missed and the rest of the plan moves without breaking your daily cap.
- **A lighter plan when you fall behind.** Miss two or more sessions in a row and Today offers, in one tap, to take a quarter off each day's study and spread the rest out again. "Does it fit?" then shows honestly whether anything has to go.
- **Learns your real pace.** After a session, one tap says whether it took less, about the same or longer than planned. Your recent answers become a pace factor that stretches or shrinks every remaining estimate, so the plan and "Does it fit?" stay honest.
- **My week.** The next seven days as bars from waking to sleep: classes, exams, and how much study each day can still hold.

**Practise**
- **Quiz after each session.** Mark a session done and the AI writes 3 to 5 multiple-choice questions on that topic. A second AI pass answers them again without the key, and only the questions where both agree are kept. Your score updates how confident you are in the topic, and the plan gives more time to what you got wrong. If the AI is unavailable, you rate yourself from 1 to 5 instead.
- **Quiz from my notes.** Paste notes or upload slides as a PDF, and the questions come only from them.
- **Mistake deck.** Every question you get wrong is kept. The day before the exam, a card brings them back, and you can practise them any time from the exam's countdown. A question leaves the deck once you get it right.
- **Readiness score.** Each exam shows how ready you are as a percentage, from sessions done and quiz results, and names your weakest topic.
- **Focus timer.** Start a session as a timer; when it ends, the session is marked done.
- **Night before and exam day.** From 6 pm the evening before an exam, the plan shows only that exam's mistakes and its weakest topics, then says when it's time to sleep. On exam day it counts down, lists what to bring and offers one minute of box breathing.

**Set up faster**
- **Snap your syllabus or timetable.** Upload a photo or PDF and the AI reads exams, topics and classes from it. You tick what to add before anything is saved.
- **AI topic breakdown.** Paste a syllabus and the AI splits it into topics with time estimates you can edit.

**Fit into your day**
- **Add to my calendar.** Download the plan as a calendar file for Google, Apple or Outlook Calendar.
- **Reminders.** Browser notifications before each session, and a nudge when you've missed a day.
- **Install on your phone.** Crunchless installs from the browser like an app and works offline, apart from the AI features.
- **Compare with a friend.** Share a link with your exams and readiness. Your friend opens it and sees both side by side, with no account and nothing uploaded.
- **Reading comfort.** Three text sizes, an easier-reading mode with wider letter, word and line spacing, and read-aloud for the next session and every quiz question, using the browser's own voice.
- **Backup file.** Save the whole plan to one file and restore it later, so clearing the browser or changing phone loses nothing.
- **Turkish and English**, with a switch in the header. Dates, numbers and the AI's questions follow the language.

The planner works fully without the AI: every AI feature has a manual way to do the same thing.

## Privacy

There are no accounts and no database. Your exams, week, plan, quiz results and mistake deck stay in your browser's storage. A backup file is saved to your own device; nothing is uploaded.

The AI features send what you give them to Cloudflare Workers AI to be processed: a pasted syllabus, a photo or PDF of a syllabus or timetable, notes or slides you want a quiz from, or a course and topic name. Crunchless doesn't save any of it on a server; the answer comes back to your browser and that's it. Notes you quiz from are also kept in your browser so the next quiz on that topic can reuse them. A share link for comparing with a friend holds its data in the link itself, after the `#`, so it isn't uploaded either. There are no ads, analytics or cookies.

To stop misuse, the AI service allows each connection 20 AI requests a minute and turns away request bodies over 6 MB. The count lives in the server's memory for that minute only. The same explanation is in the app, on the Privacy page (`/#privacy`).

## How it works

The scheduler is a pure TypeScript module in `src/scheduler/` with unit tests. The capacity check is an earliest-deadline-first feasibility test (the classic single-machine test from scheduling theory), and the plan generator places the topic with the least slack first. The full design is in [docs/superpowers/specs/2026-12-13-crunchless-scheduler-design.md](docs/superpowers/specs/2026-12-13-crunchless-scheduler-design.md).

Around it:
- `src/state/` keeps the planner state in browser storage and replans after every change.
- `src/quiz/` turns quiz scores into confidence and keeps the mistake deck.
- `src/insight/` computes the readiness score, your pace and when night-before mode turns on.
- `src/reading/` keeps the reading settings and reads text aloud.
- `src/export/`, `src/notify/` and `src/share/` build the calendar file, the reminders and the share links.
- `worker/_worker.js` is the one server piece: a Cloudflare Pages Function that calls Workers AI for the topic breakdown, the quiz with its double check, and reading photos and PDFs. It stores nothing, and limits how often one connection can call it.

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # scheduler, state, quiz, worker and screen tests
npm run build   # type-check and production build
```

## Stack

React, TypeScript, Vite and Vitest, with 285 tests, including one that fails if any screen text is missing its Turkish line. Hosted on Cloudflare Pages, which redeploys on every push to main. The AI runs on Cloudflare Workers AI through the Pages AI binding, so no API key lives in this repo.

## Status

Started 13 December 2026, during the hackathon. Everything above is built, tested and live. The app also has an About and help page (`/#help`), a share preview image and a 404 page.
