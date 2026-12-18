# Changelog

All notable changes to **LeetCode Focus+** will be documented in this file.

## [1.0.0] - 2026-12-18

### Added
- Manifest V3 extension architecture with vanilla JavaScript, HTML, and CSS.
- Compact problem info bar with contest rating, contest name/number, Q1–Q4 position, difficulty, and rating-range classification.
- Local caching of the MIT-licensed `zerotrac/leetcode_problem_rating` dataset with bundled offline fallback (`data/problem-ratings.json`).
- Visual show/hide controls for 12 LeetCode page elements with **Restore All Elements**.
- Customizable **Focus Mode** with active indicator and strict protection for editor, Run, Submit, and test cases.
- **Spoiler Mode** with per-item click-to-reveal, **Reveal All**, and **Hide All Again**.
- Per-problem persistent **Timer** (Start, Pause, Resume, Reset, optional Auto-start).
- Per-problem **Quick Notes** with auto-save, copy, delete confirmation, empty state, and on-page drawer.
- **Revision Status** tracking and dedicated **Revision Queue** (*Revisit* & *Needed help*).
- Built-in and custom **Problem Labels** with filtering and custom label management.
- Local **Related-Problem Suggestions** (up to 5) using shared tags, rating, and difficulty.
- **Submission Summary** when available in the loaded page DOM.
- **Daily Goal & Local Streak** tracking.
- Configurable **Keyboard Shortcuts** with editor/input suppression.
- JSON **Export / Import** with schema validation, **Reset Settings**, and **Delete All Local Data**.
- SPA navigation detection (`history.pushState`, `replaceState`, `popstate`) with clean observer lifecycle.
