# Student Study Planner

A small, private study planner that runs entirely in your browser. Add homework
and assignments, give them a subject, a deadline and a priority, then track what
is finished, what is due today and what is overdue.

There is no sign-up, no server and no tracking. Every assignment is saved in your
browser's Local Storage, which means the data stays on your own computer and is
never uploaded anywhere.

**Live demo:** add your GitHub Pages link here after you deploy (see
[Deploying to GitHub Pages](#deploying-to-github-pages)).

---

## Features

- Add assignments with a title, subject, deadline, priority and optional notes.
- Live character counters for the title (`0 / 100`) and notes (`0 / 500`).
- Edit any assignment; the form highlights edit mode and marks the selected card.
- Delete a single assignment or clear all completed assignments using an
  accessible, theme-aware confirmation dialog.
- Mark assignments as complete or incomplete.
- Search assignments by title or notes.
- Filter by subject, priority and status (`All`, `Active`, `Due today`,
  `Overdue`, `Completed`), plus a **Reset filters** button in the toolbar.
- Sort by deadline, priority, title or date added (completed tasks always stay
  at the bottom of the list).
- Overdue assignments are highlighted in red; assignments due today in amber.
- Dashboard cards show total, completed, upcoming (`Due today or later`) and
  overdue counts, along with an accessible progress bar.
- Assignments are saved automatically, survive a page refresh and stay synced
  across open tabs in the same browser.
- Deadline statuses automatically refresh if a tab stays open past midnight.
- Light and dark mode, saved between visits and applied before first paint so
  dark mode does not flash white on reload.
- Responsive layout for phones, tablets and computers, plus a clean print view.
- Keyboard accessible with visible focus outlines, labelled form fields,
  preserved focus after card actions and screen-reader announcements.
- Handles blocked, full or corrupted Local Storage without crashing.

---

## Technologies used

- HTML5 (including native `<dialog>` for accessible confirmations)
- CSS3 (custom properties for theming, CSS Grid, Flexbox, print stylesheet)
- Vanilla JavaScript (modern ES6+, no libraries)
- Browser Local Storage

No frameworks, no build step, no package manager and no external dependencies.

---

## Installation

1. Download or clone this repository.
2. Open the `student-study-planner` folder.
3. Double-click `index.html`.

That is all. The planner works directly from your file system.

If you prefer a local web server (optional), run one of these from the project
folder and open the address it prints:

```bash
# Python 3
python -m http.server 8000

# Node.js (if installed)
npx serve .
```

---

## Usage

1. Fill in the **Add an assignment** form. Title, subject, deadline and priority
   are required; notes are optional.
2. Select **Add assignment**. The card appears in the list and the dashboard
   updates immediately.
3. Use the buttons on a card to **Mark complete**, **Edit** or **Delete**.
4. Use the toolbar to search by title or notes, filter by subject/priority/status
   or change the sort order. Select **Reset filters** to return to the default
   view. Filtering and sorting never change your saved data.
5. Select **Clear completed** to remove every finished assignment at once.
6. Use the **Switch to dark mode** / **Switch to light mode** button in the
   header to change themes.

### How deadlines are counted

- **Overdue** means the assignment is not completed and its deadline is before
  today.
- **Due today** means the deadline is today.
- **Upcoming** means the assignment is not completed and is due today or later
  on the dashboard summary (with individual cards showing `Due today`,
  `Due tomorrow`, `Due in X days`, or `Upcoming`).
- Completed assignments are never counted as overdue.

Dates are compared using your computer's local calendar date and accept years
between `1900` and `2100`.

### Where the data is stored

Assignments are saved in Local Storage under the key
`studyPlanner.assignments.v1`. The theme choice is saved under
`studyPlanner.theme`.

Local Storage is specific to one browser on one device. Clearing your browser
data, using a different browser, or opening the planner on another computer will
show an empty planner. There is no cloud sync and no account.

---

## Project structure

```text
student-study-planner/
├── index.html    Page structure and accessible markup
├── style.css     Theme variables, layout, badges and responsive rules
├── script.js     Application logic, rendering and Local Storage
├── README.md     This file
├── LICENSE       MIT licence
└── .gitignore    Files Git should not track
```

### How the code is organised

`script.js` is divided into numbered sections:

1. Constants and shared data (subjects, priorities, storage keys)
2. Application state
3. HTML element references
4. Saving and loading from Local Storage
5. Date and text helpers
6. Validation
7. Rendering
8. Confirmation dialog and actions (complete, edit, delete, clear)
9. Form, filter, theme and multi-tab events
10. Startup

All user text is inserted with `textContent` or `input.value`, never with
`innerHTML`, so typed text cannot be interpreted as HTML.

---

## Deploying to GitHub Pages

GitHub Pages is a free service that hosts static websites straight from a
GitHub repository. It works well for this project because there is no server
code to run.

1. Create a GitHub account at <https://github.com>.
2. Create a new public repository named `student-study-planner` (do not
   initialise it with another README if you are pushing your local files).
3. Upload the six project files using GitHub's web uploader, or push from your
   terminal inside the `student-study-planner` folder:

   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: Student Study Planner"
   git remote add origin https://github.com/YOUR-USERNAME/student-study-planner.git
   git push -u origin main
   ```

4. In the repository on GitHub, open **Settings**, then **Pages**.
5. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
6. Choose the `main` branch and the `/ (root)` folder, then select **Save**.
7. Wait a minute or two. GitHub shows the published address, which looks like:

   ```text
   https://YOUR-USERNAME.github.io/student-study-planner/
   ```

8. Open that address in a browser. The planner should load exactly as it does
   locally.

Because the project uses relative file paths (`style.css`, `script.js`), no
configuration changes are needed for GitHub Pages.

---

## Manual testing checklist

Use this after any change. Reload the page between sections to confirm data
persists.

### Adding and validating assignments

- [ ] Add an assignment with all fields filled in; it appears in the list.
- [ ] Add an assignment with no notes; the card shows without a notes paragraph.
- [ ] Type in Title and Notes; the live character counters update (`0 / 100`, `0 / 500`).
- [ ] Submit with an empty or whitespace-only title; an error appears, the border
      stays red while focused and focus moves to the title field.
- [ ] Submit without a subject or deadline; validation errors appear and clear
      immediately when a valid value is selected.
- [ ] Enter an out-of-range year (e.g. `1899-01-01` or `2101-01-01`); validation
      rejects it with a helpful date message.
- [ ] Enter `<script>alert('xss')</script>` in Title and Notes; it displays as
      plain text and never executes.
- [ ] Reload the page; the assignment is still there.

### Editing

- [ ] Select **Edit**; the form fills with the assignment, shows **Editing mode**
      and highlights the active card in the list.
- [ ] Change the title, deadline, or notes and save; the card updates and edit
      mode clears.
- [ ] Select **Cancel edit**; the form resets, the card highlight clears and the
      assignment is unchanged.
- [ ] Open an assignment in edit mode and delete that same assignment; edit mode
      resets automatically.

### Completing

- [ ] Select **Mark complete**; the card dims, the title is struck through, the
      badge reads "Completed" and keyboard focus remains on the button (when the
      card stays visible under the active status filter).
- [ ] Select **Mark incomplete**; it returns to normal.
- [ ] Dashboard completed count and progress bar update immediately.

### Deleting and confirmation dialog

- [ ] Select **Delete**; the confirmation dialog opens with focus on **Cancel**.
- [ ] Select **Cancel** or press `Escape` (or click outside the dialog); the
      card remains and focus returns to the **Delete** button.
- [ ] Select **Delete** and confirm; the card disappears and focus moves to the
      next card (or empty state).
- [ ] Select **Clear completed** and confirm; completed assignments are removed
      and active ones remain.

### Search, filters and sorting

- [ ] Type text matching a title or notes in the search box; only matching cards
      remain.
- [ ] Filter by subject, priority and each status (`All`, `Active`, `Due today`,
      `Overdue`, `Completed`).
- [ ] Combine search and filters; results respect all of them and the count reads
      `Showing X of Y assignments`.
- [ ] Test every sort option (`Deadline (soonest)`, `Deadline (latest)`,
      `Priority (high first)`, `Priority (low first)`, `Title (A-Z)`,
      `Recently added`); completed items always stay last.
- [ ] Select **Reset filters** in the toolbar; all filters and sort order reset
      to defaults.
- [ ] With no matches, the empty state appears and **Reset filters** brings all
      assignments back.

### Deadlines

- [ ] Add an assignment dated yesterday; it is marked `Overdue by 1 day` with a
      red accent.
- [ ] Add one dated today; it is marked `Due today` with an amber accent.
- [ ] Add one dated tomorrow and one dated next week; they show `Due tomorrow`
      and `Due in X days` (or `Upcoming` beyond 7 days).
- [ ] Mark an overdue assignment complete; it stops counting as overdue in the
      dashboard.

### Persistence, multi-tab sync and corrupted data

- [ ] Reload after adding, editing and completing; everything is preserved.
- [ ] Open the planner in two browser tabs; adding or toggling a task in Tab 1
      updates Tab 2 automatically.
- [ ] In the browser console, run
      `localStorage.setItem('studyPlanner.assignments.v1', '{broken')` and
      reload; a dismissible notice appears and the app starts empty without a
      crash.
- [ ] In the browser console, save a partially corrupted array containing one
      valid task and one invalid task (for example, `{"title":"Bad","deadline":"2026-02-30"}`)
      plus duplicate IDs; the valid task loads cleanly with a unique ID and the
      invalid entry is skipped with a notice.

### Theme, responsiveness and accessibility

- [ ] Toggle dark mode; the page changes, the choice survives a reload and
      reloading in dark mode does not flash light colours first.
- [ ] Check layout at phone (`320px`-`375px`), tablet (`768px`) and desktop
      (`1280px`) widths; nothing overflows horizontally.
- [ ] Tab through the entire page; every control is reachable with a clear focus
      outline and `Skip to main content` works.
- [ ] Open Print Preview (`Ctrl+P` / `Cmd+P`); only the header, dashboard and
      assignments list print cleanly.

---

## Contributing

Contributions are welcome. Keep the project dependency-free and beginner
friendly.

1. Fork the repository.
2. Create a branch: `git checkout -b feature/short-description`.
3. Make the change, keeping the existing code style and comments.
4. Test using the checklist above.
5. Commit: `git commit -m "Add short description of change"`.
6. Push the branch and open a pull request describing what changed and why.

Guidelines:

- Plain HTML, CSS and JavaScript only. No frameworks or build tools.
- Keep functions small and give them descriptive names.
- Comment anything that is not obvious at a glance.
- Never insert user text with `innerHTML`.
- Update the README if you add or change a feature.

---

## Future development roadmap

Ideas that fit the current design, roughly in order of difficulty:

- Export and import assignments as a JSON file for backup and transfer.
- Show the subject colour dot in the subject filter.
- Add an optional "time" field for deadlines that fall on a specific hour.
- Weekly view grouped by day.
- Recurring assignments for weekly homework.
- Keyboard shortcuts for adding and searching.
- Optional custom subjects, saved in Local Storage.

Anything that requires accounts or a server is intentionally out of scope: the
planner is designed to keep all data on the user's device.

---

## Licence

Released under the MIT Licence. See [LICENSE](LICENSE) for the full text.

MIT © 2026 [YOUR NAME]
