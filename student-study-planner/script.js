'use strict';

/* ============================================================================
   Student Study Planner - script.js

   Plain JavaScript only. No frameworks, no build tools.

   Read this file top to bottom:
   1. Constants and shared data
   2. Application state
   3. HTML element references
   4. Saving and loading (Local Storage)
   5. Date helpers
   6. Validation
   7. Rendering (dashboard, progress bar, assignment cards)
   8. Confirmation dialog and actions (complete, edit, delete, clear)
   9. Form, filter, theme and multi-tab events
   10. Start the app

   Safety rule used everywhere: user text is put on the page with
   textContent or value, never with innerHTML, so it can never be run as HTML.
   ========================================================================== */


/* ----------------------------------------------------------------------------
   1. Constants and shared data
   ------------------------------------------------------------------------- */

// Change the version suffix if you ever change the shape of stored data.
const STORAGE_KEY = 'studyPlanner.assignments.v1';
const THEME_KEY = 'studyPlanner.theme';

// Keeps <input type="date"> and lexicographical sorting consistent (4-digit years).
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const DEADLINE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// To add a subject: add an entry here and give it a colour in style.css
// (search for "Subject hues"). The dropdowns are built from this list.
const SUBJECTS = [
  { id: 'maths', label: 'Maths' },
  { id: 'english', label: 'English' },
  { id: 'science', label: 'Science' },
  { id: 'history', label: 'History' },
  { id: 'geography', label: 'Geography' },
  { id: 'languages', label: 'Languages' },
  { id: 'computing', label: 'Computing' },
  { id: 'arts', label: 'Arts' },
  { id: 'other', label: 'Other' }
];

const SUBJECT_LABELS = {};
SUBJECTS.forEach(function (subject) {
  SUBJECT_LABELS[subject.id] = subject.label;
});

const PRIORITIES = ['low', 'medium', 'high'];
const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' };
const PRIORITY_RANK = { low: 1, medium: 2, high: 3 };


/* ----------------------------------------------------------------------------
   2. Application state
   ------------------------------------------------------------------------- */

// The full list of assignments. Each assignment looks like:
// { id, title, subject, deadline, priority, notes, completed, createdAt }
let assignments = [];

// The id of the assignment currently being edited, or null when adding new.
let editingId = null;

// Tracks the current local calendar date so midnight rollovers refresh the UI.
let lastRenderedDay = '';

// State for the accessible confirmation modal.
let confirmResolver = null;
let confirmTrigger = null;


/* ----------------------------------------------------------------------------
   3. HTML element references
   ------------------------------------------------------------------------- */

// Header and notice
const themeToggle = document.getElementById('theme-toggle');
const themeToggleLabel = document.getElementById('theme-toggle-label');
const appNotice = document.getElementById('app-notice');
const appNoticeText = document.getElementById('app-notice-text');
const appNoticeDismiss = document.getElementById('app-notice-dismiss');

// Dashboard
const statTotal = document.getElementById('stat-total');
const statCompleted = document.getElementById('stat-completed');
const statUpcoming = document.getElementById('stat-upcoming');
const statOverdue = document.getElementById('stat-overdue');

const progressBar = document.getElementById('progress-bar');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const progressHint = document.getElementById('progress-hint');

// Form
const formCard = document.getElementById('form-card');
const form = document.getElementById('assignment-form');
const formHeading = document.getElementById('form-heading');
const editingBadge = document.getElementById('editing-badge');
const titleInput = document.getElementById('title');
const titleCount = document.getElementById('title-count');
const subjectInput = document.getElementById('subject');
const deadlineInput = document.getElementById('deadline');
const priorityInput = document.getElementById('priority');
const notesInput = document.getElementById('notes');
const notesCount = document.getElementById('notes-count');
const submitButton = document.getElementById('submit-button');
const cancelButton = document.getElementById('cancel-edit');

// Search, filters and sorting
const searchInput = document.getElementById('search');
const filterSubject = document.getElementById('filter-subject');
const filterPriority = document.getElementById('filter-priority');
const filterStatus = document.getElementById('filter-status');
const sortSelect = document.getElementById('sort');
const resetFiltersButton = document.getElementById('reset-filters');

