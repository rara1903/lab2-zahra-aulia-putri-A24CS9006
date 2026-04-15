/**
 * TASKBOARD — taskmanager.js
 * Vanilla JS Kanban board: CRUD, event delegation,
 * inline editing, priority filter, staggered clear.
 *
 * No frameworks · No localStorage · No innerHTML card building
 */

/* ═══════════════════════════════════════════════════
   STATE
   ═══════════════════════════════════════════════════ */

/** Master array of all task objects. */
const tasks = [];

/** Auto-incrementing ID counter. */
let nextId = 1;

/** Tracks which column the modal is targeting, and which task is being edited. */
let modalState = {
  columnId: null,   // 'todo' | 'inprogress' | 'done'
  editingId: null,  // number | null
};


/* ═══════════════════════════════════════════════════
   DOM REFERENCES
   ═══════════════════════════════════════════════════ */

const todoList        = document.getElementById('todoList');
const inprogressList  = document.getElementById('inprogressList');
const doneList        = document.getElementById('doneList');

const taskCounter     = document.getElementById('taskCounter');
const todoCount       = document.getElementById('todoCount');
const inprogressCount = document.getElementById('inprogressCount');
const doneCount       = document.getElementById('doneCount');

const priorityFilter  = document.getElementById('priorityFilter');
const clearDoneBtn    = document.getElementById('clearDoneBtn');

const modalOverlay    = document.getElementById('modalOverlay');
const modalHeading    = document.getElementById('modalHeading');
const taskTitle       = document.getElementById('taskTitle');
const taskDesc        = document.getElementById('taskDesc');
const taskPriority    = document.getElementById('taskPriority');
const taskDue         = document.getElementById('taskDue');
const saveBtn         = document.getElementById('saveBtn');
const cancelBtn       = document.getElementById('cancelBtn');
const modalCancel     = document.getElementById('modalCancel');


/* ═══════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════ */

/**
 * Returns the <ul> element for a given column ID.
 * @param {string} columnId
 * @returns {HTMLUListElement}
 */
function getListElement(columnId) {
  const map = { todo: todoList, inprogress: inprogressList, done: doneList };
  return map[columnId];
}

/**
 * Formats a YYYY-MM-DD string to a short readable date (e.g. "Apr 15").
 * Returns an empty string if no date provided.
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Returns true if a due date string is in the past.
 * @param {string} dateStr
 * @returns {boolean}
 */
function isOverdue(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d) < today;
}

/**
 * Recalculates all counter badges in the header and column headers.
 */
function updateCounters() {
  const total       = tasks.length;
  const todoNum     = tasks.filter(t => t.columnId === 'todo').length;
  const progressNum = tasks.filter(t => t.columnId === 'inprogress').length;
  const doneNum     = tasks.filter(t => t.columnId === 'done').length;

  taskCounter.textContent      = total + (total === 1 ? ' task' : ' tasks');
  todoCount.textContent        = todoNum;
  inprogressCount.textContent  = progressNum;
  doneCount.textContent        = doneNum;
}

/**
 * Finds a task object by its numeric ID.
 * @param {number} taskId
 * @returns {Object|undefined}
 */
function findTask(taskId) {
  return tasks.find(t => t.id === taskId);
}

/**
 * Finds the rendered <li> card for a task ID.
 * @param {number} taskId
 * @returns {HTMLLIElement|null}
 */
function findCard(taskId) {
  return document.querySelector('.task-card[data-id="' + taskId + '"]');
}


/* ═══════════════════════════════════════════════════
   TASK 2 — CORE CRUD OPERATIONS
   ═══════════════════════════════════════════════════ */

/**
 * Creates a <li> task card element from a task object.
 * Uses only createElement / setAttribute / classList / textContent / appendChild.
 * NO innerHTML, innerText, or template literals used for DOM building.
 *
 * @param {Object} taskObj  — { id, title, desc, priority, due, columnId }
 * @returns {HTMLLIElement}
 */
