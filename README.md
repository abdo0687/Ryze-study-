# Crunchless

An exam-aware study planner, built for Ryze Hacks 2026 (Student Wellbeing and Productivity).

Most study planners just list tasks. Crunchless treats your exam week like a production plan:

1. **Capacity check.** It compares the study hours your exams need with the hours you really have, after classes, commitments, sleep and a daily study cap. Each exam shows green, tight or overloaded, and when it doesn't fit, Crunchless suggests which low-weight topics to trim or cut.
2. **Generated plan.** A day-by-day schedule with weak topics first, spaced review before each exam, breaks, and a lighter day after an exam.
3. **Replan in one tap.** Mark a session done or missed and the rest of the plan rebalances without breaking your daily cap.
4. **AI topic breakdown (optional).** Paste a syllabus and AI splits it into study units with time estimates you can edit. The planner works fully without it.

## Privacy

There are no accounts and no database. Everything you enter stays in your browser's storage.

## How it works

The scheduler is a pure TypeScript module in `src/scheduler/` with unit tests. It uses an earliest-deadline-first capacity check (the classic single-machine feasibility test from scheduling theory) and a least-slack-first plan generator. The full design is in [docs/superpowers/specs/2026-12-13-crunchless-scheduler-design.md](docs/superpowers/specs/2026-12-13-crunchless-scheduler-design.md).

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # scheduler, state and screen tests
npm run build   # type-check and production build
```

## Stack

React, TypeScript, Vite and Vitest. Hosting on Cloudflare Pages. AI calls go through a server function, so no API key lives in this repo.

## Try it

Run `npm run dev`, open the app and press **Try a demo week**. The demo is a made-up week with two exams and a normal class timetable: the first exam is tight and the second does not quite fit, so you can see the capacity check, take a suggested cut and mark sessions done or missed.

## Status

Started 13 December 2026, during the hackathon. The scheduler, the screens and browser storage work. Still to come: the AI topic breakdown and the public deploy.