// List and empty state
const listCount = document.getElementById('list-count');
const assignmentList = document.getElementById('assignment-list');
const clearCompletedButton = document.getElementById('clear-completed');

const emptyState = document.getElementById('empty-state');
const emptyTitle = document.getElementById('empty-title');
const emptyText = document.getElementById('empty-text');
const emptyAction = document.getElementById('empty-action');

// Confirmation dialog
const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmCancel = document.getElementById('confirm-cancel');
const confirmAccept = document.getElementById('confirm-accept');

// Screen-reader announcement area
const liveRegion = document.getElementById('live-region');

// Pairs each form field with its error message paragraph.
const fieldErrors = {
  title: { input: titleInput, error: document.getElementById('title-error') },
  subject: { input: subjectInput, error: document.getElementById('subject-error') },
  deadline: { input: deadlineInput, error: document.getElementById('deadline-error') },
  priority: { input: priorityInput, error: document.getElementById('priority-error') },
  notes: { input: notesInput, error: document.getElementById('notes-error') }
};


/* ----------------------------------------------------------------------------
   4. Saving and loading (Local Storage)
   ------------------------------------------------------------------------- */

function createId() {
  // crypto.randomUUID is available in modern browsers over https and localhost.
  // The fallback keeps the app working when opened directly via file://.
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function showNotice(message) {
  appNoticeText.textContent = message;
  appNotice.hidden = false;
}

function hideNotice() {
  appNotice.hidden = true;
  appNoticeText.textContent = '';
}

function loadAssignments() {
  let raw;

  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    // Local Storage can be blocked (private mode or strict browser settings).
    console.warn('Local storage is not available.', error);
    showNotice(
      'Your browser is blocking local storage, so assignments cannot be saved. ' +
      'Private browsing mode or strict cookie settings can cause this.'
    );
    return [];
  }

  if (!raw) {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    // Corrupted JSON: start empty instead of crashing.
    console.warn('Saved planner data was not valid JSON. Starting with an empty planner.');
    showNotice('Saved planner data could not be read, so the planner started empty.');
    return [];
  }

  if (!Array.isArray(parsed)) {
    console.warn('Saved planner data had an unexpected shape. Starting with an empty planner.');
    showNotice('Saved planner data had an unexpected format, so the planner started empty.');
    return [];
  }

  const cleaned = [];
  const seenIds = new Set();
  let skippedCount = 0;

  parsed.forEach(function (item) {
    const task = sanitiseTask(item, seenIds);
    if (task) {
      seenIds.add(task.id);
      cleaned.push(task);
    } else {
      skippedCount += 1;
    }
  });

  if (skippedCount > 0) {
    showNotice(
      'Some saved entries were incomplete or invalid and were skipped (' +
      skippedCount + ' ' + pluralise(skippedCount, 'entry', 'entries') + ').'
    );
  }

  return cleaned;
}

// Makes one stored record safe to use. Returns null when there is not enough
// information to rebuild an assignment (for example, no title or invalid date).
function sanitiseTask(item, seenIds) {
  if (!item || typeof item !== 'object') {
    return null;
  }

  const title = typeof item.title === 'string'
    ? item.title.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100)
    : '';
  const hasValidDate = typeof item.deadline === 'string' && parseDeadline(item.deadline) !== null;
  const deadline = hasValidDate ? item.deadline : '';

  if (!title || !deadline) {
    return null;
  }

  const subject = isKnownSubject(item.subject) ? item.subject : 'other';
  const priority = PRIORITIES.includes(item.priority) ? item.priority : 'medium';
  const notes = typeof item.notes === 'string'
    ? item.notes.replace(/\r\n/g, '\n').trim().slice(0, 500)
    : '';
  const completed = item.completed === true;
  const createdAt = typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
    ? item.createdAt
    : Date.now();

  let id = typeof item.id === 'string' ? item.id.trim() : '';
  if (!id || (seenIds && seenIds.has(id))) {
    id = createId();
  }

  return {
    id: id,
    title: title,
    subject: subject,
    deadline: deadline,
    priority: priority,
    notes: notes,
    completed: completed,
    createdAt: createdAt
  };
}

