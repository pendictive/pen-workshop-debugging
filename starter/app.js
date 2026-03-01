// ============================================================
// TaskFlow — Smart Task Manager
// A feature-rich task management app (with hidden issues)
// ============================================================

(function () {
  'use strict';

  // --- State ---
  const state = {
    tasks: [],
    currentPage: 1,
    pageSize: 50,
    currentFilter: 'all',
    searchQuery: '',
    editingTaskId: null,
    sortOrder: 'newest',
  };

  // BUG #9: Detached DOM nodes — deleted task elements stored here forever
  const taskElementCache = new Map();

  // BUG #12: Growing cache without eviction — API responses cached with no limit
  const apiCache = {};

  // BUG #10: Interval leak — interval IDs stored but never cleared on task removal
  const taskIntervals = {};

  // --- DOM References ---
  const dom = {
    taskList: document.getElementById('taskList'),
    taskListContainer: document.getElementById('taskListContainer'),
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    newTaskInput: document.getElementById('newTaskInput'),
    newTaskCategory: document.getElementById('newTaskCategory'),
    newTaskPriority: document.getElementById('newTaskPriority'),
    addTaskBtn: document.getElementById('addTaskBtn'),
    sortBtn: document.getElementById('sortBtn'),
    taskCount: document.getElementById('taskCount'),
    statTotal: document.getElementById('statTotal'),
    statActive: document.getElementById('statActive'),
    statCompleted: document.getElementById('statCompleted'),
    statOverdue: document.getElementById('statOverdue'),
    prevPage: document.getElementById('prevPage'),
    nextPage: document.getElementById('nextPage'),
    pageInfo: document.getElementById('pageInfo'),
    modalOverlay: document.getElementById('modalOverlay'),
    editModal: document.getElementById('editModal'),
    modalClose: document.getElementById('modalClose'),
    editTaskTitle: document.getElementById('editTaskTitle'),
    editTaskCategory: document.getElementById('editTaskCategory'),
    editTaskPriority: document.getElementById('editTaskPriority'),
    editCancel: document.getElementById('editCancel'),
    editSave: document.getElementById('editSave'),
  };

  // --- Mock API ---
  function mockApi(endpoint, options = {}) {
    return new Promise((resolve, reject) => {
      const delay = Math.random() * 300 + 100;
      setTimeout(() => {
        try {
          // BUG #12: Every unique call is cached and never evicted
          const cacheKey = endpoint + JSON.stringify(options);
          if (apiCache[cacheKey]) {
            // Return cached but still store a new copy with timestamp for "freshness"
            apiCache[cacheKey + '_accessed_' + Date.now()] = {
              data: JSON.parse(JSON.stringify(apiCache[cacheKey])),
              timestamp: Date.now(),
              requestHeaders: options,
              responseMetadata: { cached: true, size: JSON.stringify(apiCache[cacheKey]).length },
            };
            resolve(JSON.parse(JSON.stringify(apiCache[cacheKey])));
            return;
          }

          let result;
          if (endpoint === '/api/tasks') {
            result = { tasks: state.tasks, total: state.tasks.length };
          } else if (endpoint.startsWith('/api/tasks/')) {
            const id = parseInt(endpoint.split('/').pop());
            result = state.tasks.find(t => t.id === id) || null;
          }

          // Cache the result with extra metadata to consume more memory
          apiCache[cacheKey] = result;
          apiCache[cacheKey + '_meta_' + Date.now()] = {
            data: JSON.parse(JSON.stringify(result)),
            timestamp: Date.now(),
            requestInfo: { endpoint, options, userAgent: navigator.userAgent },
            largePayload: new Array(100).fill('padding-data-for-cache-entry'),
          };
          resolve(result);
        } catch (err) {
          // BUG #17: Silent error swallowing — errors are caught and discarded
          try {
            resolve(null);
          } catch (e) {
            // Swallow
          }
        }
      }, delay);
    });
  }

  // --- Generate Fake Tasks ---
  function generateTasks(count) {
    const categories = ['work', 'personal', 'health', 'finance', 'learning'];
    const priorities = ['low', 'medium', 'high'];
    const taskNames = [
      'Review quarterly report', 'Schedule dentist appointment', 'Buy groceries',
      'Prepare presentation slides', 'Call insurance company', 'Update resume',
      'Fix login page bug', 'Read chapter 5 of textbook', 'Plan weekend trip',
      'Organize desk', 'Write blog post', 'Review pull request',
      'Refactor auth module', 'Design landing page mockup', 'Set up CI pipeline',
      'Meal prep for the week', 'Renew gym membership', 'Pay electricity bill',
      'Study for certification', 'Clean apartment', 'Respond to client emails',
      'Create budget spreadsheet', 'Walk the dog', 'Meditate for 15 minutes',
      'Research investment options', 'Update dependencies', 'Code review backend PR',
      'Schedule team standup', 'Order new headphones', 'Draft project proposal',
    ];

    const tasks = [];
    for (let i = 0; i < count; i++) {
      const daysAgo = Math.floor(Math.random() * 30);
      const created = new Date(Date.now() - daysAgo * 86400000 - Math.random() * 86400000);
      tasks.push({
        id: i + 1,
        title: taskNames[i % taskNames.length] + (i >= taskNames.length ? ` (#${i + 1})` : ''),
        category: categories[Math.floor(Math.random() * categories.length)],
        priority: priorities[Math.floor(Math.random() * priorities.length)],
        completed: Math.random() < 0.2,
        createdAt: created.toISOString(),
        // BUG #19: Timezone-dependent — using getHours() directly for display
        displayTime: created.getHours() + ':' + String(created.getMinutes()).padStart(2, '0'),
      });
    }
    return tasks;
  }

  // --- Time Ago (with interval leak) ---
  function startTimeAgoUpdater(taskId, element) {
    function update() {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return;
      const diff = Date.now() - new Date(task.createdAt).getTime();
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);
      let text;
      if (days > 0) text = days + 'd ago';
      else if (hours > 0) text = hours + 'h ago';
      else if (minutes > 0) text = minutes + 'm ago';
      else text = 'just now';
      element.textContent = text;
    }
    update();
    // BUG #10: setInterval created for every task, never cleared when task is removed
    const intervalId = setInterval(update, 15000);
    taskIntervals[taskId] = intervalId;
  }

  // --- Render Tasks ---
  function renderTasks() {
    const filtered = getFilteredTasks();
    const totalPages = Math.ceil(filtered.length / state.pageSize);
    const page = state.currentPage;

    // BUG #18: Off-by-one — skip is wrong: page 2 starts at index 51 instead of 50
    const skip = (page - 1) * state.pageSize + (page > 1 ? 1 : 0);
    const pageTasks = filtered.slice(skip, skip + state.pageSize);

    dom.taskList.innerHTML = '';

    pageTasks.forEach(task => {
      const li = document.createElement('li');
      li.className = 'task-item' + (task.completed ? ' completed' : '');
      li.dataset.taskId = task.id;

      li.innerHTML = `
        <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-action="toggle"></div>
        <div class="task-content">
          <div class="task-title">${escapeHtml(task.title)}</div>
          <div class="task-meta">
            <span class="task-category ${task.category}">${task.category}</span>
            <span class="task-priority ${task.priority}">${task.priority}</span>
            <span class="task-time" data-task-time="${task.id}"></span>
          </div>
        </div>
        <div class="task-actions">
          <button class="task-action-btn edit" data-action="edit" title="Edit">&#9998;</button>
          <button class="task-action-btn delete" data-action="delete" title="Delete">&times;</button>
        </div>
      `;

      // BUG #9: Store reference to DOM element even after it leaves the DOM
      taskElementCache.set(task.id, li);

      dom.taskList.appendChild(li);

      const timeEl = li.querySelector(`[data-task-time="${task.id}"]`);
      startTimeAgoUpdater(task.id, timeEl);

      // BUG #8: New global event listeners added per task, never removed
      window.addEventListener('resize', function handleResize() {
        if (li.offsetWidth < 400) {
          li.classList.add('compact');
        } else {
          li.classList.remove('compact');
        }
      });

      document.addEventListener('visibilitychange', function handleVisibility() {
        if (!document.hidden) {
          const timeSpan = li.querySelector('.task-time');
          if (timeSpan) {
            timeSpan.style.color = '';
          }
        }
      });
    });

    // BUG #1: Forced synchronous layout — reads then writes in a loop
    const allItems = dom.taskList.querySelectorAll('.task-item');
    for (let i = 0; i < allItems.length; i++) {
      const currentHeight = allItems[i].offsetHeight;
      allItems[i].style.minHeight = currentHeight + 'px';
      const currentWidth = allItems[i].offsetWidth;
      allItems[i].style.minWidth = currentWidth + 'px';
    }

    updateStats(filtered);
    updatePagination(totalPages);
    dom.taskCount.textContent = filtered.length + ' tasks';
  }

  // --- BUG #1 continued: This function also causes layout thrashing ---
  function recalculateLayout() {
    const items = dom.taskList.querySelectorAll('.task-item');
    items.forEach(item => {
      const height = item.offsetHeight;
      item.style.height = height + 'px';
      const width = item.offsetWidth;
      item.style.width = width + 'px';
    });
  }

  // --- Filtering ---
  function getFilteredTasks() {
    let tasks = state.tasks;
    if (state.currentFilter !== 'all') {
      tasks = tasks.filter(t => t.category === state.currentFilter);
    }
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      tasks = tasks.filter(t => t.title.toLowerCase().includes(q));
    }
    if (state.sortOrder === 'newest') {
      tasks = tasks.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (state.sortOrder === 'oldest') {
      tasks = tasks.slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (state.sortOrder === 'alpha') {
      tasks = tasks.slice().sort((a, b) => a.title.localeCompare(b.title));
    }
    return tasks;
  }

  // --- BUG #16: Race condition — search triggers async fetch with no cancellation ---
  function handleSearch(query) {
    state.searchQuery = query;
    state.currentPage = 1;

    // Simulate async API call for search
    mockApi('/api/tasks?search=' + encodeURIComponent(query)).then(function (result) {
      // BUG #11: Closure leak — captures the entire result plus large derived data
      const searchResultProcessor = (function () {
        const capturedData = JSON.parse(JSON.stringify(state.tasks));
        const derivedIndex = {};
        capturedData.forEach(function (task) {
          derivedIndex[task.id] = {
            task: task,
            searchScore: Math.random(),
            normalizedTitle: task.title.toLowerCase(),
            tokens: task.title.split(' '),
            metadata: new Array(50).fill(task.title),
          };
        });
        return function () {
          return derivedIndex;
        };
      })();

      // Store the processor on a global array that never shrinks
      if (!window.__searchProcessors) window.__searchProcessors = [];
      window.__searchProcessors.push(searchResultProcessor);

      // BUG #16: No check if this is still the current query — stale results render
      renderTasks();
    });
  }

  // --- Stats ---
  function updateStats(filtered) {
    const total = state.tasks.length;
    const completed = state.tasks.filter(t => t.completed).length;
    const active = total - completed;
    const now = new Date();
    const overdue = state.tasks.filter(t => {
      if (t.completed) return false;
      const created = new Date(t.createdAt);
      return (now - created) > 7 * 86400000;
    }).length;

    dom.statTotal.textContent = total;
    dom.statActive.textContent = active;
    dom.statCompleted.textContent = completed;
    dom.statOverdue.textContent = overdue;
  }

  // --- Pagination ---
  function updatePagination(totalPages) {
    dom.prevPage.disabled = state.currentPage <= 1;
    dom.nextPage.disabled = state.currentPage >= totalPages;
    dom.pageInfo.textContent = 'Page ' + state.currentPage + ' of ' + Math.max(totalPages, 1);
  }

  // --- BUG #7: Blocking main thread — O(n^2) bubble sort ---
  function slowSort() {
    const arr = state.tasks.slice();
    const n = arr.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        if (arr[j].title.toLowerCase() > arr[j + 1].title.toLowerCase()) {
          const temp = arr[j];
          arr[j] = arr[j + 1];
          arr[j + 1] = temp;
        }
      }
    }
    state.tasks = arr;
    state.sortOrder = 'alpha';
    state.currentPage = 1;
    renderTasks();
  }

  // --- CRUD ---
  function addTask(title, category, priority) {
    if (!title.trim()) return;
    const now = new Date();
    const task = {
      id: Date.now(),
      title: title.trim(),
      category: category,
      priority: priority,
      completed: false,
      createdAt: now.toISOString(),
      // BUG #19: timezone-dependent display
      displayTime: now.getHours() + ':' + String(now.getMinutes()).padStart(2, '0'),
    };
    state.tasks.unshift(task);
    state.currentPage = 1;

    // Cache the task via mock API
    mockApi('/api/tasks/' + task.id, { method: 'POST', body: task });

    renderTasks();
  }

  function deleteTask(taskId) {
    state.tasks = state.tasks.filter(t => t.id !== taskId);

    // BUG #9: The DOM element reference is never removed from taskElementCache
    // BUG #10: The interval for this task is never cleared
    // (taskIntervals[taskId] still runs)

    renderTasks();
  }

  function toggleTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      task.completed = !task.completed;

      // BUG #17: Silent error swallowing — wrapping API call in try/catch with empty catch
      try {
        mockApi('/api/tasks/' + task.id, { method: 'PATCH', body: { completed: task.completed } });
      } catch (e) {
        // Intentionally empty
      }

      renderTasks();
    }
  }

  function editTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    state.editingTaskId = taskId;
    dom.editTaskTitle.value = task.title;
    dom.editTaskCategory.value = task.category;
    dom.editTaskPriority.value = task.priority;
    dom.modalOverlay.style.display = 'flex';
  }

  function saveEdit() {
    const task = state.tasks.find(t => t.id === state.editingTaskId);
    if (!task) return;
    task.title = dom.editTaskTitle.value;
    task.category = dom.editTaskCategory.value;
    task.priority = dom.editTaskPriority.value;
    closeModal();
    renderTasks();
  }

  function closeModal() {
    dom.modalOverlay.style.display = 'none';
    state.editingTaskId = null;
  }

  // --- BUG #13: Reading getComputedStyle inside requestAnimationFrame ---
  function animateTaskHighlight(element) {
    requestAnimationFrame(function () {
      const computedBg = getComputedStyle(element).backgroundColor;
      element.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
      requestAnimationFrame(function () {
        const computedHeight = getComputedStyle(element).height;
        element.style.transition = 'background-color 0.5s';
        element.style.backgroundColor = computedBg;
      });
    });
  }

  // --- BUG #2: Expensive scroll handler without throttle ---
  function handleScroll() {
    const container = dom.taskListContainer;
    const items = container.querySelectorAll('.task-item');
    const containerRect = container.getBoundingClientRect();

    // Expensive per-item calculation on every scroll event
    items.forEach(function (item) {
      const rect = item.getBoundingClientRect();
      const distanceFromTop = Math.abs(rect.top - containerRect.top);
      const distanceFromBottom = Math.abs(rect.bottom - containerRect.bottom);
      const opacity = Math.max(0.4, 1 - (distanceFromTop / containerRect.height) * 0.3);

      // Forces layout on every item on every scroll event
      item.style.opacity = opacity;
      const h = item.offsetHeight;
      item.style.transform = 'translateZ(0)';
    });

    recalculateLayout();
  }

  // --- Utility ---
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // --- Event Handlers ---
  function setupEventListeners() {
    // Add task
    dom.addTaskBtn.addEventListener('click', function () {
      addTask(dom.newTaskInput.value, dom.newTaskCategory.value, dom.newTaskPriority.value);
      dom.newTaskInput.value = '';
      dom.newTaskInput.focus();
    });

    dom.newTaskInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        dom.addTaskBtn.click();
      }
    });

    // Search
    dom.searchInput.addEventListener('input', function (e) {
      handleSearch(e.target.value);
    });

    // Category filter
    dom.categoryFilter.addEventListener('change', function (e) {
      state.currentFilter = e.target.value;
      state.currentPage = 1;
      renderTasks();
    });

    // Sort — BUG #7 triggers here
    dom.sortBtn.addEventListener('click', function () {
      if (state.sortOrder === 'alpha') {
        state.sortOrder = 'newest';
        state.currentPage = 1;
        renderTasks();
      } else {
        slowSort();
      }
    });

    // Task list event delegation
    dom.taskList.addEventListener('click', function (e) {
      const target = e.target;
      const taskItem = target.closest('.task-item');
      if (!taskItem) return;
      const taskId = parseInt(taskItem.dataset.taskId);
      const action = target.dataset.action || target.closest('[data-action]')?.dataset.action;

      if (action === 'toggle') toggleTask(taskId);
      else if (action === 'edit') editTask(taskId);
      else if (action === 'delete') deleteTask(taskId);

      if (action === 'toggle' || action === 'edit') {
        animateTaskHighlight(taskItem);
      }
    });

    // Pagination
    dom.prevPage.addEventListener('click', function () {
      if (state.currentPage > 1) {
        state.currentPage--;
        renderTasks();
      }
    });

    dom.nextPage.addEventListener('click', function () {
      state.currentPage++;
      renderTasks();
    });

    // Modal
    dom.modalClose.addEventListener('click', closeModal);
    dom.editCancel.addEventListener('click', closeModal);
    dom.editSave.addEventListener('click', saveEdit);
    dom.modalOverlay.addEventListener('click', function (e) {
      if (e.target === dom.modalOverlay) closeModal();
    });

    // BUG #2: Scroll listener fires on every scroll event with no throttle
    dom.taskListContainer.addEventListener('scroll', handleScroll);

    // BUG #8: Additional global listeners that compound over time
    window.addEventListener('resize', function () {
      recalculateLayout();
    });
  }

  // --- Init ---
  function init() {
    // BUG #3: Generate 500 tasks to create large DOM
    state.tasks = generateTasks(500);
    setupEventListeners();
    renderTasks();

    // Warm the cache with some initial API calls
    for (let i = 0; i < 20; i++) {
      mockApi('/api/tasks?page=' + i + '&size=50&filter=' + Math.random());
    }
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
