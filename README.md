# LeetCode Focus+

A lightweight, privacy-first Chrome and Edge extension (Manifest V3) for distraction-free LeetCode practice, spoiler-free problem solving, and realistic contest simulation.

---

## Screenshots

### Extension Popup — Problem Workspace, Contest Mode & Suggested Problems

| Problem Workspace (Focus Mode) | Contest Mode Active | Suggested / Related Problems |
| :---: | :---: | :---: |
| <img src="assets/screenshots/popup-problem.png" alt="LeetCode Focus+ Popup — Problem Workspace" width="270" /> | <img src="assets/screenshots/popup-contest.png" alt="LeetCode Focus+ Popup — Contest Mode" width="270" /> | <img src="assets/screenshots/popup-related.png" alt="LeetCode Focus+ Popup — Suggested Related Problems" width="270" /> |

### In-Page Modes on LeetCode

**Focus Mode** — Hides navbar clutter, extra tabs (Editorial, Solutions, Submissions), topic tags, and hints while keeping the problem statement, info bar, code editor, Run, and Submit untouched.

![Focus Mode on LeetCode](assets/screenshots/mode-focus.png)

**Spoiler Mode + Contest Mode** — Blurs difficulty, tags, acceptance rate, rating, contest metadata, and hints until clicked, while tracking tab/window shifts and showing the suggested contest time budget (`12:15 / 25m`).

![Spoiler and Contest Mode on LeetCode](assets/screenshots/mode-spoiler-contest.png)

---

## Features & Functions

### 1. Focus Mode
- Hides top navigation, Editorial/Solutions/Submissions tabs, discussions, hints, topic tags, and company pills.
- Keeps the problem statement, code editor, **Run**, and **Submit** controls intact.
- Displays a subtle floating **Focus Mode Active • Click to Exit** pill for one-click exit.

### 2. Spoiler Mode
- Blurs **Difficulty** (without leaking easy/medium/hard colors), **Problem Rating**, **Contest Info**, **Topic Tags**, **Acceptance Rate**, **Hints**, and **Similar Questions**.
- Click any blurred element to reveal it individually, or hide all revealed spoilers again from the popup.
- Granular per-item blur toggles available in **Settings → Spoiler Mode**.

### 3. Contest Mode *(Live, Virtual & Normal Practice)*
- **Auto-detection:** Automatically activates on `/contest/` and `/virtual-contest/` problem URLs (configurable in Settings).
- **Manual Practice:** Toggle Contest Mode on any regular `/problems/` page from the in-page bar or popup.
- **Shift & Away-Time Tracking:** Counts tab switches and window blurs along with total away duration per question. Shifts are only displayed when Contest Mode is active or on a contest URL, with **Reset shifts** available both inline and in **Settings → Contest Mode**.
- **Suggested Time Budgets:** Displays position-aware targets (`Q1: 10m`, `Q2: 20m`, `Q3: 25m`, `Q4: 35m`, or a custom default target) directly in the timer pill with near-budget and over-budget indicators.

### 4. Problem Info Bar & Ratings
- Injects a compact bar on problem pages showing **Zerotrac Rating**, personalized **Rating Range** badge (`Comfortable`, `Suitable`, `Challenging`, `Hard`), **Contest Name & Question Position**, **Shifts**, **Mode Toggles**, and **Live Timer**.
- Supports both dark and light LeetCode themes automatically.

### 5. Timer, Notes, Revision & Goals
- **Per-Problem Timer:** Start, pause, resume, and reset per question, with optional auto-start.
- **Quick Notes:** Local per-problem markdown/text notes accessible from the popup or via shortcut.
- **Revision & Custom Labels:** Track problem status (`Not attempted`, `Attempted`, `Solved`, `Review again`, `Mastered`) and organize problems with custom color/text labels.
- **Daily Goals & Streaks:** Set a daily solve target, track current/longest streaks, and view saved problems.
- **Backup & Restore:** Export and import all local settings, notes, timers, labels, and goals as JSON.

---

## Installation

1. Download the latest release ZIP or clone this repository (**Code → Download ZIP**) and extract it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).
5. Open or reload any LeetCode problem page (`leetcode.com` or `leetcode.cn`).

---

## Keyboard Shortcuts

All shortcuts can be customized in **Settings → Keyboard Shortcuts**:

| Shortcut | Action |
| :--- | :--- |
| `Alt + Shift + F` | Toggle Focus Mode |
| `Alt + Shift + S` | Toggle Spoiler Mode |
| `Alt + Shift + R` | Toggle Rating visibility |
| `Alt + Shift + N` | Open Quick Notes |
| `Alt + Shift + T` | Start / Pause Timer |
| `Alt + Shift + P` | Open Extension Popup |

---

## Privacy & Permissions

- **100% Local Data:** Notes, timers, labels, revision status, contest shift stats, and goals are stored locally in `chrome.storage.local` — no account, analytics, or external server is used.
- **Permissions:**
  - `storage` — Persist settings and per-problem data locally.
  - `activeTab` — Communicate with the active LeetCode tab when you open the popup.
  - `https://raw.githubusercontent.com/*` — Optional refresh of public Zerotrac problem ratings.

---

## Support

If LeetCode Focus+ helps your practice or contest prep, you can support development at [Buy Me a Coffee](https://buymeacoffee.com/toshuuu).
