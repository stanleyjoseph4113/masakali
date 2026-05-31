// state.js — Central app state manager

// ─── DAYS TILL NOV 29 2026 ────────────────────────────────────────────────────
function daysUntilCat() {
  const target = new Date("2026-11-29T00:00:00");
  const today  = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = target - today;
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export const State = {
  currentProfile: "534",
  tasks: {
    "515": [],
    "534": [],
  },
  stats: {
    "515": { gymStreak: 0, completionPercent: 0 },
    "534": { daysToCat: daysUntilCat(), completionPercent: 0 },
  },
  taskHistory: {},
  editingTaskId: null,
};

// ─── TINY EVENT BUS ───────────────────────────────────────────────────────────
const listeners = {};

export function on(event, fn) {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(fn);
}

export function emit(event, data) {
  (listeners[event] || []).forEach((fn) => fn(data));
}