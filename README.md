# LeetCode Focus+

A lightweight Chrome/Edge extension for distraction-free LeetCode practice and contests.

## Features

- **Focus Mode**: Hides navbar distractions, discussions, editorials, hints, tags, and company pills while keeping the code editor, Run, and Submit untouched.
- **Spoiler Mode**: Blurs difficulty (without leaking color), rating, tags, acceptance rate, hints, and similar questions until you click to reveal them.
- **Contest Mode** *(Live, Virtual & Normal Practice)*: Automatically activates on `/contest/` and `/virtual-contest/` problem pages (or toggle manually on any problem). Counts tab/window shifts and away time per question, and shows a suggested time target (`Q1: 10m`, `Q2: 20m`, `Q3: 25m`, `Q4: 35m`, or custom).
- **Timer, Notes & Goals**: Per-problem timer, quick local notes, revision status, custom labels, daily streak goals, and JSON backup export/import.

## Install

1. Download this repository as a ZIP (**Code → Download ZIP**) and extract it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder (the one containing `manifest.json`).
5. Open or reload any LeetCode problem page.

## Shortcuts

- `Alt + Shift + F` — Toggle Focus Mode
- `Alt + Shift + S` — Toggle Spoiler Mode
- `Alt + Shift + R` — Toggle Rating visibility
- `Alt + Shift + N` — Open Quick Notes
- `Alt + Shift + T` — Start / Pause Timer
- `Alt + Shift + P` — Open Extension Popup