function saveAssignments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
  } catch (error) {
    console.warn('Could not save assignments to local storage.', error);
    const isQuotaError = error && (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    );
    showNotice(
      isQuotaError
        ? 'Your browser storage is full, so this change could not be saved. Try clearing completed assignments.'
        : 'Your browser is blocking local storage, so assignments cannot be saved. Private browsing mode or strict cookie settings can cause this.'
    );
  }
}

function isKnownSubject(value) {
  return SUBJECTS.some(function (subject) {
    return subject.id === value;
  });
}


/* ----------------------------------------------------------------------------
   5. Date and text helpers
   ------------------------------------------------------------------------- */

function pluralise(count, singular, plural) {
  if (count === 1) {
    return singular;
  }
  return plural || singular + 's';
}

function prefersReducedMotion() {
  return Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// Returns today's local date as "YYYY-MM-DD".
function getTodayKey() {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

// Turns "YYYY-MM-DD" (the value of an <input type="date">) into a local Date.
// Returns null when the format or calendar date is invalid.
function parseDeadline(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const match = DEADLINE_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < MIN_YEAR || year > MAX_YEAR) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  // JavaScript silently rolls invalid dates over (e.g. 31 February becomes
  // 3 March). If any part changed, the input was not a real calendar date.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

// Counts calendar days since 1 January 1970 for a local date.
// Using UTC avoids daylight-saving changes altering the difference.
function dayNumber(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

// Negative = overdue, 0 = due today, positive = due in the future, null = invalid.
function daysFromToday(deadline) {
  const date = parseDeadline(deadline);
  if (!date) {
    return null;
  }
  return Math.round(dayNumber(date) - dayNumber(new Date()));
}

// "done" | "overdue" | "today" | "upcoming"
function getDeadlineStatus(task, days) {
  if (task.completed) {
    return 'done';
  }
  const diff = typeof days === 'number' ? days : daysFromToday(task.deadline);
  if (diff === null) {
    return 'upcoming';
  }
  if (diff < 0) {
    return 'overdue';
  }
  if (diff === 0) {
    return 'today';
  }
  return 'upcoming';
}

const deadlineFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric'
});

function formatDeadline(value) {
  const date = parseDeadline(value);
  if (!date) {
    return 'No valid deadline';
  }
  return deadlineFormatter.format(date);
}

// Short text shown on the deadline badge of each assignment card.
function deadlineBadgeText(task, days) {
  if (task.completed) {
    return 'Completed';
  }

  const diff = typeof days === 'number' ? days : daysFromToday(task.deadline);
  if (diff === null) {
    return 'Invalid date';
  }
  if (diff < 0) {
    const late = Math.abs(diff);
    return 'Overdue by ' + late + ' ' + pluralise(late, 'day');
  }
  if (diff === 0) {
    return 'Due today';
  }
  if (diff === 1) {
    return 'Due tomorrow';
  }
  if (diff <= 7) {
    return 'Due in ' + diff + ' days';
  }
  return 'Upcoming';
}


/* ----------------------------------------------------------------------------
   6. Validation
   ------------------------------------------------------------------------- */

// Returns an object like { title: 'Please enter a title.' }.
// An empty object means everything is valid.
function validateValues(values) {
  const errors = {};

  if (!values.title) {
    errors.title = 'Please enter a title.';
  } else if (values.title.length > 100) {
    errors.title = 'Titles can be at most 100 characters.';
  }

  if (!isKnownSubject(values.subject)) {
    errors.subject = 'Please choose a subject.';
  }

  if (!values.deadline) {
    errors.deadline = 'Please choose a deadline.';
  } else if (parseDeadline(values.deadline) === null) {
    errors.deadline = 'Please enter a valid date between ' + MIN_YEAR + ' and ' + MAX_YEAR + '.';
  }

  if (!PRIORITIES.includes(values.priority)) {
    errors.priority = 'Please choose a priority.';
  }

  if (values.notes.length > 500) {
    errors.notes = 'Notes can be at most 500 characters.';
  }

  return errors;
}

function showErrors(errors) {
  let firstInvalidInput = null;

  Object.keys(errors).forEach(function (fieldName) {
    const field = fieldErrors[fieldName];
    if (!field) {
      return;
    }
    field.error.textContent = errors[fieldName];
    field.input.setAttribute('aria-invalid', 'true');

    if (!firstInvalidInput) {
      firstInvalidInput = field.input;
    }
  });

  // Move keyboard focus to the first problem so the user can fix it quickly.
  if (firstInvalidInput) {
    firstInvalidInput.focus();
  }
}

function clearFieldError(field) {
  field.error.textContent = '';
  field.input.removeAttribute('aria-invalid');
}

function clearAllErrors() {
  Object.keys(fieldErrors).forEach(function (fieldName) {
    clearFieldError(fieldErrors[fieldName]);
  });
}

function updateCharacterCounts() {
  titleCount.textContent = titleInput.value.length + ' / 100';
  notesCount.textContent = notesInput.value.length + ' / 500';
}


/* ----------------------------------------------------------------------------
   7. Rendering (dashboard, progress bar, assignment cards)
   ------------------------------------------------------------------------- */

// Redraws everything that depends on the assignments list.
function render() {
  lastRenderedDay = getTodayKey();
  renderStats();
  renderAssignments();
}

function renderStats() {
  const total = assignments.length;
  let completed = 0;
  let overdue = 0;

  assignments.forEach(function (task) {
    if (task.completed) {
      completed += 1;
    } else if (getDeadlineStatus(task) === 'overdue') {
      overdue += 1;
    }
  });

  const upcoming = total - completed - overdue;

  statTotal.textContent = String(total);
  statCompleted.textContent = String(completed);
  statUpcoming.textContent = String(upcoming);
  statOverdue.textContent = String(overdue);

  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  progressFill.style.width = percent + '%';
  progressBar.setAttribute('aria-valuenow', String(percent));
  progressText.textContent = percent + '% complete';
  progressHint.textContent = total === 0
    ? 'Add your first assignment to start tracking progress.'
    : completed + ' of ' + total + ' ' + pluralise(total, 'assignment') + ' finished.';
}

function renderAssignments() {
  const visible = getVisibleAssignments();

  // Remove the old cards, then add the fresh ones.
  assignmentList.replaceChildren();
  visible.forEach(function (task) {
    assignmentList.append(buildAssignmentItem(task));
  });

  updateListCount(visible.length);
  updateEmptyState(visible.length);

  clearCompletedButton.disabled = !assignments.some(function (task) {
    return task.completed;
  });

  resetFiltersButton.disabled = !hasActiveFilters();
}

function hasActiveFilters() {
  return (
    searchInput.value.trim() !== '' ||
    filterSubject.value !== 'all' ||
    filterPriority.value !== 'all' ||
    filterStatus.value !== 'all' ||
    sortSelect.value !== 'deadline-asc'
  );
}

// Applies search, filters and sorting, then returns a new array.
function getVisibleAssignments() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const subjectFilter = filterSubject.value;
  const priorityFilter = filterPriority.value;
  const statusFilter = filterStatus.value;
  const sortOrder = sortSelect.value;

  const filtered = assignments.filter(function (task) {
    if (searchTerm) {
      const searchable = (task.title + '\n' + task.notes).toLowerCase();
      if (!searchable.includes(searchTerm)) {
        return false;
      }
    }
    if (subjectFilter !== 'all' && task.subject !== subjectFilter) {
      return false;
    }
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
      return false;
    }
    if (statusFilter === 'active' && task.completed) {
      return false;
    }
    if (statusFilter === 'completed' && !task.completed) {
      return false;
    }
    if (statusFilter === 'overdue' && getDeadlineStatus(task) !== 'overdue') {
      return false;
    }
    if (statusFilter === 'due-today' && getDeadlineStatus(task) !== 'today') {
      return false;
    }
    return true;
  });

  filtered.sort(function (a, b) {
    return compareTasks(a, b, sortOrder);
  });

  return filtered;
}

