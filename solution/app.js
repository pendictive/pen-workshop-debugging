// ============================================================
// TaskFlow — Smart Task Manager (SOLUTION)
// All 19 performance, memory, rendering, and logic bugs fixed.
// Each fix includes a teaching comment.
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

  /*
   * FIX #9: Removed the persistent taskElementCache Map.
   * WHY: The original code stored every rendered DOM element in a Map keyed by task ID.
   * When tasks were deleted, the DOM element was removed from the page but the Map
   * still held a reference to it, preventing garbage collection. These are called
   * "detached DOM nodes" — they exist in memory but are not part of the document.
   * WHAT: Simply don't cache DOM elements. If you need to reference a task's element,
   * query the DOM when needed (it's fast for elements currently on screen).
   */

  /*
   * FIX #12: Replaced unbounded cache with a size-limited FIFO cache.
   * WHY: The original apiCache object grew without limit. Every API call added entries
   * (including duplicate metadata entries with timestamps), consuming more and more
   * memory over time. After hundreds of API calls, the cache could hold megabytes of
   * redundant data.
   * WHAT: Implement a simple cache with a maximum size. When the cache is full, delete
   * the oldest entry before adding a new one. This is a basic FIFO (First-In-First-Out)
   * eviction strategy.
   */
  const API_CACHE_MAX_SIZE = 50;
  const apiCache = new Map();

  function cacheSet(key, value) {
    if (apiCache.size >= API_CACHE_MAX_SIZE) {
      // Delete the oldest entry (first key in insertion order)
      const oldestKey = apiCache.keys().next().value;
      apiCache.delete(oldestKey);
    }
    apiCache.set(key, { data: value, timestamp: Date.now() });
  }

  function cacheGet(key) {
    const entry = apiCache.get(key);
    if (!entry) return null;
    // Expire after 60 seconds
    if (Date.now() - entry.timestamp > 60000) {
      apiCache.delete(key);
      return null;
    }
    return entry.data;
  }

  /*
   * FIX #10: Track intervals properly and clear them on task removal.
   * WHY: The original code created a setInterval for every rendered task to update
   * "time ago" text, but never called clearInterval when tasks were deleted or when
   * the page re-rendered. With 500 tasks and re-renders, thousands of orphaned
   * intervals accumulated, each firing every 15 seconds and trying to update
   * elements that no longer existed.
   * WHAT: Store interval IDs in a Map, clear ALL intervals before each render,
   * and clear specific intervals when tasks are deleted.
   */
  const taskIntervals = new Map();

  function clearAllIntervals() {
    for (const [, intervalId] of taskIntervals) {
      clearInterval(intervalId);
    }
    taskIntervals.clear();
  }

  function clearTaskInterval(taskId) {
    if (taskIntervals.has(taskId)) {
      clearInterval(taskIntervals.get(taskId));
      taskIntervals.delete(taskId);
    }
  }

  /*
   * FIX #16: Use an AbortController to cancel stale search requests.
   * WHY: The original code fired an async API call on every keystroke during search.
   * If the user typed "meeting" quickly, 7 async requests were in flight. They could
   * resolve in any order, and a slow early response (for "m") could overwrite the
   * correct results (for "meeting"). This is a classic race condition.
   * WHAT: Store an AbortController. Before each new search, abort the previous one.
   * Check if the controller was aborted before rendering results.
   */
  let searchAbortController = null;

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
        /*
         * FIX #17 (partial): Proper error handling instead of silent swallowing.
         * WHY: The original code wrapped everything in try/catch with an empty catch
         * block. If the API logic threw an error, it was silently discarded and the
         * caller received null — making bugs invisible. You'd see incorrect behavior
         * but have no clue where the error originated.
         * WHAT: Let errors propagate naturally. In the catch, log the error with
         * context so developers can diagnose issues. Reject the promise so callers
         * know something went wrong.
         */
        try {
          const cacheKey = endpoint + JSON.stringify(options);
          const cached = cacheGet(cacheKey);
          if (cached) {
            resolve(JSON.parse(JSON.stringify(cached)));
            return;
          }

          let result;
          if (endpoint === '/api/tasks') {
            result = { tasks: state.tasks, total: state.tasks.length };
          } else if (endpoint.startsWith('/api/tasks/')) {
            const id = parseInt(endpoint.split('/').pop());
            result = state.tasks.find(t => t.id === id) || null;
          }

          cacheSet(cacheKey, result);
          resolve(result);
        } catch (err) {
          console.error('[mockApi] Error processing ' + endpoint + ':', err);
          reject(err);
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
        /*
         * FIX #19: Use locale-aware date formatting instead of raw getHours().
         * WHY: new Date().getHours() returns the hour in the LOCAL timezone of the
         * machine running the code. If a task was created at 23:00 UTC but the user
         * is in UTC+2, getHours() returns 1 (next day). This causes confusing time
         * displays that differ between users in different timezones.
         * WHAT: Use Intl.DateTimeFormat or toLocaleTimeString() which handle timezone
         * conversion and locale-specific formatting automatically.
         */
        displayTime: created.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      });
    }
    return tasks;
  }

  // --- Time Ago ---
  function startTimeAgoUpdater(taskId, element) {
    function update() {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) {
        clearTaskInterval(taskId);
        return;
      }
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
    const intervalId = setInterval(update, 15000);
    taskIntervals.set(taskId, intervalId);
  }

  // --- Render Tasks ---
  function renderTasks() {
    /*
     * FIX #10 (continued): Clear all intervals before re-rendering.
     * Each render creates new intervals, so we must clear the old ones first
     * to prevent accumulation.
     */
    clearAllIntervals();

    const filtered = getFilteredTasks();
    const totalPages = Math.ceil(filtered.length / state.pageSize);
    const page = state.currentPage;

    /*
     * FIX #18: Correct the pagination offset.
     * WHY: The original code was: skip = (page - 1) * pageSize + (page > 1 ? 1 : 0)
     * For page 1: skip = 0 (correct — shows items 0-49)
     * For page 2: skip = 50 + 1 = 51 (WRONG — skips item at index 50)
     * This means item #51 (index 50) would never appear in any page.
     * WHAT: The correct formula is simply (page - 1) * pageSize, with no extra offset.
     */
    const skip = (page - 1) * state.pageSize;
    const pageTasks = filtered.slice(skip, skip + state.pageSize);

    dom.taskList.innerHTML = '';

    /*
     * FIX #1: Batch DOM reads and writes to avoid layout thrashing.
     * WHY: The original code read offsetHeight then wrote style.height on each element
     * in a loop. Each write invalidates the layout, so the next read forces the browser
     * to recalculate layout synchronously. With 50 items, this causes 50 forced layouts
     * per render — a massive performance hit called "layout thrashing."
     * WHAT: Don't set min-height/min-width at all. Let CSS handle sizing naturally.
     * If you must read and write layout properties, batch all reads first, then all writes.
     */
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

      /*
       * FIX #9 (continued): Do not store DOM element references in a cache.
       * FIX #8: Do not add global event listeners per task.
       * WHY: The original code added window 'resize' and document 'visibilitychange'
       * listeners for EVERY task element. These listeners captured the task's DOM
       * element in their closure, creating a reference chain:
       *   window -> listener -> closure -> DOM element
       * Even after the task was deleted and the DOM element removed, the global
       * listener still existed and still held a reference to the removed element,
       * preventing garbage collection. With 500 tasks re-rendered multiple times,
       * thousands of leaked listeners accumulated.
       * WHAT: Use a single global resize handler (event delegation pattern) instead
       * of one per element. Or better yet, handle responsive layout with CSS
       * media queries instead of JavaScript resize listeners.
       */

      dom.taskList.appendChild(li);

      const timeEl = li.querySelector(`[data-task-time="${task.id}"]`);
      startTimeAgoUpdater(task.id, timeEl);
    });

    updateStats(filtered);
    updatePagination(totalPages);
    dom.taskCount.textContent = filtered.length + ' tasks';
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

  // --- Search ---
  function handleSearch(query) {
    state.searchQuery = query;
    state.currentPage = 1;

    // FIX #16: Abort any previous in-flight search request
    if (searchAbortController) {
      searchAbortController.abort();
    }
    searchAbortController = new AbortController();
    const signal = searchAbortController.signal;

    mockApi('/api/tasks?search=' + encodeURIComponent(query)).then(function (result) {
      /*
       * FIX #16 (continued): Check if this request was aborted before rendering.
       * If the user typed more characters since this request was sent, a newer
       * search is in progress and this result is stale — discard it.
       *
       * FIX #11: Removed the closure that captured large data arrays.
       * WHY: The original code created a "searchResultProcessor" function that
       * captured a full copy of all tasks plus a derived index with 50-element
       * arrays per task. These closures were pushed onto a global array that never
       * shrank. Each search keystroke added ~1MB+ of retained memory.
       * WHAT: Just render the results directly. Don't create unnecessary closures
       * that capture large datasets.
       */
      if (signal.aborted) return;
      renderTasks();
    }).catch(function (err) {
      if (signal.aborted) return;
      console.error('[search] Error:', err);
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

  /*
   * FIX #7: Replace the O(n^2) bubble sort with Array.prototype.sort().
   * WHY: The original code used a hand-written bubble sort with two nested loops,
   * giving O(n^2) time complexity. With 500 tasks, that's 250,000 comparisons.
   * Array.prototype.sort() uses an optimized algorithm (typically TimSort at
   * O(n log n)), which is ~10x faster for this size. The bubble sort ran on the
   * main thread and blocked the UI for several seconds — a "long task" visible
   * in the Performance panel.
   * WHAT: Use the built-in sort. For even larger datasets, you could offload
   * sorting to a Web Worker to keep the main thread free.
   */
  function sortAlphabetically() {
    state.tasks.sort((a, b) => a.title.localeCompare(b.title));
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
      // FIX #19: locale-aware time formatting
      displayTime: now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    };
    state.tasks.unshift(task);
    state.currentPage = 1;

    mockApi('/api/tasks/' + task.id, { method: 'POST', body: task }).catch(function (err) {
      console.error('[addTask] Failed to cache task:', err);
    });

    renderTasks();
  }

  function deleteTask(taskId) {
    state.tasks = state.tasks.filter(t => t.id !== taskId);

    /*
     * FIX #10 (continued): Clear the interval for the deleted task.
     * FIX #9 (continued): No element cache to leak — DOM elements are naturally
     * garbage collected when removed from the DOM and no JS references remain.
     */
    clearTaskInterval(taskId);

    renderTasks();
  }

  function toggleTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      task.completed = !task.completed;

      /*
       * FIX #17 (continued): Proper error handling with .catch().
       * WHY: The original code wrapped the API call in a synchronous try/catch,
       * which cannot catch errors from Promises (they're asynchronous). The try/catch
       * was useless AND had an empty catch body, so even synchronous errors would
       * be silently swallowed.
       * WHAT: Use .catch() on the Promise to handle async errors. Log them so
       * developers can see what went wrong in the Console.
       */
      mockApi('/api/tasks/' + task.id, { method: 'PATCH', body: { completed: task.completed } })
        .catch(function (err) {
          console.error('[toggleTask] Failed to update task ' + taskId + ':', err);
        });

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

  /*
   * FIX #13: Avoid reading getComputedStyle inside requestAnimationFrame.
   * WHY: getComputedStyle() inside a rAF callback forces the browser to
   * calculate styles synchronously before it can proceed with the frame.
   * This "forced reflow" adds latency to every animation frame.
   * WHAT: Use CSS classes to toggle visual states. The browser batches
   * class-based style changes efficiently. If you must read computed styles,
   * do it outside of rAF.
   */
  function animateTaskHighlight(element) {
    element.style.transition = 'background-color 0.15s ease-in';
    element.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
    setTimeout(function () {
      element.style.transition = 'background-color 0.4s ease-out';
      element.style.backgroundColor = '';
    }, 150);
  }

  /*
   * FIX #2: Throttle the scroll handler using requestAnimationFrame.
   * WHY: The original scroll handler ran expensive calculations (getBoundingClientRect
   * on every item, plus recalculateLayout) on EVERY scroll event. Scroll events can
   * fire 60+ times per second during smooth scrolling. Running heavy computation on
   * each one causes "jank" — the browser cannot complete the work within a 16ms frame
   * budget, resulting in dropped frames and stuttering.
   * WHAT: Use requestAnimationFrame to limit the handler to once per frame (at most
   * 60 times/second on a 60Hz display). Also removed the expensive per-item
   * recalculations entirely — use CSS opacity or IntersectionObserver instead.
   */
  let scrollRafId = null;

  function handleScroll() {
    if (scrollRafId) return;
    scrollRafId = requestAnimationFrame(function () {
      scrollRafId = null;
      // Lightweight scroll handling — no per-item layout calculations
      // If you need scroll-position-based effects, use IntersectionObserver instead.
    });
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

    // Sort — FIX #7: uses efficient built-in sort instead of bubble sort
    dom.sortBtn.addEventListener('click', function () {
      if (state.sortOrder === 'alpha') {
        state.sortOrder = 'newest';
        state.currentPage = 1;
        renderTasks();
      } else {
        sortAlphabetically();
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

    // FIX #2: Scroll listener now throttled via rAF
    dom.taskListContainer.addEventListener('scroll', handleScroll, { passive: true });

    /*
     * FIX #8: Single global resize handler using CSS or a single listener,
     * instead of one listener per task element.
     * In this solution, responsive layout is handled purely by CSS media queries
     * (see styles.css), so no JS resize handler is needed at all.
     */
  }

  // --- Init ---
  function init() {
    state.tasks = generateTasks(500);
    setupEventListeners();
    renderTasks();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
