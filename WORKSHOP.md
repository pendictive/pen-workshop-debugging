# Workshop: Performance, Memory & DevTools Debugging

A hands-on guide to diagnosing and fixing performance bottlenecks, memory leaks, rendering issues, and tricky bugs using Chrome DevTools on a deliberately broken web application.

## Table of Contents

1. [Overview](#overview)
2. [Duration](#duration)
3. [Prerequisites](#prerequisites)
4. [What You'll Learn](#what-youll-learn)
5. [Files](#files)
6. [Getting Started](#getting-started)
7. [Part 1: Performance Profiling](#part-1----performance-profiling-60-min)
8. [Part 2: Memory Profiling](#part-2----memory-profiling-60-min)
9. [Part 3: Network & Async Debugging](#part-3----network--async-debugging-45-min)
10. [Part 4: Sources Panel Deep Dive](#part-4----sources-panel-deep-dive-45-min)
11. [Part 5: Rendering & Paint Debugging](#part-5----rendering--paint-debugging-30-min)
12. [Part 6: Re-audit & Reflection](#part-6----re-audit--reflection-15-min)
13. [Key Takeaways](#key-takeaways)
14. [Quick Reference](#quick-reference)
15. [What to Learn Next](#what-to-learn-next)

---

## Overview

**Goal:** Given a deliberately broken and slow web application, use Chrome DevTools to find and fix every performance, memory, and logic issue. Learn not just the fixes but WHY each issue degrades the user experience, and HOW to use the right DevTools panel to find it.

The application is "TaskFlow" — a polished-looking task manager single-page application built with vanilla JavaScript. It supports adding, editing, deleting, filtering, sorting, and paginating tasks. It looks professional on the surface. Under the hood, it is riddled with 19 performance bugs, memory leaks, rendering problems, and logic errors that are invisible until you use DevTools to find them.

## Duration

~4-5 hours (adjust pacing per section based on group experience level)

## Prerequisites

- Basic knowledge of HTML, CSS, and JavaScript (you can read and modify existing code)
- Google Chrome browser installed (version 100+)
- A code editor (VS Code recommended)
- No build tools, frameworks, or npm required — the app runs by opening `index.html`

## What You'll Learn

- **Performance panel:** Recording profiles, reading flame charts, identifying long tasks, call tree analysis, bottom-up analysis
- **Memory panel:** Taking heap snapshots, comparing snapshots, finding detached DOM nodes, allocation timelines, understanding retained size vs. shallow size
- **Network panel:** Inspecting requests, spotting race conditions, understanding async timing
- **Sources panel:** Breakpoints (line, conditional, DOM, event listener, logpoints), stepping through code, watch expressions, scope inspection, call stack reading
- **Rendering tab:** Paint flashing, layout shift regions, layer visualization
- **Lighthouse:** Running performance audits, interpreting scores, before/after comparison
- **Console API:** `console.time`, `console.table`, `console.group`, `console.assert`, `console.count`, `console.trace`
- **Key concepts:** Layout thrashing, jank, the rendering pipeline, garbage collection, detached DOM trees, race conditions, CSS containment, compositor layers

## Files

```
pen-workshop-debugging/
  WORKSHOP.md              -- This file. The complete workshop guide.
  starter/
    index.html             -- The broken/slow app. Open this in Chrome.
    styles.css             -- Styles (includes CSS-level performance issues)
    app.js                 -- JavaScript with performance bugs and memory leaks
  solution/
    index.html             -- The fixed, optimized app
    styles.css             -- Optimized styles with teaching comments
    app.js                 -- Fixed JavaScript with teaching comments
  .gitignore
```

- `starter/` contains 19 intentional issues. Students discover them using DevTools.
- `solution/` contains the fully fixed version. Every fix includes a comment explaining what the bug was, why it caused the problem, and what the fix does.

---

## Getting Started

### Step 1: Open the Starter App

Open `starter/index.html` in Google Chrome. You can do this by:
- Dragging the file onto a Chrome window, or
- Right-clicking the file and selecting "Open with > Google Chrome," or
- Running a local server: `python3 -m http.server 8000` and navigating to `http://localhost:8000/starter/`

### Step 2: First Impression (2 minutes)

Use the app for 2 minutes without opening DevTools. Try these actions:

1. Scroll through the task list
2. Add a few tasks using the input bar
3. Delete some tasks
4. Click the sort button (the three horizontal lines icon)
5. Type in the search box
6. Use the category filter dropdown
7. Navigate between pages

**Questions to consider:**
- Does scrolling feel smooth?
- Does the sort button feel responsive?
- Does anything feel slow or janky?
- Does the page info seem correct on page 2?

Write down what you notice. You should feel some sluggishness, especially when sorting and scrolling.

### Step 3: Open DevTools

Press `F12` or `Ctrl + Shift + I` (Windows/Linux) or `Cmd + Option + I` (macOS) to open Chrome DevTools.

You will use these panels during the workshop:

| Panel | What it shows |
|---|---|
| **Performance** | CPU usage over time, flame charts, long tasks, rendering pipeline |
| **Memory** | Heap snapshots, allocation timelines, memory growth |
| **Network** | HTTP requests, timing, responses |
| **Sources** | Code, breakpoints, stepping, watch expressions |
| **Console** | Logs, errors, interactive JavaScript execution |
| **Rendering** (in drawer) | Paint flashing, layout shifts, layer borders |
| **Lighthouse** | Automated audits with scores and recommendations |

To open the **Rendering** tab: press `Ctrl + Shift + P` (Command Menu), type "rendering," and select "Show Rendering."

---

## Part 1 -- Performance Profiling (60 min)

**Tools:** Performance panel, Lighthouse, Rendering tab

### Concept: The Rendering Pipeline

Every frame the browser displays goes through this pipeline:

```
JavaScript → Style → Layout → Paint → Composite
```

- **JavaScript:** Your code runs (event handlers, timers, etc.)
- **Style:** The browser calculates which CSS rules apply to which elements
- **Layout:** The browser calculates the position and size of every element
- **Paint:** The browser fills in pixels (text, colors, images, borders, shadows)
- **Composite:** The browser draws layers in the correct order, handling transforms and opacity

Performance problems happen when any stage takes too long (>16ms for 60fps) or when stages are triggered unnecessarily.

### Concept: Long Tasks

A "long task" is any task on the main thread that takes longer than **50ms**. During a long task, the browser cannot respond to user input — clicks, scrolls, and typing feel frozen. This is called **jank**.

### Concept: Layout Thrashing

Layout thrashing happens when JavaScript repeatedly reads a layout property (like `offsetHeight`) and then writes a style property (like `style.height`) in a loop. Each write invalidates the layout. Each subsequent read forces the browser to recalculate layout synchronously before it can return the value. With 50 elements in a loop, you get 50 forced synchronous layouts.

### Exercise 1.1: Run Lighthouse (10 min)

1. Open DevTools > **Lighthouse** tab
2. Check only **Performance** (uncheck Accessibility, Best Practices, SEO, PWA)
3. Select **Mobile** simulation
4. Click **Analyze page load**
5. **Record the score.** It should be low (expect 40-65 range)
6. Read through the diagnostics — pay attention to:
   - "Avoid an excessive DOM size"
   - "Avoid large layout shifts"
   - "Minimize main-thread work"
   - "Reduce JavaScript execution time"

Save this score. You will run Lighthouse again at the end to compare.

### Exercise 1.2: Record a Performance Profile (15 min)

1. Open DevTools > **Performance** tab
2. Click the **Record** button (circle icon)
3. While recording, do the following for ~5 seconds:
   - Scroll up and down in the task list
   - Click the sort button once
4. Click **Stop**

**Reading the flame chart:**

The flame chart shows every function that ran on the main thread over time. The x-axis is time, the y-axis is the call stack (deeper = called by the function above).

- **Red triangles** at the top indicate long tasks (>50ms)
- **Yellow bars** are JavaScript execution
- **Purple bars** are layout/style recalculation
- **Green bars** are paint operations

Look for:
- Large blocks of solid yellow — that is JavaScript blocking the main thread
- Purple bars labeled "Layout" that appear repeatedly in rapid succession — that is layout thrashing
- Any task exceeding 50ms (marked with red corners)

### Exercise 1.3: Find the Layout Thrashing (10 min)

In the flame chart, look for a cluster of small purple "Layout" bars interleaved with yellow JavaScript bars. Click on one of the yellow bars to see the function name.

**What you should find:** The `renderTasks` function (and `recalculateLayout`) contains a loop that reads `offsetHeight`/`offsetWidth` and then writes `style.minHeight`/`style.minWidth` for each task item. This is the classic layout thrashing pattern.

**The code (in `starter/app.js`):**
```javascript
const allItems = dom.taskList.querySelectorAll('.task-item');
for (let i = 0; i < allItems.length; i++) {
  const currentHeight = allItems[i].offsetHeight;     // READ  → forces layout
  allItems[i].style.minHeight = currentHeight + 'px'; // WRITE → invalidates layout
  const currentWidth = allItems[i].offsetWidth;        // READ  → forces layout again!
  allItems[i].style.minWidth = currentWidth + 'px';    // WRITE → invalidates again!
}
```

**The fix:** Remove this loop entirely. Let CSS handle element sizing naturally. If you must read and write layout properties, batch all reads first (into an array), then batch all writes:

```javascript
// Batch reads
const dimensions = [];
for (let i = 0; i < allItems.length; i++) {
  dimensions.push({
    height: allItems[i].offsetHeight,
    width: allItems[i].offsetWidth,
  });
}
// Batch writes
for (let i = 0; i < allItems.length; i++) {
  allItems[i].style.minHeight = dimensions[i].height + 'px';
  allItems[i].style.minWidth = dimensions[i].width + 'px';
}
```

Or better yet, use `requestAnimationFrame` to defer writes to the next frame.

### Exercise 1.4: Find the Expensive Scroll Handler (10 min)

1. Record a new Performance profile
2. This time, ONLY scroll inside the task list container for 3-4 seconds
3. Stop recording

Look at the flame chart during the scrolling period. You should see repeated yellow/purple blocks on every single scroll event.

**What you should find:** The `handleScroll` function runs on every scroll event with no throttle. It calls `getBoundingClientRect()` on every task item, writes to `style.opacity` and `style.transform`, reads `offsetHeight`, and then calls `recalculateLayout()` — all of which force layout recalculations on every scroll tick.

**The fix:** Throttle the scroll handler using `requestAnimationFrame`:

```javascript
let scrollRafId = null;
function handleScroll() {
  if (scrollRafId) return; // Already scheduled — skip
  scrollRafId = requestAnimationFrame(function () {
    scrollRafId = null;
    // Lightweight scroll handling here
  });
}

container.addEventListener('scroll', handleScroll, { passive: true });
```

The `{ passive: true }` option tells the browser the handler will not call `preventDefault()`, allowing it to scroll immediately without waiting for the handler to complete.

For scroll-position-dependent effects, consider using `IntersectionObserver` instead — it is designed for this purpose and runs off the main thread.

### Exercise 1.5: Find the Blocking Sort (5 min)

1. Record a Performance profile
2. Click the **Sort** button
3. Stop recording

You should see a single massive yellow block — a long task lasting several hundred milliseconds.

**What you should find:** The `slowSort` function implements an O(n^2) bubble sort instead of using the built-in `Array.prototype.sort()` (which uses TimSort at O(n log n)). With 500 tasks, bubble sort performs ~250,000 comparisons while TimSort performs ~4,500.

**The fix:** Replace the bubble sort with the built-in sort:

```javascript
function sortAlphabetically() {
  state.tasks.sort((a, b) => a.title.localeCompare(b.title));
  state.sortOrder = 'alpha';
  renderTasks();
}
```

For very large datasets (10,000+), offload sorting to a **Web Worker** to keep the main thread free:

```javascript
// In a Web Worker (sort-worker.js):
self.onmessage = function (e) {
  const sorted = e.data.sort((a, b) => a.title.localeCompare(b.title));
  self.postMessage(sorted);
};
```

### Exercise 1.6: Identify CSS Performance Issues (10 min)

Open `starter/styles.css` and look for these issues:

1. **`will-change` abuse (Bug #6):** Every `.task-item` has `will-change: transform, opacity, box-shadow, background-color`. This promotes every list item to its own compositor layer. With 50 items per page, that is 50 layers consuming GPU memory.

   **Fix:** Remove `will-change` from the base rule. Apply it only during interaction:
   ```css
   .task-item:hover { will-change: transform; }
   ```

2. **Continuous animation on all items (Bug #4):** The `subtlePulse` animation runs infinitely on every task item, even items scrolled off-screen. The browser must repaint each item every frame.

   **Fix:** Remove the `animation` property. If you want a hover effect, apply it only on `:hover`.

3. **Layout-triggering transitions (Bug #14):** Transitions on `padding-left`, `height`, and `width` trigger full layout recalculation on every frame of the transition.

   **Fix:** Transition only `transform` and `opacity` — these are handled by the compositor and skip layout and paint:
   ```css
   .task-item {
     transition: background-color 0.2s, transform 0.2s, opacity 0.2s;
   }
   .task-item:hover {
     transform: translateX(4px); /* instead of padding-left: 20px */
   }
   ```

4. **No CSS containment (Bug #15):** Without `contain`, changing one task item can trigger layout recalculation for the entire page.

   **Fix:** Add `contain: content` to each task item:
   ```css
   .task-item { contain: content; }
   ```

5. **Heavy SVG background (Bug #5):** The `body` has a large inline SVG `background-image` with an `feTurbulence` filter. This causes expensive paint operations whenever the background needs repainting.

   **Fix:** Replace with a simple CSS gradient:
   ```css
   body { background-image: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); }
   ```

---

## Part 2 -- Memory Profiling (60 min)

**Tools:** Memory panel (Heap Snapshots, Allocation Timeline)

### Concept: Garbage Collection

JavaScript automatically frees memory that is no longer reachable from the root (the `window` object). An object is garbage-collected when no references point to it. Memory leaks happen when objects that SHOULD be garbage-collected are still referenced somewhere — they accumulate over time and the application's memory footprint grows.

### Concept: Detached DOM Trees

A "detached DOM node" is a DOM element that has been removed from the document (it is no longer visible) but is still referenced by JavaScript. It cannot be garbage-collected because JavaScript still holds a reference. In the Memory panel, you can find these by searching for "Detached" in a heap snapshot.

### Concept: Heap Snapshot Terminology

| Term | Meaning |
|---|---|
| **Shallow Size** | Memory consumed by the object itself (its own properties) |
| **Retained Size** | Memory that would be freed if this object were garbage-collected (itself + everything it exclusively holds alive) |
| **Distance** | The shortest path from the GC root (window) to this object. Objects with large distance are deeply nested in reference chains. |

### Exercise 2.1: Take a Baseline Heap Snapshot (5 min)

1. Open DevTools > **Memory** tab
2. Select **Heap snapshot**
3. Click **Take snapshot**
4. Note the total memory size shown at the bottom

This is your baseline.

### Exercise 2.2: Find Detached DOM Nodes (15 min)

1. In the app, create 30 tasks by typing names and clicking "Add Task" (or use the Console: `for (let i = 0; i < 30; i++) document.getElementById('addTaskBtn').click();` after putting text in the input)
2. Delete all 30 tasks by clicking the X button on each one
3. Take a second heap snapshot
4. In the snapshot view, switch to **Comparison** mode and compare with Snapshot 1
5. In the class filter field at the top, type **Detached**

**What you should find:** Detached HTMLLIElement nodes. These are task `<li>` elements that were removed from the DOM but are still referenced by the `taskElementCache` Map in `app.js`.

**The code (in `starter/app.js`):**
```javascript
const taskElementCache = new Map();

// In renderTasks():
taskElementCache.set(task.id, li);  // Stores reference

// In deleteTask():
// taskElementCache is NEVER cleaned up!
```

**The fix:** Remove the `taskElementCache` entirely. There is no need to cache DOM elements — query the DOM when needed. If you must cache, clean up on deletion:

```javascript
function deleteTask(taskId) {
  taskElementCache.delete(taskId); // Remove the reference
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  renderTasks();
}
```

### Exercise 2.3: Find the Growing Cache (15 min)

1. Open the Console tab
2. Run this command to see the cache object size:
   ```javascript
   // Inspect the cache (it's inside an IIFE, but we can measure memory)
   ```
3. Go back to the Memory tab
4. Select **Allocation instrumentation on timeline** instead of Heap snapshot
5. Click **Start**
6. Use the app: search for various terms, change filters, click around for 30-60 seconds
7. Click **Stop**

Look at the allocation timeline. You should see a continuously growing baseline — memory allocated but never freed.

8. Take a new heap snapshot. Compare with your earlier snapshot.
9. Sort by **Retained Size** (descending)
10. Look for large `Object` or `Array` entries

**What you should find:** The `apiCache` object grows without limit. Every API call caches its response plus extra metadata, and entries are never evicted. The search closure leak (`window.__searchProcessors`) also accumulates large arrays.

**The code (in `starter/app.js`):**
```javascript
const apiCache = {};

// Every call adds entries — never deletes any
apiCache[cacheKey] = result;
apiCache[cacheKey + '_meta_' + Date.now()] = { /* large data */ };
```

**The fix:** Implement a size-limited cache with expiration:

```javascript
const API_CACHE_MAX_SIZE = 50;
const apiCache = new Map(); // Map preserves insertion order

function cacheSet(key, value) {
  if (apiCache.size >= API_CACHE_MAX_SIZE) {
    const oldestKey = apiCache.keys().next().value;
    apiCache.delete(oldestKey);
  }
  apiCache.set(key, { data: value, timestamp: Date.now() });
}

function cacheGet(key) {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > 60000) { // 60s expiry
    apiCache.delete(key);
    return null;
  }
  return entry.data;
}
```

### Exercise 2.4: Find Interval Leaks (10 min)

1. Take a heap snapshot
2. Add 20 tasks, then delete them all
3. Take another snapshot
4. In the Console, run:
   ```javascript
   // Count active timers (approximate method)
   let count = 0;
   const highestId = setTimeout(() => {}, 0);
   for (let i = 0; i < highestId; i++) {
     clearTimeout(i); // This clears both timeouts and intervals
   }
   console.log('Cleared up to timer ID:', highestId);
   ```
   **(Warning: This will clear ALL timers on the page. Only use this as a diagnostic.)**

**What you should find:** Each task creates a `setInterval` for updating "time ago" text. When tasks are deleted, the intervals are never cleared. They continue firing even though their target elements no longer exist.

**The code (in `starter/app.js`):**
```javascript
function startTimeAgoUpdater(taskId, element) {
  // ...
  const intervalId = setInterval(update, 15000);
  taskIntervals[taskId] = intervalId;
  // Intervals are NEVER cleared when tasks are deleted
}
```

**The fix:** Clear intervals when tasks are deleted and before re-rendering:

```javascript
function clearTaskInterval(taskId) {
  if (taskIntervals.has(taskId)) {
    clearInterval(taskIntervals.get(taskId));
    taskIntervals.delete(taskId);
  }
}

function deleteTask(taskId) {
  clearTaskInterval(taskId); // Clean up the interval
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  renderTasks();
}
```

### Exercise 2.5: Find the Event Listener Leak (10 min)

1. Open the **Performance monitor** (Ctrl+Shift+P > "Show Performance Monitor")
2. Watch the "JS event listeners" counter
3. Add 10 tasks — watch the listener count jump
4. Delete those 10 tasks — the listener count should go DOWN but does NOT

**What you should find:** Every time a task is rendered, new `resize` and `visibilitychange` listeners are added to `window` and `document`. When tasks are deleted and re-rendered, the old listeners remain (because they were added to global objects, not the task element). Over time, hundreds of orphaned listeners accumulate.

**The code (in `starter/app.js`):**
```javascript
// Inside the renderTasks() loop, for each task:
window.addEventListener('resize', function handleResize() {
  // References the task's li element in its closure
  if (li.offsetWidth < 400) { /* ... */ }
});

document.addEventListener('visibilitychange', function handleVisibility() {
  // Also references the task's li element
});
```

**The fix:** Use event delegation — one listener on the container handles all tasks. Or handle responsive layout with CSS media queries instead of JS:

```css
@media (max-width: 400px) {
  .task-item { /* compact styles */ }
}
```

### Exercise 2.6: Find the Closure Leak (5 min)

Look at the `handleSearch` function. Each search keystroke creates a `searchResultProcessor` closure that:
- Deep-copies the entire task array
- Creates a `derivedIndex` object with 50-element arrays per task
- Pushes the closure onto `window.__searchProcessors` (which never shrinks)

After typing a 10-character search query, 10 closures exist in memory, each holding a copy of the entire dataset.

**The fix:** Don't create unnecessary closures. Render results directly. If you need derived data, compute it on demand and let it be garbage-collected when the function returns.

---

## Part 3 -- Network & Async Debugging (45 min)

**Tools:** Network panel, Console API

### Exercise 3.1: Find the Race Condition (15 min)

1. Open DevTools > **Network** tab
2. Type slowly in the search box: `m` ... `e` ... `e` ... `t`
3. Watch the Network tab — you will see multiple requests queued

**What you should find:** Each keystroke triggers an async `mockApi` call. The responses come back in random order (due to random delay). The response for "m" might arrive AFTER the response for "meet", causing the display to show results for "m" instead of "meet".

You can verify this in the Console by adding logging:
```javascript
// Temporarily add to handleSearch:
console.log('Search sent:', query, 'at', Date.now());
// And in the .then callback:
console.log('Search received for:', query, 'at', Date.now());
```

**The fix:** Use `AbortController` to cancel stale requests:

```javascript
let searchAbortController = null;

function handleSearch(query) {
  if (searchAbortController) searchAbortController.abort();
  searchAbortController = new AbortController();
  const signal = searchAbortController.signal;

  mockApi('/api/tasks?search=' + query).then(function (result) {
    if (signal.aborted) return; // Stale — discard
    renderTasks();
  });
}
```

### Exercise 3.2: Use Console API for Measurement (10 min)

The Console API provides powerful debugging tools beyond `console.log`. Try these in the Console:

**`console.time` / `console.timeEnd` — measure how long something takes:**
```javascript
console.time('render');
// Trigger a render by toggling a task
console.timeEnd('render');
// Output: "render: 45.2ms"
```

**`console.table` — visualize data structures:**
```javascript
// View the first 5 tasks as a table
console.table(document.querySelectorAll('.task-item'), ['dataset', 'className']);
```

**`console.group` / `console.groupEnd` — organize output:**
```javascript
console.group('Task Stats');
console.log('Total:', document.querySelectorAll('.task-item').length);
console.log('Completed:', document.querySelectorAll('.task-item.completed').length);
console.groupEnd();
```

**`console.count` — count how many times something happens:**
```javascript
// Add temporarily to handleScroll:
console.count('scroll handler called');
// Then scroll — you'll see it fires dozens of times per second
```

**`console.trace` — show the call stack:**
```javascript
// Add temporarily to renderTasks:
console.trace('renderTasks called from:');
```

**`console.assert` — log only when a condition is false:**
```javascript
console.assert(state.currentPage >= 1, 'Page number should be >= 1, got:', state.currentPage);
```

### Exercise 3.3: Find the Silent Error Swallowing (10 min)

1. Open DevTools > **Sources** tab
2. Click the **Pause on exceptions** button (the pause icon with the octagon) in the top-right of the Sources panel
3. Check **Pause on caught exceptions** (the checkbox that appears)
4. Use the app — toggle some tasks, trigger some API calls

**What you should find:** The `mockApi` function has a try/catch with an empty catch block. Errors are caught and silently discarded:

```javascript
} catch (err) {
  try {
    resolve(null);
  } catch (e) {
    // Swallow — nothing logged, nothing reported
  }
}
```

Also, the `toggleTask` function wraps an async call in a synchronous try/catch, which cannot catch Promise rejections:

```javascript
try {
  mockApi('/api/tasks/' + task.id, { method: 'PATCH', body: { ... } });
} catch (e) {
  // This NEVER catches Promise rejections — they are async
}
```

**The fix:** Log errors with context. Use `.catch()` for Promises:

```javascript
// In mockApi:
} catch (err) {
  console.error('[mockApi] Error processing', endpoint, ':', err);
  reject(err);
}

// In toggleTask:
mockApi('/api/tasks/' + task.id, { method: 'PATCH', body: { completed: task.completed } })
  .catch(err => console.error('[toggleTask] Failed:', err));
```

### Exercise 3.4: Find the Pagination Off-by-One (10 min)

1. Look at the task list on page 1 — note the last task title
2. Click "Next" to go to page 2 — note the first task title
3. Go back to page 1 — is the sequence continuous?

**What you should find:** Page 2 skips one item. The first item on page 2 should immediately follow the last item on page 1, but one task is missing.

**The code:**
```javascript
// BUG: Extra offset on pages > 1
const skip = (page - 1) * state.pageSize + (page > 1 ? 1 : 0);
```

For page 1: `skip = 0` (correct)
For page 2: `skip = 50 + 1 = 51` (WRONG — item at index 50 is skipped)

**The fix:**
```javascript
const skip = (page - 1) * state.pageSize;
```

### Exercise 3.5: Find the Timezone Bug

Look at the time display on tasks. The time shown uses `getHours()` and `getMinutes()` directly from the `Date` object, which returns local time based on the machine's timezone setting.

**The code:**
```javascript
displayTime: created.getHours() + ':' + String(created.getMinutes()).padStart(2, '0'),
```

This produces "9:05" instead of "09:05" for morning times (no leading zero on hours). More importantly, it produces different results depending on the user's timezone.

**The fix:** Use `Intl.DateTimeFormat` or `toLocaleTimeString`:

```javascript
displayTime: created.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
```

---

## Part 4 -- Sources Panel Deep Dive (45 min)

**Tools:** Sources panel, breakpoints, watch expressions

### Exercise 4.1: Set a Regular Breakpoint (5 min)

1. Open DevTools > **Sources** tab
2. In the file tree on the left, find `app.js`
3. Find the `addTask` function
4. Click on the line number next to the first line inside the function to set a breakpoint (a blue marker appears)
5. Now go to the app and add a task
6. Execution pauses at your breakpoint

**While paused, explore:**
- **Scope panel** (right side): Shows all variables in scope — local variables, closure variables, and global scope
- **Call Stack panel**: Shows the chain of function calls that led here
- **Step controls**: Step Over (F10), Step Into (F11), Step Out (Shift+F11), Resume (F8)

### Exercise 4.2: Set a Conditional Breakpoint (5 min)

1. Right-click on a line number inside the `renderTasks` loop (where tasks are being iterated)
2. Select "Add conditional breakpoint"
3. Type: `task.id > 100 && task.priority === 'high'`
4. Press Enter
5. Trigger a render — the breakpoint only activates when the condition is true

Conditional breakpoints are invaluable for debugging issues that only happen with specific data.

### Exercise 4.3: Use DOM Breakpoints (10 min)

1. Open DevTools > **Elements** tab
2. Find the `<ul id="taskList">` element
3. Right-click it and select **Break on > subtree modifications**
4. Now add or delete a task

**What happens:** Execution pauses whenever the task list's children change. The Call Stack shows you exactly which function modified the DOM. This is useful when you do not know which code path is updating a particular element.

**Types of DOM breakpoints:**
- **Subtree modifications**: Pauses when children are added/removed
- **Attribute modifications**: Pauses when an attribute changes (class, style, data-*, etc.)
- **Node removal**: Pauses when this specific element is removed

### Exercise 4.4: Use Event Listener Breakpoints (5 min)

1. Open DevTools > **Sources** tab
2. In the right panel, expand **Event Listener Breakpoints**
3. Expand **Mouse** and check **click**
4. Click anywhere in the app
5. The debugger pauses on the click handler

This helps you discover which code handles a specific user interaction, especially in unfamiliar codebases.

### Exercise 4.5: Use Watch Expressions (5 min)

1. In the Sources panel, find the **Watch** section in the right sidebar
2. Click the **+** button to add a watch expression
3. Type: `state.tasks.length`
4. Add another: `state.currentPage`
5. Add another: `state.searchQuery`

These expressions are evaluated every time execution pauses (at a breakpoint). They let you monitor state changes as you step through code.

### Exercise 4.6: Use Logpoints (10 min)

Logpoints let you log messages without modifying your source code.

1. Right-click on a line number in the `renderTasks` function
2. Select **Add logpoint**
3. Type: `'Rendering', filtered.length, 'tasks on page', state.currentPage`
4. Press Enter (an orange marker appears)
5. Use the app — log messages appear in the Console every time that line executes

Logpoints are better than adding `console.log` because:
- You don't modify source code
- You can add/remove them instantly
- They work on production code without redeployment

### Exercise 4.7: Blackbox Scripts (5 min)

If you are stepping through code and keep landing in library/framework code you don't care about:

1. Right-click on a file in the Sources panel
2. Select **Add script to ignore list** (formerly "Blackbox script")
3. The debugger will now skip over that file when stepping

---

## Part 5 -- Rendering & Paint Debugging (30 min)

**Tools:** Rendering tab, Layers panel, Performance monitor

### Concept: Compositor Layers

The browser splits the page into layers that can be composited independently. Some CSS properties (`transform`, `opacity`) can be animated entirely by the compositor thread without involving the main thread — these are "cheap" animations. Other properties (`width`, `height`, `top`, `left`, `padding`, `margin`) require layout recalculation — these are "expensive."

### Concept: The `contain` CSS Property

The `contain` property tells the browser that an element's internals are independent from the rest of the page:

- `contain: layout` — changes inside won't affect outside layout
- `contain: paint` — nothing will paint outside the element's bounds
- `contain: size` — the element's size is independent of its contents
- `contain: content` — shorthand for `layout paint` (most useful general-purpose value)

### Exercise 5.1: Enable Paint Flashing (10 min)

1. Open the Rendering tab (Ctrl+Shift+P > "Show Rendering")
2. Check **Paint flashing**
3. Scroll the task list, hover over items, add/delete tasks

**What you should see:** Green rectangles flash wherever the browser repaints. In the buggy version, you should see excessive repainting — large areas flash green even when only a small change occurred.

After applying CSS containment (`contain: content` on `.task-item`), the green flashes should be limited to individual task items, not the entire list.

### Exercise 5.2: Enable Layout Shift Regions (5 min)

1. In the Rendering tab, check **Layout shift regions**
2. Interact with the app — add tasks, scroll, hover

Blue rectangles flash where layout shifts occur. Layout shifts are disorienting for users and hurt the Cumulative Layout Shift (CLS) Core Web Vital metric.

### Exercise 5.3: Open the Layers Panel (10 min)

1. Press Ctrl+Shift+P and type "Show Layers"
2. The Layers panel shows a 3D visualization of all compositor layers

**What you should see in the buggy version:** Dozens of individual layers — one for each task item (due to `will-change: transform` on every `.task-item`). Each layer consumes GPU memory.

**After the fix (removing `will-change` from the base rule):** Far fewer layers. Only elements that actually need compositing (the sticky header, the modal) have their own layers.

3. Click on individual layers to see:
   - **Size**: The pixel dimensions of the layer
   - **Memory estimate**: GPU memory consumed
   - **Compositing reasons**: Why this element got its own layer

### Exercise 5.4: Use the Performance Monitor (5 min)

1. Open the Performance monitor (Ctrl+Shift+P > "Show Performance Monitor")
2. Watch these real-time metrics while using the app:
   - **CPU usage**: Should be low when idle
   - **JS heap size**: Should be stable, not continuously growing
   - **DOM Nodes**: Should increase when adding tasks, decrease when deleting
   - **JS event listeners**: Should not grow indefinitely
   - **Layouts / sec**: Should be low, spikes indicate layout thrashing
   - **Style recalcs / sec**: Should be low

The Performance Monitor gives you a real-time overview of the app's health.

---

## Part 6 -- Re-audit & Reflection (15 min)

### Exercise 6.1: Run Lighthouse Again

1. Apply all the fixes from the solution (or open `solution/index.html`)
2. Run Lighthouse Performance audit again with the same settings as Part 1
3. Compare the scores

**Expected improvement:** The score should jump from the 40-65 range to 85-95+.

### Exercise 6.2: Take a Final Heap Snapshot

1. Use the fixed app for 1-2 minutes — add tasks, delete them, search, filter
2. Take a heap snapshot
3. Compare with your earliest snapshot

Memory should be stable — no continuously growing caches, no detached DOM nodes, no orphaned intervals.

### Exercise 6.3: Discussion

Consider these questions:

1. Which bugs would you have found without DevTools? (Probably the slow sort and maybe the pagination bug.)
2. Which bugs were completely invisible without profiling tools? (Memory leaks, layout thrashing, event listener accumulation.)
3. Which DevTools panel was most useful to you?
4. How would you prevent these bugs in a real project? (Code review checklists, performance budgets, automated Lighthouse in CI.)

---

## Key Takeaways

1. **Layout thrashing is the #1 performance killer in DOM-heavy apps.** Never read a layout property and then write a style property in a loop. Batch reads and writes separately, or use `requestAnimationFrame`.

2. **Always throttle scroll and resize handlers.** Use `requestAnimationFrame`, `IntersectionObserver`, or a throttle utility. Add `{ passive: true }` when you do not call `preventDefault()`.

3. **Memory leaks are invisible without the Memory panel.** They do not cause errors or console warnings. The app just gets slower over time. Take heap snapshots before and after operations to find them.

4. **The three most common memory leak patterns are:** event listeners on global objects that reference removed DOM elements, setInterval/setTimeout that are never cleared, and caches/arrays that grow without bounds.

5. **`will-change` is a hint, not a performance cheat code.** Applying it to hundreds of elements creates hundreds of compositor layers and wastes GPU memory. Use it sparingly, on interaction, and remove it after.

6. **Only `transform` and `opacity` are "cheap" to animate.** They skip Layout and Paint. All other properties (width, height, top, left, margin, padding, box-shadow) trigger expensive recalculations. Use `transform: translateX()` instead of `left` or `padding-left`.

7. **CSS `contain: content` is a free performance win for list items.** It tells the browser that changes inside an element will not affect the rest of the page, limiting the scope of layout/paint recalculations.

8. **Race conditions in async code are found by looking at timing, not errors.** Use `AbortController` to cancel stale requests. Always check if the result is still relevant before rendering it.

9. **Empty `catch` blocks are a debugging nightmare.** Always log errors with context. Use `.catch()` on Promises — synchronous try/catch cannot catch async rejections.

10. **Lighthouse is your starting point, not your finish line.** It catches many issues automatically, but memory leaks, race conditions, and subtle logic bugs require hands-on profiling with the Performance and Memory panels.

---

## Quick Reference

### DevTools Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `F12` or `Ctrl + Shift + I` | Open/close DevTools |
| `Ctrl + Shift + J` | Open Console directly |
| `Ctrl + Shift + C` | Inspect element mode |
| `Ctrl + Shift + P` | Command menu (search any DevTools feature) |
| `Ctrl + [` / `Ctrl + ]` | Switch DevTools panels |
| `F8` | Resume execution (when paused at breakpoint) |
| `F10` | Step over |
| `F11` | Step into |
| `Shift + F11` | Step out |
| `Ctrl + F8` | Deactivate all breakpoints |
| `Ctrl + \` | Pause on next statement |

### Console API Cheat Sheet

| Method | Purpose | Example |
|---|---|---|
| `console.log()` | General output | `console.log('value:', x)` |
| `console.error()` | Log errors (red, with stack trace) | `console.error('Failed:', err)` |
| `console.warn()` | Log warnings (yellow) | `console.warn('Deprecated')` |
| `console.table()` | Display data as a table | `console.table(tasks)` |
| `console.time()` | Start a timer | `console.time('render')` |
| `console.timeEnd()` | Stop a timer and print elapsed time | `console.timeEnd('render')` |
| `console.group()` | Start a collapsible group | `console.group('Details')` |
| `console.groupEnd()` | End a group | `console.groupEnd()` |
| `console.count()` | Count how many times called | `console.count('click')` |
| `console.trace()` | Print the call stack | `console.trace('called from')` |
| `console.assert()` | Log only if condition is false | `console.assert(x > 0, 'x is not positive')` |
| `console.dir()` | Display object properties | `console.dir(element)` |
| `console.clear()` | Clear the console | `console.clear()` |

### CSS Performance Properties

| Property | Effect |
|---|---|
| `will-change: transform` | Hints to browser to prepare a compositor layer (use sparingly) |
| `contain: content` | Isolates element layout/paint from the rest of the page |
| `contain: strict` | Full isolation including size (element must have explicit dimensions) |
| `transform: translateZ(0)` | Old hack to force compositor layer (use `will-change` instead) |
| `content-visibility: auto` | Skips rendering for off-screen elements (virtual scrolling alternative) |

### Properties That Trigger Layout (Expensive to Animate)

`width`, `height`, `top`, `right`, `bottom`, `left`, `margin`, `padding`, `border-width`, `font-size`, `display`, `position`, `float`

### Properties That Only Trigger Composite (Cheap to Animate)

`transform`, `opacity`

### Common Memory Leak Patterns

| Pattern | Symptom | Fix |
|---|---|---|
| Event listeners on global objects | Listener count grows continuously | Use event delegation or remove listeners on cleanup |
| Detached DOM nodes | Elements removed from page but retained in memory | Null out references after DOM removal |
| Uncleared intervals/timeouts | Timer IDs accumulate | Store IDs, clear on cleanup |
| Closures capturing large scope | Heap grows on repeated function calls | Avoid capturing unnecessary variables |
| Unbounded caches/arrays | Object size grows without limit | Add max size, LRU eviction, or TTL expiration |

---

## What to Learn Next

- **Web Workers** — Offload CPU-intensive work (sorting, data processing) to a background thread so the main thread stays responsive
- **Service Workers** — Cache assets and API responses for offline support and faster repeat visits
- **Performance Observer API** — Programmatically observe Long Tasks, Layout Shifts, Largest Contentful Paint, and other performance metrics in production
- **Core Web Vitals** — Google's key user experience metrics:
  - **LCP** (Largest Contentful Paint): How fast the main content loads
  - **INP** (Interaction to Next Paint): How responsive the page is to user input
  - **CLS** (Cumulative Layout Shift): How visually stable the page is
- **Chrome DevTools Recorder** — Record and replay user flows, measure performance over multi-step interactions, and export as Puppeteer scripts
- **`content-visibility: auto`** — A CSS property that skips rendering for off-screen content, providing virtual-scrolling-like performance without JavaScript
- **Intersection Observer** — Efficiently detect when elements enter/leave the viewport, replacing scroll-based visibility checks
- **`requestIdleCallback`** — Schedule non-urgent work during browser idle time
