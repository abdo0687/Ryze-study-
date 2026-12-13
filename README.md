# Crunchless

An exam-aware study planner, built for Ryze Hacks 2026 (Student Wellbeing and Productivity).

Most study planners just list tasks. Crunchless treats your exam week like a production plan:

1. **Capacity check.** It compares the study hours your exams need with the hours you really have, after classes, commitments, sleep and a daily study cap. Each exam shows green, tight or overloaded, and when it doesn't fit, Crunchless suggests which low-weight topics to trim or cut.
2. **Generated plan.** A day-by-day schedule with weak topics first, spaced review before each exam, breaks, and a lighter day after an exam.
3. **Replan in one tap.** Mark a session done or missed and the rest of the plan rebalances without breaking your daily cap.
4. **AI topic breakdown (optional).** Paste a syllabus and AI splits it into study units with time estimates you can edit. The planner works fully without it.

## Privacy

There are no accounts and no database. Your exams, week, plan, quiz results and mistake deck stay in your browser's storage.

The AI features send what you give them to Cloudflare Workers AI to be processed: a pasted syllabus, a photo or PDF of a syllabus or timetable, notes or slides you want a quiz from, or a course and topic name. Crunchless doesn't save any of it on a server; the answer comes back to your browser and that's it. Notes you quiz from are also kept in your browser so the next quiz on that topic can reuse them. A share link for comparing with a friend holds its data in the link itself, after the `#`, so it isn't uploaded either.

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

React, TypeScript, Vite and Vitest. Hosting on Cloudflare Pages, which redeploys on every push to main. The AI topic breakdown runs on Cloudflare Workers AI through `worker/_worker.js`, using the Pages AI binding, so no API key lives in this repo. If the AI call fails, the app tells you and you add topics by hand.

## Try it

Live at **https://crunchless.pages.dev**. Open it and press **Try a demo week**, or run `npm run dev` locally. The demo is a made-up week with two exams and a normal class timetable: the first exam is tight and the second does not quite fit, so you can see the capacity check, take a suggested cut and mark sessions done or missed.

## Status

Started 13 December 2026, during the hackathon. The scheduler, the screens, browser storage and the AI topic breakdown work, and the app is deployed. Still to come: polish, the demo video and the Devpost write-up.
