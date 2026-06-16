/**
 * TaskFlow - Premium State-Driven Task Manager
 * Core JavaScript Logic & DOM Controller
 */

// ==========================================================================
// APPLICATION STATE
// ==========================================================================
const state = {
  tasks: [],
  filters: {
    search: '',
    status: 'all',      // 'all' | 'active' | 'completed'
    category: 'all',    // 'all' | 'personal' | 'work' | 'wellness' | 'study' | 'other'
    sortBy: 'createdAt-desc' // 'createdAt-desc' | 'createdAt-asc' | 'dueDate-asc' | 'priority-desc'
  },
  theme: 'dark',        // 'dark' | 'light'
  undoBuffer: null      // Holds temporary data for undo operations
};

// ==========================================================================
// DOM ELEMENT SELECTORS
// ==========================================================================
const dom = {
  body: document.body,
  currentDateText: document.getElementById('current-date'),
  themeToggleBtn: document.getElementById('theme-toggle'),
  
  // Stats
  progressPercent: document.getElementById('progress-percent'),
  taskCounterSummary: document.getElementById('task-counter-summary'),
  progressBarFill: document.getElementById('progress-bar-fill'),
  statTotal: document.getElementById('stat-total'),
  statActive: document.getElementById('stat-active'),
  statCompleted: document.getElementById('stat-completed'),
  
  // Creation Form
  todoForm: document.getElementById('todo-form'),
  taskInput: document.getElementById('task-input'),
  prioritySelect: document.getElementById('priority-select'),
  categorySelect: document.getElementById('category-select'),
  dateInput: document.getElementById('date-input'),
  
  // Toolbar / Filtering
  searchInput: document.getElementById('search-input'),
  searchClearBtn: document.getElementById('search-clear'),
  filterTabsContainer: document.querySelector('.filter-tabs'),
  filterTabButtons: document.querySelectorAll('.tab-btn'),
  filterCategory: document.getElementById('filter-category'),
  sortSelect: document.getElementById('sort-select'),
  
  // Task List
  taskList: document.getElementById('task-list'),
  emptyState: document.getElementById('empty-state'),
  
  // Footer
  itemsLeftText: document.getElementById('items-left-text'),
  clearCompletedBtn: document.getElementById('clear-completed'),
  
  // Toast
  toastContainer: document.getElementById('toast-container')
};

// ==========================================================================
// SYSTEM SEED DATA (Default Tasks on first visit)
// ==========================================================================
const SEED_TASKS = [
  {
    id: 'seed-1',
    text: 'Welcome to TaskFlow! Try adding your own task above 🚀',
    completed: false,
    priority: 'high',
    category: 'work',
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-2',
    text: 'Click the checkbox on the left to complete a task',
    completed: false,
    priority: 'medium',
    category: 'personal',
    dueDate: new Date().toISOString().split('T')[0], // Today
    createdAt: new Date(Date.now() - 60000).toISOString()
  },
  {
    id: 'seed-3',
    text: 'Completed tasks will be crossed out and grouped separately',
    completed: true,
    priority: 'low',
    category: 'wellness',
    dueDate: '',
    createdAt: new Date(Date.now() - 3600000).toISOString()
  }
];

// ==========================================================================
// INITIALIZATION
// ==========================================================================
function init() {
  // 1. Set current date header display
  displayCurrentDate();

  // 2. Load theme and task state from localStorage
  loadLocalStorage();

  // 3. Set up event listeners
  setupEventListeners();

  // 4. Perform initial render
  render();
}

function displayCurrentDate() {
  const options = { weekday: 'long', month: 'short', day: 'numeric' };
  const today = new Date();
  dom.currentDateText.textContent = today.toLocaleDateString('en-US', options);
}

