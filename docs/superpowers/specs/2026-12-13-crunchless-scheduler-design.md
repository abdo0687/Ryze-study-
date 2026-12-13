# Crunchless scheduler design

Date: 2026-12-13. Status: approved direction (Ryze Hacks build plan), details are the builder's calls and marked as such.

## Intent

Students in exam weeks don't know whether their study load even fits the hours they have. Most planners just list tasks. Crunchless treats the exam week like a production plan: first it checks capacity honestly (and says what to cut when it doesn't fit), then it builds a day-by-day plan, then it replans when a day goes wrong.

The scheduler is the heart of the Technical score, so it is one pure TypeScript module (`src/scheduler/`) with no React, no storage and no AI inside it. Same input, same output. The app must work fully without AI; AI only helps fill in topics and estimates.

### Goals

- Capacity check per exam: green, tight or overloaded, with suggested cuts.
- Generated day-by-day plan: weak topics first, spaced review before each exam, breaks, lighter day after an exam, never above the daily cap, never inside the sleep window or a commitment.
- One-tap replan on missed or done sessions.

### Non-goals

- Accounts, sync, a database. All data stays in browser storage.
- Calendar import. Commitments are typed in.
- Optimal plans. The plan has to be sensible and explainable, not mathematically best.

### Anti-goals

- A plan that silently breaks the daily cap or eats into sleep to "make it fit". If it doesn't fit, the student is told and offered cuts.
- Any dependence on AI or network for the plan itself.

## Constraints

- Hackathon rules: the project must be new (started 10 to 17 Dec 2026), no secrets or personal data in the public repo.
- Build time: about 15 hours in total across 13, 15, 16 and 17 Dec.

## Approaches considered

1. **Greedy day-by-day fill with earliest-deadline-first (chosen).** Walk the days in order, cut each day's free time into session slots, and fill each slot from a ranked pool of study units. Simple, deterministic, easy to test and to explain in the demo video ("it plans like a factory schedules jobs by due date").
2. **Integer programming / constraint solver.** Optimal, but needs a solver library, is slow to build and hard to explain in a 3-minute video. Ruled out for time.
3. **Spread-evenly heuristic** (split each exam's hours evenly over the days before it). Easy, but can't honour weak-topics-first or spot overload correctly when exams overlap. Ruled out.

## Model

See `src/scheduler/types.ts`. Times are floating local time: dates are `YYYY-MM-DD`, times are minutes after midnight. No `Date` objects with time zones inside the scheduler.

## Algorithm

### 1. Demand (minutes each exam needs)

For each topic: `learnMinutes = baseMinutes x confidenceFactor`, with factors 1: 1.5, 2: 1.25, 3: 1.0, 4: 0.75, 5: 0.5 (builder's call). Rounded to 5 minutes.

Review per exam: 20% of the exam's learn minutes (builder's call), split into two spaced review blocks on exam day minus 3 and exam day minus 1 (fewer if the exam is closer than that).

### 2. Supply (study minutes per day)

For each day from the start moment up to the last exam:

1. Awake time = the day minus the sleep window (which may cross midnight).
2. Minus commitments on that day (weekly by weekday, one-off by date).
3. Minus every exam on that day, plus the pre-exam buffer before it.
4. On the start day, minus everything before the start minute.
5. Each remaining free gap is packed into sessions of `sessionMin` with `breakMin` after each; a leftover of at least `minSessionMin` becomes a short session.
6. The day's study capacity is the packed minutes, capped at `dailyCapMin` (times `afterExamFactor` on the day after an exam).

### 3. Capacity check (earliest-deadline-first feasibility)

Sort exams by start. For the k-th exam, compare the demand of exams 1..k with the capacity available before exam k starts (exam days count only the time before the exam). This is the classic single-machine EDF feasibility test: if the cumulative check passes for every k, an EDF plan exists.

- load = cumulative demand / cumulative capacity
- green: load <= 0.85; tight: 0.85 < load <= 1.0; overloaded: load > 1.0 (thresholds are the builder's call)
- shortfall = cumulative demand - cumulative capacity

### 4. Suggested cuts

When an exam is overloaded, rank the topics of exams 1..k by priority = weight x (6 - confidence), lowest first (minor topics you already know well). Take topics in that order: trim one by just the remaining shortfall (rounded up to 5 minutes) when that covers it, otherwise suggest cutting it fully, until the shortfall is covered. Savings count learn minutes only; the review share shrinks too, so accepting the cuts leaves a little spare room. The student accepts or ignores each suggestion; nothing is cut silently.

### Build status (13 Dec)

Steps 1 to 6 are built and tested (`demand.ts`, `supply.ts`, `capacity.ts`, `plan.ts`). The screens (`src/ui/`) and browser storage (`src/state/`) use them as is.

### 5. Plan generation

- The day's free time is cut into real session slots (`sessionSlots`), in time order, until the day's cap is used. The capacity check sums the same slots, so check and plan never disagree.
- Each slot goes to the exam with the least slack: minutes left on the days before its exam day, minus the work it still needs. Measuring to the eve of the exam means learning aims to be done the day before, and the exam-day morning stays for review and catch-up. A later, heavier exam starts early instead of being crammed after the first one. Ties: earlier exam, then exam id.
- An exam that cannot fit whatever happens must not look more urgent than a nearer exam that still can. So an exam's work counts only up to what is left of its capacity after the nearer exams' work; its deficit ends up unscheduled instead of starving the nearer exam.
- Within an exam: the weakest topic first (lowest confidence, then highest weight, then id). Review only once every topic is learned, and each review block only from its spaced day (exam day minus 3, minus 1; never before the start day).
- A slot stays with one exam and only switches if that exam runs out of work. Back-to-back pieces of the same work merge into one session.
- Never above the day's cap (half on the day after an exam), never outside free time. What can't fit is returned as `unscheduled`, never squeezed in.

### 6. Replan

Replan = keep done and missed sessions as history, return missed minutes to the pool, and rerun plan generation from now. The time of marked sessions stays blocked (a missed slot is not reused), and minutes done today count against today's cap. Deterministic, so the plan only moves where it has to.

## Left to the builder

Exact UI, copy, and the AI prompt for the syllabus breakdown. Factor values and thresholds above can be tuned after the demo data is in.