function createTaskCard(taskObj) {
  // ── Outer list item ──────────────────────────────
  const li = document.createElement('li');
  li.setAttribute('class', 'task-card prio-' + taskObj.priority);
  li.setAttribute('data-id', taskObj.id);
  li.setAttribute('data-priority', taskObj.priority);

  // ── Top row: title + priority badge ─────────────
  const cardTop = document.createElement('div');
  cardTop.setAttribute('class', 'card-top');

  // Title span (double-click triggers inline edit)
  const titleSpan = document.createElement('span');
  titleSpan.setAttribute('class', 'card-title');
  titleSpan.textContent = taskObj.title;
  titleSpan.setAttribute('title', 'Double-click to rename');

  // Priority badge
  const badge = document.createElement('span');
  badge.setAttribute('class', 'priority-badge prio-' + taskObj.priority);
  badge.textContent = taskObj.priority.toUpperCase();

  cardTop.appendChild(titleSpan);
  cardTop.appendChild(badge);

  // ── Description (only if provided) ───────────────
  const descP = document.createElement('p');
  descP.setAttribute('class', 'card-desc');
  if (taskObj.desc) {
    descP.textContent = taskObj.desc;
  }

  // ── Meta row: due date + action buttons ──────────
  const meta = document.createElement('div');
  meta.setAttribute('class', 'card-meta');

  // Due date
  const dueSpan = document.createElement('span');
  dueSpan.setAttribute('class', 'card-due' + (isOverdue(taskObj.due) ? ' overdue' : ''));
  if (taskObj.due) {
    dueSpan.textContent = formatDate(taskObj.due);
  }

  // Action buttons container
  const actions = document.createElement('div');
  actions.setAttribute('class', 'card-actions');

  // Edit button — data-action / data-id drive event delegation
  const editBtn = document.createElement('button');
  editBtn.setAttribute('class', 'card-btn edit-btn');
  editBtn.setAttribute('data-action', 'edit');
  editBtn.setAttribute('data-id', taskObj.id);
  editBtn.textContent = 'EDIT';

  // Delete button
  const deleteBtn = document.createElement('button');
  deleteBtn.setAttribute('class', 'card-btn delete-btn');
  deleteBtn.setAttribute('data-action', 'delete');
  deleteBtn.setAttribute('data-id', taskObj.id);
  deleteBtn.textContent = 'DELETE';

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  meta.appendChild(dueSpan);
  meta.appendChild(actions);

  // ── Assemble card ────────────────────────────────
  li.appendChild(cardTop);
  if (taskObj.desc) li.appendChild(descP);
  li.appendChild(meta);

  return li;
}


/**
 * Adds a new task card to the specified column and updates counters.
 * @param {string} columnId   — 'todo' | 'inprogress' | 'done'
 * @param {Object} taskObj    — task data object (with id already set)
 */
function addTask(columnId, taskObj) {
  const list = getListElement(columnId);
  const card = createTaskCard(taskObj);

  // Apply current filter immediately so new card respects active filter
  const activeFilter = priorityFilter.value;
  if (activeFilter !== 'all' && taskObj.priority !== activeFilter) {
    card.classList.add('is-hidden');
  }

  list.appendChild(card);
  updateCounters();
}


/**
 * Removes a task card from the DOM with a fade-out animation,
 * and removes it from the tasks array.
 * @param {number} taskId
 */
function deleteTask(taskId) {
  const card = findCard(taskId);
  if (!card) return;

  // Trigger CSS fade-out animation
  card.classList.add('is-removing');

  // Remove from DOM after animation completes (220ms matches CSS)
  card.addEventListener('animationend', function onEnd() {
    card.removeEventListener('animationend', onEnd);
    card.remove();

    // Remove from tasks array
    const idx = tasks.findIndex(t => t.id === taskId);
    if (idx !== -1) tasks.splice(idx, 1);

    updateCounters();
  });
}


/**
 * Opens the modal pre-filled with the task's existing data for editing.
 * @param {number} taskId
 */
function editTask(taskId) {
  const task = findTask(taskId);
  if (!task) return;

  // Fill modal fields with existing task data
  taskTitle.value    = task.title;
  taskDesc.value     = task.desc;
  taskPriority.value = task.priority;
  taskDue.value      = task.due;

  // Track edit state
  modalState.editingId = taskId;
  modalState.columnId  = task.columnId;

  modalHeading.textContent = 'EDIT TASK';
  openModal();
}


/**
 * Updates a task's data in the tasks array and refreshes its card in the DOM.
 * @param {number} taskId
 * @param {Object} updatedData  — { title, desc, priority, due }
 */
function updateTask(taskId, updatedData) {
  const task = findTask(taskId);
  if (!task) return;

  // Merge updated fields into task object
  task.title    = updatedData.title;
  task.desc     = updatedData.desc;
  task.priority = updatedData.priority;
  task.due      = updatedData.due;

  // Find and replace the existing card in the DOM
  const oldCard = findCard(taskId);
  if (!oldCard) return;

  const newCard = createTaskCard(task);

  // Apply current filter to refreshed card
  const activeFilter = priorityFilter.value;
  if (activeFilter !== 'all' && task.priority !== activeFilter) {
    newCard.classList.add('is-hidden');
  }

  oldCard.replaceWith(newCard);
}