function compareTasks(a, b, sortOrder) {
  // Completed assignments always sit below active ones in every sort order.
  if (a.completed !== b.completed) {
    return a.completed ? 1 : -1;
  }

  switch (sortOrder) {
    case 'deadline-desc':
      return compareByDeadline(b, a);
    case 'priority-high':
      return (PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]) || compareByDeadline(a, b);
    case 'priority-low':
      return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) || compareByDeadline(a, b);
    case 'title-az':
      return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) || compareByDeadline(a, b);
    case 'added-newest':
      return (b.createdAt - a.createdAt) || compareByDeadline(a, b);
    case 'deadline-asc':
    default:
      return compareByDeadline(a, b);
  }
}

// Validated deadlines are zero-padded "YYYY-MM-DD" strings, so string order matches date order.
function compareByDeadline(a, b) {
  if (a.deadline === b.deadline) {
    return a.createdAt - b.createdAt;
  }
  return a.deadline < b.deadline ? -1 : 1;
}

function updateListCount(visibleCount) {
  const total = assignments.length;

  if (total === 0) {
    listCount.textContent = 'No assignments yet';
  } else if (visibleCount === total) {
    listCount.textContent = total + ' ' + pluralise(total, 'assignment');
  } else {
    listCount.textContent = 'Showing ' + visibleCount + ' of ' + total + ' ' + pluralise(total, 'assignment');
  }
}