// ==========================================================================
// LOCAL STORAGE SYNC
// ==========================================================================
function loadLocalStorage() {
  // Load tasks
  const storedTasks = localStorage.getItem('taskflow_tasks');
  if (storedTasks) {
    try {
      state.tasks = JSON.parse(storedTasks);
    } catch (e) {
      console.error('Failed to parse tasks from localStorage. Seeding defaults.', e);
      state.tasks = [...SEED_TASKS];
    }
  } else {
    state.tasks = [...SEED_TASKS];
    saveTasksToStorage();
  }

  // Load theme
  const storedTheme = localStorage.getItem('taskflow_theme');
  if (storedTheme) {
    state.theme = storedTheme;
  } else {
    // Detect system dark mode preference
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    state.theme = prefersDark ? 'dark' : 'light';
  }
  applyTheme(state.theme);
}

function saveTasksToStorage() {
  localStorage.setItem('taskflow_tasks', JSON.stringify(state.tasks));
}

function applyTheme(theme) {
  if (theme === 'dark') {
    dom.body.classList.add('dark-theme');
    dom.body.classList.remove('light-theme');
  } else {
    dom.body.classList.add('light-theme');
    dom.body.classList.remove('dark-theme');
  }
  localStorage.setItem('taskflow_theme', theme);
}

// ==========================================================================
// EVENT LISTENERS CONFIGURATION
// ==========================================================================
function setupEventListeners() {
  // Theme Toggle click
  dom.themeToggleBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
  });

  // Task Submission (Create)
  dom.todoForm.addEventListener('submit', handleTaskSubmit);

  // Search Input events
  dom.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value.trim();
    dom.searchClearBtn.hidden = state.filters.search.length === 0;
    render();
  });

  // Search Clear button click
  dom.searchClearBtn.addEventListener('click', () => {
    dom.searchInput.value = '';
    state.filters.search = '';
    dom.searchClearBtn.hidden = true;
    dom.searchInput.focus();
    render();
  });

  // Filter tab selector (All, Active, Completed)
  dom.filterTabsContainer.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab-btn');
    if (!tab) return;

    dom.filterTabButtons.forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-selected', 'false');
    });

    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    
    state.filters.status = tab.dataset.filter;
    render();
  });

  // Category filter dropdown
  dom.filterCategory.addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    render();
  });

  // Sort dropdown
  dom.sortSelect.addEventListener('change', (e) => {
    state.filters.sortBy = e.target.value;
    render();
  });

  // Clear completed click
  dom.clearCompletedBtn.addEventListener('click', handleClearCompleted);

  // --- CORE EVENT DELEGATION FOR TASK LIST ---
  // Listens to operations (toggle check, delete, edit) at the list level
  dom.taskList.addEventListener('change', handleListChange); // For checkbox toggles
  dom.taskList.addEventListener('click', handleListClick);   // For button actions
  dom.taskList.addEventListener('dblclick', handleListDblClick); // Double click text to edit
}

// ==========================================================================
// CRUD OPERATIONS & EVENT HANDLERS
// ==========================================================================

/**
 * Handle new task submission (CREATE)
 */
function handleTaskSubmit(e) {
  e.preventDefault();
  
  const text = dom.taskInput.value.trim();
  if (!text) return;

  const priority = dom.prioritySelect.value;
  const category = dom.categorySelect.value;
  const dueDate = dom.dateInput.value; // date string (YYYY-MM-DD) or empty

  const newTask = {
    id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    text: escapeHtml(text),
    completed: false,
    priority,
    category,
    dueDate,
    createdAt: new Date().toISOString()
  };

  // Add to state and save
  state.tasks.unshift(newTask);
  saveTasksToStorage();

  // Reset inputs
  dom.taskInput.value = '';
  dom.dateInput.value = '';
  dom.prioritySelect.value = 'medium';
  dom.categorySelect.value = 'personal';

  showToast('Task added successfully!');
  render();

  // Scroll task container to top to reveal new task
  dom.taskList.scrollTop = 0;
}

/**
 * Handle checkbox status changes (UPDATE complete status) via delegation
 */
function handleListChange(e) {
  const checkbox = e.target.closest('.task-checkbox');
  if (!checkbox) return;

  const taskItem = checkbox.closest('.task-item');
  const taskId = taskItem.dataset.id;
  const isChecked = checkbox.checked;

  const task = state.tasks.find(t => t.id === taskId);
  if (task) {
    task.completed = isChecked;
    saveTasksToStorage();
    
    // Add completed-item styling dynamically before render loops
    if (isChecked) {
      taskItem.classList.add('completed-item');
    } else {
      taskItem.classList.remove('completed-item');
    }

    // Delay a re-render slightly to let the checkbox animations display fully
    setTimeout(() => {
      render();
    }, 250);
  }
}