/* ═══════════════════════════════════════════════════
   MODAL MANAGEMENT
   ═══════════════════════════════════════════════════ */

/** Opens the task modal. */
function openModal() {
  modalOverlay.setAttribute('aria-hidden', 'false');
  modalOverlay.classList.add('is-open');
  taskTitle.focus();
}

/**
 * Closes the modal and resets all form fields and state.
 */
function closeModal() {
  modalOverlay.setAttribute('aria-hidden', 'true');
  modalOverlay.classList.remove('is-open');

  // Reset form
  taskTitle.value    = '';
  taskDesc.value     = '';
  taskPriority.value = 'medium';
  taskDue.value      = '';
  taskTitle.classList.remove('is-error');

  // Reset state
  modalState.columnId  = null;
  modalState.editingId = null;
  modalHeading.textContent = 'NEW TASK';
}

/**
 * Handles the Save button — either creates a new task or updates an existing one.
 */
function handleSave() {
  const title    = taskTitle.value.trim();
  const desc     = taskDesc.value.trim();
  const priority = taskPriority.value;
  const due      = taskDue.value;

  // Validate: title is required
  if (!title) {
    taskTitle.classList.add('is-error');
    taskTitle.focus();
    taskTitle.addEventListener('input', function removeError() {
      taskTitle.classList.remove('is-error');
      taskTitle.removeEventListener('input', removeError);
    });
    return;
  }

  if (modalState.editingId !== null) {
    // ── UPDATE existing task ─────────────────────
    updateTask(modalState.editingId, { title, desc, priority, due });
  } else {
    // ── CREATE new task ──────────────────────────
    const newTask = {
      id:       nextId++,
      title,
      desc,
      priority,
      due,
      columnId: modalState.columnId,
    };
    tasks.push(newTask);
    addTask(modalState.columnId, newTask);
  }

  closeModal();
}


/* ═══════════════════════════════════════════════════
   TASK 3 — EVENT HANDLING
   ═══════════════════════════════════════════════════ */

/* ── Event Delegation ────────────────────────────────
   One listener per column <ul> handles Edit + Delete
   using data-action and data-id attributes.
   ─────────────────────────────────────────────────── */

/**
 * Attaches a single delegated click listener to a column's task list.
 * @param {HTMLUListElement} listEl
 */
function attachDelegatedListener(listEl) {
  listEl.addEventListener('click', function (event) {
    const action = event.target.getAttribute('data-action');
    const idStr  = event.target.getAttribute('data-id');

    // Ignore clicks not on action buttons
    if (!action || !idStr) return;

    const taskId = parseInt(idStr, 10);

    if (action === 'delete') { deleteTask(taskId); }
    if (action === 'edit')   { editTask(taskId); }
  });
}

// Attach delegation to all three columns
attachDelegatedListener(todoList);
attachDelegatedListener(inprogressList);
attachDelegatedListener(doneList);


/* ── Inline Editing ──────────────────────────────────
   Double-clicking a card title replaces it with an <input>.
   Pressing Enter or losing focus (blur) commits the change.
   ─────────────────────────────────────────────────── */

/**
 * Listens for dblclick on card titles across the entire board.
 * Uses event delegation on <main> for efficiency.
 */
document.querySelector('.board').addEventListener('dblclick', function (event) {
  const titleSpan = event.target.closest('.card-title');
  if (!titleSpan) return;

  // Prevent multiple simultaneous inline edits
  if (titleSpan.querySelector('.title-edit-input')) return;

  const card   = titleSpan.closest('.task-card');
  const taskId = parseInt(card.getAttribute('data-id'), 10);
  const task   = findTask(taskId);
  if (!task) return;

  // Replace span text with an input field
  const input = document.createElement('input');
  input.setAttribute('type', 'text');
  input.setAttribute('class', 'title-edit-input');
  input.value = task.title;

  // Clear the span text and insert the input
  titleSpan.textContent = '';
  titleSpan.appendChild(input);
  input.focus();
  input.select();

  /**
   * Commits the inline edit: updates the task and restores the span.
   */
  function commitEdit() {
    const newTitle = input.value.trim();
    if (newTitle && newTitle !== task.title) {
      task.title = newTitle;
      // Update the entire card to reflect the change
      const oldCard = findCard(taskId);
      if (oldCard) {
        const newCard = createTaskCard(task);
        const activeFilter = priorityFilter.value;
        if (activeFilter !== 'all' && task.priority !== activeFilter) {
          newCard.classList.add('is-hidden');
        }
        oldCard.replaceWith(newCard);
      }
    } else {
      // No change — restore original text
      titleSpan.textContent = task.title;
    }
  }

  // Commit on Enter key
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      input.blur(); // triggers the blur handler below
    }
    if (e.key === 'Escape') {
      titleSpan.textContent = task.title; // cancel
    }
  });

  // Commit on blur (clicking away)
  input.addEventListener('blur', commitEdit, { once: true });
});