// Creates one <li> card for the assignment list.
// All user text goes in with textContent, never innerHTML.
function buildAssignmentItem(task) {
  const days = daysFromToday(task.deadline);
  const status = getDeadlineStatus(task, days);

  const item = document.createElement('li');
  item.className = 'assignment';
  item.dataset.id = task.id;
  item.dataset.deadline = status;
  if (task.completed) {
    item.classList.add('is-completed');
  }
  if (task.id === editingId) {
    item.classList.add('is-editing');
  }

  const main = document.createElement('div');
  main.className = 'assignment-main';

  const subjectLabel = SUBJECT_LABELS[task.subject] || 'Other';
  const priorityLabel = PRIORITY_LABELS[task.priority] || 'Medium';

  const badges = document.createElement('div');
  badges.className = 'assignment-badges';
  badges.append(
    createBadge('subject', task.subject, subjectLabel),
    createBadge('priority', task.priority, priorityLabel + ' priority'),
    createBadge('deadline', status, deadlineBadgeText(task, days))
  );

  const title = document.createElement('h3');
  title.className = 'assignment-title';
  title.textContent = task.title;

  const deadlineLine = document.createElement('p');
  deadlineLine.className = 'assignment-deadline';
  deadlineLine.textContent = 'Due ' + formatDeadline(task.deadline);

  main.append(badges, title, deadlineLine);

  if (task.notes) {
    const notes = document.createElement('p');
    notes.className = 'assignment-notes';
    notes.textContent = task.notes;
    main.append(notes);
  }

  const actions = document.createElement('div');
  actions.className = 'assignment-actions';

  // Complete / incomplete button
  const toggleButton = document.createElement('button');
  toggleButton.type = 'button';
  toggleButton.className = 'button button-small button-complete';
  toggleButton.textContent = task.completed ? 'Mark incomplete' : 'Mark complete';
  toggleButton.setAttribute(
    'aria-label',
    (task.completed ? 'Mark as incomplete: ' : 'Mark as complete: ') + task.title
  );
  toggleButton.addEventListener('click', function () {
    toggleCompleted(task.id);
  });

  // Edit button
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'button button-small button-ghost';
  editButton.textContent = 'Edit';
  editButton.setAttribute('aria-label', 'Edit: ' + task.title);
  editButton.addEventListener('click', function () {
    startEdit(task.id);
  });

  // Delete button
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'button button-small button-danger';
  deleteButton.textContent = 'Delete';
  deleteButton.setAttribute('aria-label', 'Delete: ' + task.title);
  deleteButton.addEventListener('click', function () {
    deleteAssignment(task.id, deleteButton);
  });

  actions.append(toggleButton, editButton, deleteButton);
  item.append(main, actions);

  return item;
}

// kind is "subject", "priority" or "deadline"; it becomes data-subject etc.
// style.css uses those attributes to choose the badge colour.
function createBadge(kind, value, text) {
  const badge = document.createElement('span');
  badge.className = 'badge badge-' + kind;
  badge.dataset[kind] = value;
  badge.textContent = text;
  return badge;
}