/**
 * Handle button clicks (Delete, Edit actions) via delegation
 */
function handleListClick(e) {
  // 1. Delete Action
  const deleteBtn = e.target.closest('.delete-btn');
  if (deleteBtn) {
    const taskItem = deleteBtn.closest('.task-item');
    const taskId = taskItem.dataset.id;
    triggerDelete(taskId, taskItem);
    return;
  }

  // 2. Edit Button Action
  const editBtn = e.target.closest('.edit-btn');
  if (editBtn) {
    const taskItem = editBtn.closest('.task-item');
    enableEditMode(taskItem);
    return;
  }
}

/**
 * Handle double click on task text to enter edit mode (UPDATE inline) via delegation
 */
function handleListDblClick(e) {
  const taskTitle = e.target.closest('.task-title');
  if (!taskTitle) return;

  const taskItem = taskTitle.closest('.task-item');
  enableEditMode(taskItem);
}

/**
 * Enable inline editing for a task card
 */
function enableEditMode(taskItem) {
  // Prevent entering edit mode if already editing
  if (taskItem.classList.contains('editing')) return;

  const taskId = taskItem.dataset.id;
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  taskItem.classList.add('editing');
  const titleWrapper = taskItem.querySelector('.task-title-wrapper');
  const titleEl = taskItem.querySelector('.task-title');
  
  // Create edit input element
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'edit-input';
  input.value = unescapeHtml(task.text);
  
  // Replace text with input element
  titleEl.style.display = 'none';
  titleWrapper.appendChild(input);
  input.focus();

  // Select all text inside edit box
  input.select();

  // Commit changes function
  const commitChange = () => {
    if (!taskItem.classList.contains('editing')) return;

    const newText = input.value.trim();
    if (newText && newText !== unescapeHtml(task.text)) {
      task.text = escapeHtml(newText);
      saveTasksToStorage();
      showToast('Task updated!');
    }
    
    // Cleanup edit wrapper states
    taskItem.classList.remove('editing');
    input.remove();
    titleEl.style.display = '';
    
    render();
  };

  // Keyboard navigation inside edit input
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      commitChange();
    } else if (e.key === 'Escape') {
      // Cancel changes by removing the editing class first to prevent blur from saving
      taskItem.classList.remove('editing');
      input.remove();
      titleEl.style.display = '';
      render();
    }
  });

  // Clicking outside input box commits changes
  input.addEventListener('blur', commitChange);
}

/**
 * Trigger task deletion with visual animation (DELETE)
 */
function triggerDelete(taskId, taskItem) {
  const taskIndex = state.tasks.findIndex(t => t.id === taskId);
  if (taskIndex === -1) return;

  const deletedTask = state.tasks[taskIndex];

  // Save to undo buffer
  state.undoBuffer = {
    task: { ...deletedTask },
    index: taskIndex
  };

  // 1. Play visual exit animation
  taskItem.classList.add('removing');

  // 2. Remove from state after animation completes
  taskItem.addEventListener('animationend', () => {
    state.tasks.splice(taskIndex, 1);
    saveTasksToStorage();
    render();

    // Show undo toast
    showToast('Task deleted', 'Undo', restoreDeletedTask);
  });
}

/**
 * Undo deletion from the state.undoBuffer
 */
function restoreDeletedTask() {
  if (!state.undoBuffer) return;

  const { task, index } = state.undoBuffer;
  
  // Insert back at original position
  state.tasks.splice(index, 0, task);
  saveTasksToStorage();
  state.undoBuffer = null;

  showToast('Task restored');
  render();
}

/**
 * Delete all tasks flagged complete (DELETE completed)
 */
