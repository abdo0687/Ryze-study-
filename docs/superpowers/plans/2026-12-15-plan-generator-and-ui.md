# Plan generator, replan and first UI: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the tested capacity check into a working app: a day-by-day plan, one-tap replan, saved in the browser, with screens for exams, the week, the capacity banner and the plan.

**Architecture:** The scheduler stays pure TypeScript in `src/scheduler/` (no React, no storage, no AI). React screens in `src/ui/` read and write one `PlannerState` kept in `localStorage` through a single hook. AI topic breakdown (Wed) is a Cloudflare Pages Function in `functions/api/breakdown.ts`; the app works without it.

**Tech Stack:** React 19, TypeScript, Vite, Vitest. Hosting: Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-13-crunchless-scheduler-design.md`

## Global Constraints

- The project must be new (Ryze Hacks rules): no code or files from StudyFlow or any other earlier repo.
- No accounts, no database, no personal data leaves the browser. No API key in the repo.
- Never schedule above the day's cap, inside the sleep window, inside a commitment, or inside an exam plus its buffer.
- Same input gives the same plan (no `Math.random`, no `Date.now()` inside `src/scheduler/`; "now" comes in as `PlannerInput.from`).
- Use the frontend-design skill before writing any UI.

## Review Focus

1. Two exams on the same day: the second exam's capacity must not count the first exam's slot. Test in Task 1.
2. Planning starts late at night (e.g. 23:10 with sleep at 23:30): today has no slots, the plan starts tomorrow. Test in Task 1.
3. A commitment that runs past the sleep start (e.g. a shift until 00:30): no session overlaps it. Test in Task 1.
4. A topic with `baseMinutes` 0: it gets no units and no review, and causes no error. Test in Task 1.
5. Replan after every session of an exam is done: nothing more is scheduled for that exam except its remaining review. Test in Task 2.

---

### Task 1: Plan generator

**Files:**
- Create: `src/scheduler/plan.ts`
- Modify: `src/scheduler/supply.ts` (add `sessionSlots`), `src/scheduler/index.ts`
- Test: `src/scheduler/plan.test.ts`, extend `src/scheduler/supply.test.ts`

**Interfaces:**
- Consumes: `freeIntervals`, `dayCapacity`, `examDemand`, `learnMinutes`, `addDays`, `daysBetween` (built 13 Dec).
- Produces:
  - `sessionSlots(free: Interval[], settings: Settings, capMin: number): Interval[]` in `supply.ts`: the actual start and end of each packed session, in time order, stopping once `capMin` minutes are used (the last slot may be shortened to fit the cap if it stays at least `minSessionMin`).
  - `interface StudyUnit { examId: string; topicId: string; kind: SessionKind; minutes: number; earliestDate?: ISODate }`
  - `interface PlanResult { sessions: StudySession[]; unscheduled: StudyUnit[] }`
  - `generatePlan(input: PlannerInput, done?: StudySession[]): PlanResult` in `plan.ts`.

- [ ] **Step 1: Write the failing tests** for `sessionSlots` (110 free minutes from 09:00 gives `[[540,590],[600,650]]`; cap 60 gives `[[540,590]]`) and for `generatePlan`:
  - `never schedules above the daily cap`: sum of session minutes per date <= cap (and <= cap x 0.5 on the day after an exam).
  - `never overlaps sleep, commitments or exams`: every session lies inside `freeIntervals` of its date.
  - `schedules weak topics first`: within one exam, the first learn session is for the lowest-confidence topic (ties: higher weight).
  - `places review on exam day minus 3 and minus 1`: review sessions for an exam fall on those dates (or the nearest earlier free day when the exam is closer).
  - `uses least slack first`: a later, heavier exam gets sessions before a nearer exam is fully done when the later one would otherwise not fit.
  - `reports what does not fit`: an overloaded input returns non-empty `unscheduled` with the missing minutes.
  - `is deterministic`: two calls with the same input return equal results.
  - The five Review Focus cases above.
- [ ] **Step 2: Run** `npm test` and confirm the new tests fail because `plan.ts` and `sessionSlots` don't exist.
- [ ] **Step 3: Implement** `sessionSlots` and `generatePlan`. Algorithm (from the spec, step 5):

  ```
  units = for each topic: split learnMinutes(topic) (minus done minutes) into chunks of <= sessionMin
        + for each exam: reviewMin split into two units with earliestDate = exam date - 3 and - 1
  for each date from input.from.date to the last exam date:
    for each slot in sessionSlots(freeIntervals(date, ...), settings, day cap):
      eligible = units whose exam starts after the slot ends and whose earliestDate <= date
      pick the eligible unit with the least slack, where
        slack(exam) = capacity left before exam (from this slot on) - remaining minutes of that exam
      ties: earliest exam, then lowest confidence, then highest weight, then topic id
      place it (a unit longer than the slot is split; the rest stays in the pool)
  whatever is left goes to `unscheduled`
  ```

  Session ids: `${examId}:${topicId}:${kind}:${date}:${startMin}` so they stay stable across replans.
- [ ] **Step 4: Run** `npm test`. Expected: all tests pass, including the 26 from 13 Dec.
- [ ] **Step 5: Commit** `git commit -m "Add the plan generator"`.

### Task 2: Replan

**Files:**
- Modify: `src/scheduler/plan.ts`, `src/scheduler/index.ts`
- Test: `src/scheduler/plan.test.ts`

**Interfaces:**
- Consumes: `generatePlan` (Task 1).
- Produces: `replan(input: PlannerInput, current: StudySession[]): PlanResult`. Keeps sessions with status `done`, returns the minutes of `missed` sessions and of `planned` sessions before `input.from` to the pool, and regenerates from `input.from`.

- [ ] **Step 1: Write the failing tests**: `keeps done sessions unchanged`; `reschedules a missed session later`; `does not move sessions when nothing changed` (replan of a fresh plan at the same `from` returns the same planned sessions); Review Focus case 5.
- [ ] **Step 2: Run** `npm test`, expect FAIL (`replan` missing).
- [ ] **Step 3: Implement** `replan` on top of `generatePlan(input, done)`.
- [ ] **Step 4: Run** `npm test`, expect PASS.
- [ ] **Step 5: Commit** `git commit -m "Add one-tap replan"`.

### Task 3: Saved state

**Files:**
- Create: `src/state/usePlanner.ts`, `src/state/demo.ts`
- Test: `src/state/storage.test.ts`

**Interfaces:**
- Produces: `interface PlannerState { exams: Exam[]; commitments: Commitment[]; settings: Settings; sessions: StudySession[] }`, `loadState(raw: string | null): PlannerState` (falls back to an empty state on missing or broken JSON), `usePlanner()` returning the state plus `addExam`, `updateTopic`, `addCommitment`, `setSettings`, `markSession(id, 'done' | 'missed')` (which calls `replan`), `loadDemo()`. Storage key: `crunchless:v1`.
- `demo.ts`: a made-up exam week (two midterms four days apart, a few classes) for the demo video. No real course material.

- [ ] **Step 1: Write the failing tests**: `loadState(null)` returns `DEFAULT_SETTINGS` and empty lists; `loadState('not json')` does the same; a saved state round-trips.
- [ ] **Step 2: Run** `npm test`, expect FAIL.
- [ ] **Step 3: Implement** `loadState` and the hook (`useState` + `useEffect` writing to `localStorage`).
- [ ] **Step 4: Run** `npm test`, expect PASS.
- [ ] **Step 5: Commit** `git commit -m "Save planner state in the browser"`.

### Task 4: Screens

Load the frontend-design skill first and settle the visual direction (calm, low-stress, clear status colours that work in light and dark).

**Files:**
- Create: `src/ui/ExamsForm.tsx`, `src/ui/WeekForm.tsx`, `src/ui/CapacityBanner.tsx`, `src/ui/PlanView.tsx`
- Modify: `src/App.tsx`, `src/index.css`

**Interfaces:**
- Consumes: `usePlanner()` (Task 3), `capacityCheck` (13 Dec), `generatePlan`/`replan` (Tasks 1-2).

- [ ] **Step 1:** Exams form: course, date, time, duration, topics with base minutes, confidence 1-5, weight 1-3.
- [ ] **Step 2:** Week form: weekly classes, one-off commitments, daily cap, sleep window.
- [ ] **Step 3:** Capacity banner: one row per exam with green / tight / overloaded, the load as hours needed vs hours available, and each suggested cut with Accept (applies the trim or cut to the topic).
- [ ] **Step 4:** Plan view: days in order, each session with course, topic, kind and time, plus Done and Missed buttons; unscheduled minutes shown plainly.
- [ ] **Step 5: Verify** `npm test && npm run build && npm run lint` all pass, then click through the demo week with `npm run dev`.
- [ ] **Step 6: Commit** `git commit -m "Add the first screens"`.

### Task 5 (Wed): AI topic breakdown and first deploy

- [ ] `functions/api/breakdown.ts`: POST `{ text: string }` returns `{ topics: { name: string; baseMinutes: number; weight: 1|2|3 }[] }`. The key comes from a Pages environment secret, never the repo. The UI shows the result as editable rows and works when the call fails.
- [ ] First deploy to Cloudflare Pages from the public repo.