function updateEmptyState(visibleCount) {
  if (visibleCount > 0) {
    emptyState.hidden = true;
    return;
  }

  emptyState.hidden = false;

  if (assignments.length === 0) {
    emptyTitle.textContent = 'No assignments yet';
    emptyText.textContent = 'Add your first homework task with the form above. It will be saved automatically in this browser.';
    emptyAction.textContent = 'Add an assignment';
    emptyAction.dataset.action = 'focus-form';
  } else {
    emptyTitle.textContent = 'No assignments match your filters';
    emptyText.textContent = 'Try a different search term, or reset the filters to see all of your assignments again.';
    emptyAction.textContent = 'Reset filters';
    emptyAction.dataset.action = 'clear-filters';
  }
}

// Finds an assignment card in the DOM by its id.
function findCardById(id) {
  const cards = assignmentList.children;
  for (let i = 0; i < cards.length; i += 1) {
    if (cards[i].dataset.id === id) {
      return cards[i];
    }
  }
  return null;
}

// Restores keyboard focus sensibly after the assignment list is rebuilt.
function focusCardAtIndex(index) {
  const cards = assignmentList.children;
  if (cards.length > 0) {
    const targetIndex = Math.min(Math.max(index, 0), cards.length - 1);
    const targetButton = cards[targetIndex].querySelector('button');
    if (targetButton) {
      targetButton.focus();
      return;
    }
  }

  if (!emptyState.hidden) {
    emptyAction.focus();
  } else {
    searchInput.focus();
  }
}


/* ----------------------------------------------------------------------------
   8. Confirmation dialog and actions (complete, edit, delete, clear)
   ------------------------------------------------------------------------- */

function closeConfirmDialog(confirmed) {
  if (confirmDialog.open) {
    confirmDialog.close();
  }

  const resolve = confirmResolver;
  const trigger = confirmTrigger;
  confirmResolver = null;
  confirmTrigger = null;

  if (!confirmed && trigger && trigger.isConnected) {
    trigger.focus();
  }

  if (resolve) {
    resolve(confirmed);
  }
}

function confirmAction(options) {
  if (typeof confirmDialog.showModal !== 'function') {
    return Promise.resolve(window.confirm(options.message));
  }

  if (confirmDialog.open) {
    return Promise.resolve(false);
  }

  confirmTitle.textContent = options.title;
  confirmMessage.textContent = options.message;
  confirmAccept.textContent = options.confirmLabel;
  confirmTrigger = options.triggerElement || document.activeElement;

  return new Promise(function (resolve) {
    confirmResolver = resolve;
    confirmDialog.showModal();
    // Focus Cancel by default so an accidental keypress cannot confirm deletion.
    confirmCancel.focus();
  });
}

function findAssignment(id) {
  return assignments.find(function (task) {
    return task.id === id;
  });
}

function getVisibleIndex(id) {
  const cards = assignmentList.children;
  for (let i = 0; i < cards.length; i += 1) {
    if (cards[i].dataset.id === id) {
      return i;
    }
  }
  return 0;
}

function toggleCompleted(id) {
  const task = findAssignment(id);
  if (!task) {
    return;
  }

  const previousIndex = getVisibleIndex(id);
  task.completed = !task.completed;
  saveAssignments();
  render();

  // Keep keyboard focus on the toggled card (or the nearest item if filtered out).
  const updatedCard = findCardById(id);
  if (updatedCard) {
    const toggleBtn = updatedCard.querySelector('.button-complete');
    if (toggleBtn) {
      toggleBtn.focus();
    }
  } else {
    focusCardAtIndex(previousIndex);
  }

  announce(task.completed ? 'Marked complete: ' + task.title : 'Marked incomplete: ' + task.title);
}

function startEdit(id) {
  const task = findAssignment(id);
  if (!task) {
    return;
  }

  editingId = id;

  // Copy the assignment into the form.
  titleInput.value = task.title;
  subjectInput.value = task.subject;
  deadlineInput.value = task.deadline;
  priorityInput.value = task.priority;
  notesInput.value = task.notes;

  clearAllErrors();
  updateCharacterCounts();

  formCard.classList.add('is-editing');
  editingBadge.hidden = false;
  formHeading.textContent = 'Edit assignment';
  submitButton.textContent = 'Save changes';
  cancelButton.hidden = false;

  renderAssignments();

  formCard.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'start'
  });
  titleInput.focus({ preventScroll: true });
  announce('Editing: ' + task.title);
}