function handleClearCompleted() {
  const completedTasks = state.tasks.filter(t => t.completed);
  if (completedTasks.length === 0) return;

  // Save state for undoing
  state.undoBuffer = {
    tasksBackup: [...state.tasks]
  };

  // Filter out completed tasks
  state.tasks = state.tasks.filter(t => !t.completed);
  saveTasksToStorage();
  
  showToast(`${completedTasks.length} completed task(s) cleared`, 'Undo', restoreClearedCompleted);
  render();
}

function restoreClearedCompleted() {
  if (!state.undoBuffer || !state.undoBuffer.tasksBackup) return;

  state.tasks = [...state.undoBuffer.tasksBackup];
  saveTasksToStorage();
  state.undoBuffer = null;

  showToast('Cleared tasks restored');
  render();
}

// ==========================================================================
// RENDER LOOP & STATS CALCULATIONS
// ==========================================================================

/**
 * Primary rendering pipeline
 */
function render() {
  // 1. Calculate and update dashboard statistics
  updateStatistics();

  // 2. Apply filters and sorts to dataset
  const filteredTasks = getProcessedTasks();

  // 3. Draw active list items
  renderList(filteredTasks);

  // 4. Update footer buttons states
  updateFooter(filteredTasks);
}

/**
 * Compute progress metrics and update stats cards
 */
function updateStatistics() {
  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.completed).length;
  const active = total - completed;

  // Set counters
  dom.statTotal.textContent = total;
  dom.statActive.textContent = active;
  dom.statCompleted.textContent = completed;

  // Set counter text
  dom.taskCounterSummary.textContent = `${completed} of ${total} tasks completed`;

  // Update progress bar fill and numbers
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  dom.progressPercent.textContent = `${percentage}%`;
  dom.progressBarFill.style.width = `${percentage}%`;
}

/**
 * Process state.tasks array applying search, filters, categories and sorting
 */
function getProcessedTasks() {
  let result = [...state.tasks];

  // 1. Filter by Search Query
  if (state.filters.search) {
    const query = state.filters.search.toLowerCase();
    result = result.filter(task => unescapeHtml(task.text).toLowerCase().includes(query));
  }

  // 2. Filter by Completed Status
  if (state.filters.status === 'active') {
    result = result.filter(task => !task.completed);
  } else if (state.filters.status === 'completed') {
    result = result.filter(task => task.completed);
  }

  // 3. Filter by Category
  if (state.filters.category !== 'all') {
    result = result.filter(task => task.category === state.filters.category);
  }

  // 4. Sort calculations
  result.sort((a, b) => {
    switch (state.filters.sortBy) {
      case 'createdAt-asc':
        return new Date(a.createdAt) - new Date(b.createdAt);
      
      case 'dueDate-asc':
        // Handle tasks with no due date (place them at the end of lists)
        if (!a.dueDate && !b.dueDate) return new Date(b.createdAt) - new Date(a.createdAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);

      case 'priority-desc':
        const priorityWeight = { high: 3, medium: 2, low: 1 };
        const weightDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
        // If priority is equal, sort by creation date (newest first)
        if (weightDiff === 0) {
          return new Date(b.createdAt) - new Date(a.createdAt);
        }
        return weightDiff;

      case 'createdAt-desc':
      default:
        return new Date(b.createdAt) - new Date(a.createdAt);
    }
  });

  return result;
}

/**
 * Inject the task list HTML nodes dynamically
 */
