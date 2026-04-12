# Noiseless Mobile — Project Analysis

## Why you probably don't use it

**1. The backend dependency creates a dead start.** The app defaults to `localhost:3000` and every single action — including capturing a thought — requires a live API response. If the server isn't running or reachable, the app is completely broken. There's no offline queue, no local-first fallback. You'd have to actively maintain a server to use it daily.

**2. The "New Task" buttons are dead.** In `DashboardScreen.tsx:208` and `:302`, `onPress={() => {}}` — you can't create todos directly from the dashboard. It's a core flow that was never wired up.

**3. High friction for what should be zero-friction capture.** Quick-capture apps live or die on how fast you can dump a thought. The current path: unlock phone → open app → tap input → type → tap CAPTURAR → wait for API round-trip. Every action re-fetches everything from the server (`syncRemoteData` is called after every mutation), adding perceptible latency.

**4. Triage creates a maintenance tax.** The inbox overflow warning kicks in at 20 unorganized notes. If you use Capture heavily, you quickly owe yourself a triage session. There's no way to bulk-organize or defer — every item needs individual attention.

**5. No editing, no due dates UI.** The `dueDate` field exists in the model (`TodoItem`) and API (`patchTodo`) but there's no way to set or view it. You also can't edit a note or todo after it's created.

---

## What to fix first (high value / low effort)

**Wire up the "New Task" buttons.** They exist in the UI, the API supports `createTodo` directly. This is a missing obvious path.

**Optimistic updates.** Right now ADD_NOTE/ORGANIZE_NOTE/TOGGLE_TODO in the reducer all return `state` unchanged — the UI only updates after a server round-trip. Adding local state changes first (then confirming with the server) would make it feel instant.

**Display the error message.** `state.errorMessage` is set by `SYNC_ERROR` but never rendered in the Dashboard or Capture screens.

**Persistent notification on iOS.** Currently `setupPersistentCaptureNotification` is Android-only. iOS doesn't have an equivalent but a home screen shortcut or lock screen widget would help.

---

## Features that would actually make it useful

[X] - **Home screen widget for capture.** For a thought-capture app, this is the most impactful missing feature. A 1-tap widget that opens directly to the Capture screen (or better, shows an inline text field) beats any in-app shortcut.

[X] - **Offline queue.** Capture thoughts even when offline, sync when connectivity returns. This alone would make it viable as a daily driver.

[X] - **Bulk triage.** "Mark all as notes in Personal" or swipe-to-categorize with a quick context picker. The current per-item triage gets expensive with 20+ items.

**Voice capture.** Speak a thought rather than type it. The Capture screen is already minimal — adding a mic button would make it genuinely faster than any other method.

**Completed todo history.** Right now completed todos vanish. A simple "done this week" view would give you a sense of progress.

**Search.** No way to find anything once it's organized.

**Weekly review screen.** Given the focus/interests model, a guided "what did I focus on, what's lingering, what to focus on next week" session would close the loop of the entire system.

---

## AI / ML integrations

**1. Auto-triage on capture.**
Run a small classifier (on-device or via the backend) the moment a thought is captured. Predict destination (note vs todo), context (work/personal/study/project), and a likely interest. Pre-fill the triage fields so the user just confirms instead of picking. Most captures are repetitive enough for a personal model to get this right quickly.

**2. Smart weekly review generation.**
At the end of the week, send the user's notes and completed todos to an LLM and get back: what themes emerged, what's still unresolved, what to carry into next week. This closes the loop the app currently leaves open — capture and triage happen, but reflection doesn't.

**3. Semantic search.**
Embed every note at triage time. When the user searches, do nearest-neighbor lookup instead of keyword match. Finds "that thing I captured about the presentation" even if the word "presentation" isn't in the note. Can run fully on-device with small embedding models (MobileNet-style).

**4. Duplicate / near-duplicate detection.**
Flag when a new capture is semantically close to something already in the inbox or notes. "You've captured something similar 3 times — want to consolidate?" Reduces inbox noise without requiring the user to search first.

**5. Voice-to-thought (beyond STT).**
Speech-to-text gives you a raw transcript. An LLM post-processing step cleans it up, removes filler words, and produces a clean note — without the user needing to edit the rambling. Pair with the mic button on the Capture screen.

**6. Context-aware capture prompt.**
Based on time of day, current focus, and recent activity, suggest a capture prompt: "You've been focused on [interest] — anything to capture?" Small nudge, no friction, surfaces the app at the right moment.

**7. Interest/tag suggestion at triage.**
When organizing a note, suggest which interest it belongs to based on the note text. The current picker is a blank dropdown — a ranked suggestion saves 2–3 taps per item.

---

## Notes on the architecture

The core concept is solid — capture → triage → dashboard filtered by your current time context (work hours vs. personal). The architecture is also clean. The main gap is that it's designed like a product that needs a hosted backend but built like a local prototype.

The reducer does nothing for most actions (`ADD_NOTE`, `ORGANIZE_NOTE`, `TOGGLE_TODO` all return `state` unchanged) — all state changes are driven by re-fetching from the API after every operation. Simple, but every action has a visible round-trip delay and fetches more data than necessary.
