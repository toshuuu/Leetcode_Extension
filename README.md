# LeetCode Focus+

**LeetCode Focus+** is a Manifest V3 Chrome extension built with vanilla JavaScript, HTML, and CSS that enhances the LeetCode problem-solving workflow without modifying or breaking the code editor, Run button, Submit button, or test cases.

---

## Features

1. **Core Problem Information Bar**
   - Displays numerical Elo contest rating, original contest name, contest number, problem position (`Q1`–`Q4`), and LeetCode difficulty (`Easy`, `Medium`, `Hard`).
   - Gracefully shows `Rating unavailable` for non-contest or unrated problems.
   - Caches the rating dataset locally in `chrome.storage.local` with a 24-hour TTL and includes a bundled offline fallback dataset.
2. **Element Visibility Controls**
   - Individual visual show/hide toggles for 12 page elements: Difficulty, Numerical rating, Contest info, Topic tags, Acceptance rate, Hints, Editorial/Solutions, Discussion, Similar questions, Problem description, Examples, and Constraints.
   - Includes a one-click **Restore All Elements** button.
3. **Focus Mode**
   - One-click Focus Mode that hides distracting elements while keeping the problem title, description, code editor, language selector, test cases, console, Run button, and Submit button functional.
   - Customizable checklist of what Focus Mode hides + a persistent on-page active indicator.
4. **Spoiler Mode**
   - Blurs Difficulty, Numerical rating, Topic tags, Acceptance rate, Hints, Editorial, and Similar problems.
   - Click any blurred element on the page (or use the popup) to reveal individually, plus **Reveal All** and **Hide All Again** actions.
5. **Problem-Solving Timer**
   - Per-problem Start, Pause, Resume, and Reset controls.
   - Persists timestamps in `chrome.storage.local` so elapsed time continues accurately when the popup closes or browser restarts.
   - Optional **Auto-start** setting (disabled by default).
6. **Quick Notes**
   - Auto-saved per-problem notes associated with the problem slug, showing last-edited timestamp, **Copy Notes**, **Delete** with confirmation, and a clear empty state.
   - Also accessible via keyboard shortcut as an on-page drawer.
7. **Revision Status**
   - Mark any problem as *Not attempted*, *Solved confidently*, *Needed help*, *Revisit*, or *Could not solve*.
   - Dedicated **Revision Queue** in the popup listing problems marked *Revisit* or *Needed help* with direct links.
8. **Custom Problem Labels**
   - Built-in labels (*Important*, *Interview*, *Tricky*, *Favorite*) plus custom label creation and deletion.
   - Filter saved problems by label from the popup.
9. **Related-Problem Suggestions**
   - Suggests up to 5 related problems locally using shared topic tags, similar numerical rating, and similar difficulty (no AI or backend).
10. **Rating-Range Indicator**
    - Classifies problems as *Comfortable*, *Suitable*, *Challenging*, or *Far above current level* based on your configurable target rating and thresholds.
11. **Submission Summary**
    - Displays latest submission result, accepted status, attempts count, and last attempted date when visible in the loaded LeetCode DOM; hides gracefully otherwise.
12. **Daily Goal & Local Streak**
    - Configurable daily target (1, 2, 3, or custom), today's progress bar, current streak, longest streak, and last active date.
    - Counts each problem once per day. *Note: Statistics are stored locally and may not match the official LeetCode streak.*
13. **Configurable Keyboard Shortcuts**
    - Customizable shortcuts for Focus Mode, Spoiler Mode, Rating visibility, Quick Notes, Timer, and Popup; automatically ignored while typing in the Monaco code editor or input fields.
14. **Settings, Backup & Reset**
    - Export all data as JSON, import JSON with schema validation, **Reset Settings**, and **Delete All Local Data** with confirmation.

---

## Folder Structure

```text
leetcode-focus-plus/
├── manifest.json
├── background/
│   └── background.js
├── content/
│   ├── content.js
│   ├── content.css
│   ├── navigation.js
│   ├── element-controller.js
│   └── problem-info.js
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── modules/
│   ├── storage.js
│   ├── rating-service.js
│   ├── timer.js
│   ├── notes.js
│   ├── revision.js
│   ├── labels.js
│   ├── recommendations.js
│   ├── goals.js
│   ├── shortcuts.js
│   └── submission-summary.js
├── data/
│   └── problem-ratings.json
├── assets/
│   └── icons/
│       ├── icon16.png
│       ├── icon48.png
│       └── icon128.png
├── README.md
└── CHANGELOG.md
```

---

## Installation (Chrome "Load unpacked")

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select the root directory containing `manifest.json`.
5. Pin **LeetCode Focus+** to the toolbar and open any problem on `https://leetcode.com/problems/...`.