function renderList(tasks) {
  // Clear list contents
  dom.taskList.innerHTML = '';

  if (tasks.length === 0) {
    dom.emptyState.hidden = false;
    dom.taskList.setAttribute('aria-hidden', 'true');
    return;
  }

  dom.emptyState.hidden = true;
  dom.taskList.removeAttribute('aria-hidden');

  const now = new Date();
  now.setHours(0, 0, 0, 0); // Normalized today for overdue checking

  // Build document fragment for performance
  const fragment = document.createDocumentFragment();

  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed-item' : ''}`;
    li.dataset.id = task.id;

    // Evaluate due date metadata
    let dueDateHtml = '';
    if (task.dueDate) {
      const dueDateObj = new Date(task.dueDate + 'T00:00:00'); // Prevent timezone shifts
      const isOverdue = !task.completed && dueDateObj < now;
      const formattedDate = formatDueDateDisplay(dueDateObj);
      
      dueDateHtml = `
        <span class="due-date-badge ${isOverdue ? 'overdue' : ''}" title="${isOverdue ? 'Overdue task!' : 'Due date'}">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
          <span>${isOverdue ? 'Overdue: ' : ''}${formattedDate}</span>
        </span>
      `;
    }

    li.innerHTML = `
      <label class="checkbox-container" aria-label="Mark completed">
        <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
        <span class="checkmark">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </span>
      </label>

      <div class="task-content">
        <div class="task-title-wrapper">
          <span class="task-title">${task.text}</span>
        </div>
        <div class="task-meta">
          <span class="badge priority-badge-${task.priority}">${task.priority}</span>
          <span class="badge category-badge-${task.category}">${task.category}</span>
          ${dueDateHtml}
        </div>
      </div>

      <div class="task-actions">
        <button class="action-btn edit-btn" aria-label="Edit task">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button class="action-btn delete-btn" aria-label="Delete task">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
        </button>
      </div>
    `;

    fragment.appendChild(li);
  });

  dom.taskList.appendChild(fragment);
}

/**
 * Configure remaining items counters and disable buttons when empty
 */
function updateFooter(filteredTasks) {
  const activeCount = state.tasks.filter(t => !t.completed).length;
  dom.itemsLeftText.textContent = `${activeCount} item${activeCount === 1 ? '' : 's'} left`;

  const hasCompleted = state.tasks.some(t => t.completed);
  dom.clearCompletedBtn.style.visibility = hasCompleted ? 'visible' : 'hidden';
}

// ==========================================================================
// TOAST NOTIFICATIONS (Alert Engine)
// ==========================================================================
/**
 * Create and present floating notification dialogs
 */
function showToast(message, actionLabel = null, actionCallback = null) {
  // Create toast card element
  const toast = document.createElement('div');
  toast.className = 'toast';
  
  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-message';
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  // Add functional action button if required
  if (actionLabel && actionCallback) {
    const actionBtn = document.createElement('button');
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = actionLabel;
    
    actionBtn.addEventListener('click', () => {
      actionCallback();
      // Remove toast instantly on trigger
      toast.classList.add('removing');
      toast.addEventListener('animationend', () => toast.remove());
    });
    toast.appendChild(actionBtn);
  }

  // Inject into page layout
  dom.toastContainer.appendChild(toast);

  // Set timeout to clear toast after 4.5 seconds
  const autoDismissTimeout = setTimeout(() => {
    toast.classList.add('removing');
    toast.addEventListener('animationend', () => toast.remove());
  }, 4500);

  // Clear timers if user manually clicked action button before timeouts
  toast.dataset.timeoutId = autoDismissTimeout;
}

// ==========================================================================
// UTILITY HELPERS
// ==========================================================================
/**
 * Format due dates clean labels (e.g. Yesterday, Today, Tomorrow, Jun 12)
 */
function formatDueDateDisplay(dateObj) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const compareDate = new Date(dateObj);
  compareDate.setHours(0, 0, 0, 0);

  if (compareDate.getTime() === today.getTime()) {
    return 'Today';
  } else if (compareDate.getTime() === tomorrow.getTime()) {
    return 'Tomorrow';
  } else if (compareDate.getTime() === yesterday.getTime()) {
    return 'Yesterday';
  }

  // Format normally if not relative to today
  const options = { month: 'short', day: 'numeric' };
  // Include year if it's different from the current year
  if (compareDate.getFullYear() !== today.getFullYear()) {
    options.year = 'numeric';
  }
  return compareDate.toLocaleDateString('en-US', options);
}

/**
 * Simple HTML Sanitize escape sequences
 */
function escapeHtml(string) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return string.replace(/[&<>"']/g, function(m) { return map[m]; });
}

/**
 * Reverts escaped characters for form edit inputs
 */
function unescapeHtml(string) {
  const map = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#039;': "'"
  };
  return string.replace(/&(amp|lt|gt|quot|#039);/g, function(m) { return map[m]; });
}

// Run Initializer on window DOMContentLoaded
document.addEventListener('DOMContentLoaded', init);