function resetForm() {
  editingId = null;
  form.reset();
  clearAllErrors();
  updateCharacterCounts();

  formCard.classList.remove('is-editing');
  editingBadge.hidden = true;
  formHeading.textContent = 'Add an assignment';
  submitButton.textContent = 'Add assignment';
  cancelButton.hidden = true;
}

function deleteAssignment(id, triggerButton) {
  const task = findAssignment(id);
  if (!task) {
    return;
  }

  confirmAction({
    title: 'Delete assignment',
    message: 'Delete "' + task.title + '"? This cannot be undone.',
    confirmLabel: 'Delete assignment',
    triggerElement: triggerButton
  }).then(function (confirmed) {
    if (!confirmed) {
      return;
    }

    const currentTask = findAssignment(id);
    if (!currentTask) {
      return;
    }

    const deletedTitle = currentTask.title;
    const previousIndex = getVisibleIndex(id);

    assignments = assignments.filter(function (item) {
      return item.id !== id;
    });

    // If the deleted assignment was open in the form, switch back to adding.
    if (editingId === id) {
      resetForm();
    }

    saveAssignments();
    render();
    focusCardAtIndex(previousIndex);
    announce('Deleted: ' + deletedTitle);
  });
}

function clearCompleted() {
  const completedCount = assignments.filter(function (task) {
    return task.completed;
  }).length;

  if (completedCount === 0) {
    announce('There are no completed assignments to clear.');
    return;
  }

  confirmAction({
    title: 'Clear completed assignments',
    message: 'Delete ' + completedCount + ' completed ' +
      pluralise(completedCount, 'assignment') + '? This cannot be undone.',
    confirmLabel: 'Clear completed',
    triggerElement: clearCompletedButton
  }).then(function (confirmed) {
    if (!confirmed) {
      return;
    }

    assignments = assignments.filter(function (task) {
      return !task.completed;
    });

    // The assignment being edited may have just been removed.
    if (editingId && !findAssignment(editingId)) {
      resetForm();
    }

    saveAssignments();
    render();

    if (assignments.length === 0) {
      emptyAction.focus();
    } else {
      searchInput.focus();
    }

    announce('Cleared ' + completedCount + ' completed ' + pluralise(completedCount, 'assignment') + '.');
  });
}

function clearFilters() {
  searchInput.value = '';
  filterSubject.value = 'all';
  filterPriority.value = 'all';
  filterStatus.value = 'all';
  sortSelect.value = 'deadline-asc';
  renderAssignments();
  announce('Filters reset.');
}

// Reads the form, validates it, then adds or updates an assignment.
function handleSubmit(event) {
  event.preventDefault();
  clearAllErrors();

  const values = {
    title: titleInput.value.replace(/[\r\n\t]+/g, ' ').trim(),
    subject: subjectInput.value,
    deadline: deadlineInput.value,
    priority: priorityInput.value,
    notes: notesInput.value.trim()
  };

  const errors = validateValues(values);
  if (Object.keys(errors).length > 0) {
    showErrors(errors);
    announce('Please fix the highlighted fields.');
    return;
  }

  if (editingId) {
    const task = findAssignment(editingId);

    if (!task) {
      // The assignment disappeared (for example, deleted in another tab).
      resetForm();
      render();
      announce('That assignment no longer exists.');
      return;
    }

    task.title = values.title;
    task.subject = values.subject;
    task.deadline = values.deadline;
    task.priority = values.priority;
    task.notes = values.notes;

    saveAssignments();
    resetForm();
    render();
    announce('Assignment updated: ' + values.title);
  } else {
    assignments.push({
      id: createId(),
      title: values.title,
      subject: values.subject,
      deadline: values.deadline,
      priority: values.priority,
      notes: values.notes,
      completed: false,
      createdAt: Date.now()
    });

    saveAssignments();
    resetForm();
    render();
    announce('Assignment added: ' + values.title);
  }

  titleInput.focus();
}


/* ----------------------------------------------------------------------------
   9. Form, filter, theme and multi-tab events
   ------------------------------------------------------------------------- */

// Builds the subject dropdowns from SUBJECTS so there is one list to edit.
function populateSubjectOptions() {
  SUBJECTS.forEach(function (subject) {
    const formOption = document.createElement('option');
    formOption.value = subject.id;
    formOption.textContent = subject.label;
    subjectInput.append(formOption);

    const filterOption = document.createElement('option');
    filterOption.value = subject.id;
    filterOption.textContent = subject.label;
    filterSubject.append(filterOption);
  });
}