/* ── Priority Filter ────────────────────────────────
   Hides non-matching cards using classList.toggle('is-hidden').
   Cards are never removed from the DOM — just toggled.
   ─────────────────────────────────────────────────── */

priorityFilter.addEventListener('change', function () {
  const selected = priorityFilter.value;

  // Select all cards across all columns
  const allCards = document.querySelectorAll('.task-card');

  allCards.forEach(function (card) {
    const cardPriority = card.getAttribute('data-priority');
    // Hide if filter is active and card priority doesn't match
    const shouldHide = selected !== 'all' && cardPriority !== selected;
    card.classList.toggle('is-hidden', shouldHide);
  });
});


/* ── Clear Done ─────────────────────────────────────
   Removes all Done column cards with a staggered fade-out:
   each card starts fading 100ms after the previous one.
   ─────────────────────────────────────────────────── */

clearDoneBtn.addEventListener('click', function () {
  const doneCards = doneList.querySelectorAll('.task-card');
  if (doneCards.length === 0) return;

  doneCards.forEach(function (card, index) {
    // Stagger: each card begins animating 100ms after the previous
    setTimeout(function () {
      card.classList.add('is-removing');

      card.addEventListener('animationend', function onEnd() {
        card.removeEventListener('animationend', onEnd);
        const taskId = parseInt(card.getAttribute('data-id'), 10);

        // Remove from tasks array
        const idx = tasks.findIndex(t => t.id === taskId);
        if (idx !== -1) tasks.splice(idx, 1);

        card.remove();
        updateCounters();
      });
    }, index * 100);
  });
});


/* ── Add Task buttons ────────────────────────────────
   Each column's "+ ADD TASK" button opens the modal
   with that column set as the target.
   ─────────────────────────────────────────────────── */

document.querySelectorAll('.add-task-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    modalState.columnId  = btn.getAttribute('data-column');
    modalState.editingId = null;
    modalHeading.textContent = 'NEW TASK';
    openModal();
  });
});


/* ── Modal controls ─────────────────────────────────── */
saveBtn.addEventListener('click', handleSave);
cancelBtn.addEventListener('click', closeModal);
modalCancel.addEventListener('click', closeModal);

// Close modal on overlay backdrop click
modalOverlay.addEventListener('click', function (event) {
  if (event.target === modalOverlay) closeModal();
});

// Close modal on Escape key
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && modalOverlay.classList.contains('is-open')) {
    closeModal();
  }
});

// Allow saving with Enter key inside title input
taskTitle.addEventListener('keydown', function (event) {
  if (event.key === 'Enter') handleSave();
});


/* ═══════════════════════════════════════════════════
   SEED DATA — pre-populate with sample tasks
   ═══════════════════════════════════════════════════ */

(function seedTasks() {
  const samples = [
    { title: 'Research user personas',       desc: 'Interview 5 target users',                  priority: 'high',   due: '2026-04-18', columnId: 'todo' },
    { title: 'Design wireframes',            desc: 'Low-fidelity sketches for main flows',       priority: 'medium', due: '2026-04-22', columnId: 'todo' },
    { title: 'Write API spec',               desc: 'Document all endpoints and payloads',        priority: 'low',    due: '',           columnId: 'todo' },
    { title: 'Implement auth module',        desc: 'JWT + refresh token strategy',               priority: 'high',   due: '2026-04-20', columnId: 'inprogress' },
    { title: 'Set up CI/CD pipeline',        desc: '',                                           priority: 'medium', due: '2026-04-25', columnId: 'inprogress' },
    { title: 'Project kickoff meeting',      desc: 'Align stakeholders on goals and timeline',   priority: 'high',   due: '2026-04-10', columnId: 'done' },
    { title: 'Define tech stack',            desc: 'Chose Node + Postgres + React',              priority: 'medium', due: '2026-04-12', columnId: 'done' },
  ];

  samples.forEach(function (data) {
    const task = {
      id:       nextId++,
      title:    data.title,
      desc:     data.desc,
      priority: data.priority,
      due:      data.due,
      columnId: data.columnId,
    };
    tasks.push(task);
    addTask(data.columnId, task);
  });
})();
