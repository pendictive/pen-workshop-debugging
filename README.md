# Workshop: Performance, Memory & DevTools Debugging

A hands-on workshop for frontend juniors to master Chrome DevTools by diagnosing and fixing real performance bottlenecks, memory leaks, and tricky bugs in a deliberately broken web application.

## What You'll Do

You'll receive **"TaskFlow"** — a polished-looking Task Manager app that works correctly on the surface but is riddled with **19 hidden performance and memory issues**. Using Chrome DevTools, you'll find every issue, understand why it happens, and fix it.

## What You'll Learn

- **Performance Panel** — Reading flame charts, identifying long tasks, finding layout thrashing
- **Memory Panel** — Heap snapshots, allocation timelines, finding detached DOM nodes and event listener leaks
- **Network Panel** — Diagnosing race conditions, inspecting request waterfalls
- **Sources Panel** — Breakpoints, conditional breakpoints, logpoints, DOM breakpoints, watch expressions
- **Rendering Tab** — Paint flashing, layout shift detection, layer inspection
- **Console API** — `console.time`, `console.table`, `console.group`, `console.trace`, `console.assert`
- **Lighthouse** — Performance auditing and before/after comparison

## The 19 Hidden Issues

| Category | Count | Examples |
|----------|-------|---------|
| Performance | 7 | Layout thrashing, scroll jank, blocking sort, will-change abuse |
| Memory | 5 | Event listener leaks, detached DOM, interval leaks, closure leaks, unbounded cache |
| Rendering | 3 | getComputedStyle in rAF, layout-triggering transitions, no CSS containment |
| Tricky Bugs | 4 | Race conditions, silent error swallowing, off-by-one pagination, timezone bugs |

## Prerequisites

- Basic HTML, CSS, and JavaScript knowledge
- **Chrome browser** (DevTools features are Chrome-specific)
- A code editor

## Getting Started

1. Clone this repo:
   ```bash
   git clone https://github.com/pendictive/pen-workshop-debugging.git
   cd pen-workshop-debugging
   ```

2. Open `starter/index.html` in Chrome.

3. **Use the app for 2 minutes.** Add tasks, scroll around, delete items, use search and sort. Notice anything slow?

4. Open **[WORKSHOP.md](WORKSHOP.md)** and follow the guide to systematically find and fix every issue.

## Duration

~4-5 hours

## Repo Structure

```
├── WORKSHOP.md          ← Start here — the full workshop guide
├── starter/
│   ├── index.html       ← The broken app (open this in Chrome)
│   ├── styles.css       ← Styles with CSS performance issues
│   └── app.js           ← JS with performance bugs and memory leaks
└── solution/
    ├── index.html       ← The fixed, optimized app
    ├── styles.css       ← Optimized styles
    └── app.js           ← Fixed JS with teaching comments
```

## Workshop Parts

| Part | Duration | Focus | DevTools Panel |
|------|----------|-------|----------------|
| 1 | 60 min | Performance Profiling | Performance, Lighthouse |
| 2 | 60 min | Memory Profiling | Memory (heap snapshots) |
| 3 | 45 min | Network & Async Debugging | Network, Console |
| 4 | 45 min | Sources Deep Dive | Sources (breakpoints) |
| 5 | 30 min | Rendering & Paint | Rendering, Layers |
| 6 | 15 min | Re-audit & Reflection | Lighthouse (comparison) |

## Final Solution

Open `solution/index.html` to see the fully optimized version. Every fix has a teaching comment explaining what the bug was, why it caused the problem, and how the fix works.

> No build step or server needed — just open the HTML files in Chrome.