---

## Rating Dataset Source & License

- **Primary remote source:** [`zerotrac/leetcode_problem_rating`](https://github.com/zerotrac/leetcode_problem_rating) (`data.json`), published under the **MIT License**.
- **Bundled fallback:** `data/problem-ratings.json` provides an offline subset of contest and classic problems with topic tags so core features work immediately even without network access.
- **No Premium Data:** The extension never accesses, scrapes, or exposes LeetCode Premium content.

---

## Permissions Explanation

| Permission | Purpose |
| --- | --- |
| `storage` | Store settings, notes, timers, labels, revision status, goals, and cached rating data locally in `chrome.storage.local`. |
| `activeTab` | Detect the active LeetCode problem tab when opening the extension popup. |
| `scripting` | Declared for minimal MV3 scripting support on active LeetCode tabs. |
| Host: `https://leetcode.com/*`, `https://leetcode.cn/*` | Inject content scripts on LeetCode problem pages. |
| Host: `https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/*` | Fetch the public MIT-licensed contest rating dataset (`data.json`). |

No browser history, cookies, authentication tokens, tracking, or analytics are accessed or transmitted.

---

## How Local Storage Is Used

All state is stored exclusively in `chrome.storage.local`:
- `lcfp_settings`: Visibility preferences, Focus/Spoiler configurations, rating-range thresholds, timer auto-start, and keyboard shortcuts.
- `lcfp_notes`: Per-problem notes keyed by problem slug.
- `lcfp_revision`: Revision status per problem slug.
- `lcfp_labels` & `lcfp_custom_labels`: Problem-to-label mappings and custom label definitions.
- `lcfp_timers`: Elapsed time and active start timestamps per problem slug.
- `lcfp_goals`: Daily target, completed slugs per local date, and streak counters.
- `lcfp_rating_cache`: Cached contest rating dataset and timestamp.
- `lcfp_problem_meta`: Lightweight metadata cache (title, difficulty, tags) for saved/recommended problems.

---

## Default Keyboard Shortcuts

| Action | Default Shortcut |
| --- | --- |
| Toggle Focus Mode | `Alt+Shift+F` |
| Toggle Spoiler Mode | `Alt+Shift+S` |
| Show / Hide Rating | `Alt+Shift+R` |
| Open Quick Notes Drawer | `Alt+Shift+N` |
| Start / Pause Timer | `Alt+Shift+T` |
| Open Extension Popup | `Alt+Shift+P` |

*Shortcuts are automatically suppressed when focus is inside the Monaco code editor, `<input>`, `<textarea>`, or `contentEditable` elements.*

---

## Testing Checklist

- [ ] Contest problem with rating data displays rating, contest name/number, Q1–Q4, and difficulty.
- [ ] Non-contest problem (e.g., `two-sum`) displays `Rating unavailable` and `Non-contest problem`.
- [ ] SPA navigation between problems updates the info bar, timer, and notes without page refresh or duplicate bars.
- [ ] Light and Dark themes render cleanly in both the on-page bar and popup.
- [ ] Focus Mode hides configured distractions while Run, Submit, test cases, and editor remain fully functional.
- [ ] Spoiler Mode blurs configured items; individual click-to-reveal, Reveal All, and Hide All Again work.
- [ ] Timer continues accurately after closing/reopening the popup and restarting the browser.
- [ ] Notes auto-save, copy, and delete with confirmation.
- [ ] Revision queue and Label filters work across saved problems.
- [ ] Valid JSON import succeeds; malformed or wrong-schema JSON is rejected with an error message.

---

## Known Limitations

- **LeetCode DOM changes:** LeetCode updates its React/Tailwind DOM structure periodically. While `element-controller.js` uses multi-strategy selectors and safe fallbacks, future LeetCode UI redesigns may require selector updates.
- **Submission Summary:** Only reads submission information already rendered in the current page DOM; if you have not opened the Submissions tab or submitted in the current session, it hides gracefully.
- **Open Popup Shortcut:** `chrome.action.openPopup()` requires Chrome 127+ and an active user gesture; older Chrome versions may ignore the `Alt+Shift+P` shortcut.

---

## Troubleshooting

- **Info bar does not appear:** Ensure you are on a URL matching `https://leetcode.com/problems/<slug>/...` and reload the tab once after installing the extension.
- **Ratings show "Rating unavailable" for a contest problem:** Open the **Settings** tab in the popup and click **Refresh** under *Rating Dataset Cache* to pull the latest `zerotrac/leetcode_problem_rating` dataset.
- **Elements remain hidden:** Open **Display** tab and click **Restore All Elements**, or disable **Focus Mode**.
