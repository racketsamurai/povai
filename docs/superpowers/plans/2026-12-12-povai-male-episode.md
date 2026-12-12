# povai male episode implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Connect the four approved local clips to the complete male episode, retaining the existing slim translucent HUD.

**Architecture:** Static HTML/CSS and vanilla JavaScript. A pure story module owns dialogue and permitted transitions; app.js owns DOM, cancellable timing and video playback. Existing styles remain the visual baseline.

**Tech stack:** Browser video, JavaScript, Node test runner, Playwright.

**Spec:** `../../../../../povai-storyboard-final.json` (male section); conversation-approved male-only scope.

## Global constraints
- No new generation or external AI calls; use the four locally finished clips.
- M01 → M02 → M03 → M04 exit → M05 three days later → M06 return → M07 blocked replies → M08 manually typed apology → end.
- Choices fill the editable composer and require Send. M08 requires manual input.
- Invented evidence is visibly tagged as unverified. No real assignment submission.
- Existing cyan borders, transparent panels and slim chat are retained.

## Review focus
- Repeated sends cannot skip a scene.
- Blocked replies remain local and never advance the angry human.
- Korean composition does not submit on IME Enter.
- Media failure provides retry instead of a frozen scene; restart cancels pending work.
- Long text and a small viewport leave choices and composer operable.

## Tasks
- [x] 1. Add failing story tests outside the app repo: complete progression, rejection loop, exact apology normalization, terminal state and automatic-only transitions. Run to confirm failure; implement story.js; rerun.
- [x] 2. Copy approved media, adapt index.html, implement app.js media transitions and choices, and add scoped CSS preserving the existing HUD. Verify scripts parse and all local assets resolve.
- [x] 3. Serve locally; exercise the entire actual-video flow and restart with Playwright, plus mobile layout, console, missing media and IME guards. Inspect screenshots and fix observed issues.

## Execution notes
- Fresh isolated clone on codex/povai-male-episode; no edits to unrelated projects.
- Browser plugin not available; regular Playwright will validate the UI.
- Current request explicitly authorizes implementing the previously approved design; proceed inline without another approval gate.
- Task 1: observed missing-story failure, then 5/5 story tests green.
- Task 2: all four final clips and three stills copied locally; script syntax check passed.
- Task 3: Chromium/Chrome end-to-end flow passed with desktop 1440×900 and mobile 390×844; no app console errors; missing-video retry passed.
- Final review: reviewer found playback startup could stall before the active-video watchdog started. Reproduced with a never-resolving play promise (retry controls missing after 11 seconds), then added an 8-second playback-start deadline and session cancellation cleanup. Regression RED→GREEN; all 5 story tests and complete browser suite passed again. JavaScript syntax and git whitespace checks passed.
- Preview opened in the in-app browser at http://127.0.0.1:4173/. GitHub Pages publishing is outside this implementation request; local branch retained for review.