function announce(message) {
  // Clearing first ensures screen readers still announce repeated identical messages.
  liveRegion.textContent = '';
  window.setTimeout(function () {
    liveRegion.textContent = message;
  }, 20);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  const isDark = theme === 'dark';
  themeToggleLabel.textContent = isDark ? 'Switch to light mode' : 'Switch to dark mode';
}

function resolveTheme(savedTheme) {
  if (savedTheme === 'dark' || savedTheme === 'light') {
    return savedTheme;
  }
  const prefersDark = window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

function initTheme() {
  let savedTheme = null;

  try {
    savedTheme = localStorage.getItem(THEME_KEY);
  } catch (error) {
    // Local Storage is blocked; the theme still works for this visit.
  }

  applyTheme(resolveTheme(savedTheme));
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme;
  const next = current === 'dark' ? 'light' : 'dark';

  applyTheme(next);
  announce(next === 'dark' ? 'Dark mode enabled.' : 'Light mode enabled.');

  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (error) {
    // Saving the preference failed; the toggle still works for this visit.
  }
}

function handleStorageChange(event) {
  if (event.key === STORAGE_KEY) {
    assignments = loadAssignments();
    if (editingId && !findAssignment(editingId)) {
      resetForm();
    }
    render();
  } else if (event.key === THEME_KEY) {
    applyTheme(resolveTheme(event.newValue));
  }
}

function refreshIfDayChanged() {
  if (getTodayKey() !== lastRenderedDay) {
    render();
  }
}


/* ----------------------------------------------------------------------------
   10. Start the app (event listeners and first render)
   ------------------------------------------------------------------------- */

form.addEventListener('submit', handleSubmit);

cancelButton.addEventListener('click', function () {
  resetForm();
  renderAssignments();
  titleInput.focus();
  announce('Edit cancelled.');
});

clearCompletedButton.addEventListener('click', clearCompleted);

emptyAction.addEventListener('click', function () {
  if (emptyAction.dataset.action === 'clear-filters') {
    clearFilters();
    searchInput.focus();
  } else {
    titleInput.focus();
  }
});

resetFiltersButton.addEventListener('click', function () {
  clearFilters();
  searchInput.focus();
});

appNoticeDismiss.addEventListener('click', hideNotice);

themeToggle.addEventListener('click', toggleTheme);

// Confirmation dialog controls
confirmAccept.addEventListener('click', function () {
  closeConfirmDialog(true);
});

confirmCancel.addEventListener('click', function () {
  closeConfirmDialog(false);
});

confirmDialog.addEventListener('cancel', function (event) {
  event.preventDefault();
  closeConfirmDialog(false);
});

confirmDialog.addEventListener('click', function (event) {
  if (event.target === confirmDialog) {
    closeConfirmDialog(false);
  }
});

confirmDialog.addEventListener('close', function () {
  if (confirmResolver) {
    closeConfirmDialog(false);
  }
});

// Remove a field's error message as soon as the user starts fixing it.
Object.keys(fieldErrors).forEach(function (fieldName) {
  const field = fieldErrors[fieldName];
  ['input', 'change'].forEach(function (eventName) {
    field.input.addEventListener(eventName, function () {
      clearFieldError(field);
    });
  });
});

titleInput.addEventListener('input', updateCharacterCounts);
notesInput.addEventListener('input', updateCharacterCounts);

// Search and filters redraw the list without saving anything.
searchInput.addEventListener('input', renderAssignments);

[filterSubject, filterPriority, filterStatus, sortSelect].forEach(function (element) {
  element.addEventListener('change', renderAssignments);
});

// Keep open browser tabs in sync and refresh deadlines after midnight.
window.addEventListener('storage', handleStorageChange);
document.addEventListener('visibilitychange', function () {
  if (!document.hidden) {
    refreshIfDayChanged();
  }
});
window.setInterval(refreshIfDayChanged, 60000);

function init() {
  initTheme();
  populateSubjectOptions();
  updateCharacterCounts();
  assignments = loadAssignments();
  render();
}

init();
