// ui.js — All DOM rendering logic

import { State, emit } from "./state.js";
import { toggleTask, deleteTask, getTaskHistory } from "./firebase.js";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function timeLabel(t) {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

function untilLabel(until) {
  if (!until) return "";
  const d = new Date(until + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// time-independent tasks first, then by time ascending
function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (!a.timeOfDay && !b.timeOfDay) return 0;
    if (!a.timeOfDay) return -1;
    if (!b.timeOfDay) return 1;
    return a.timeOfDay.localeCompare(b.timeOfDay);
  });
}

function streakDots(history) {
  return history
    .map((v) => {
      if (v === true)  return `<span class="streak-dot done"  title="Completed">✓</span>`;
      if (v === false) return `<span class="streak-dot miss"  title="Missed">✕</span>`;
      return                  `<span class="streak-dot empty" title="No record">–</span>`;
    })
    .join("");
}

// ─── RENDER TASK LIST ─────────────────────────────────────────────────────────

export async function renderTasks(profile) {
  const container = document.getElementById("task-list");
  if (!container) return;

  const tasks = sortTasks(State.tasks[profile] || []);

  if (!tasks.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">✦</span>
        <p>No tasks yet. Add your first one.</p>
      </div>`;
    return;
  }

  // Fetch history for all tasks in parallel, use cache where available
  const histories = await Promise.all(
    tasks.map((t) =>
      State.taskHistory[t.id]
        ? Promise.resolve(State.taskHistory[t.id])
        : getTaskHistory(t.id, 5).then((h) => {
            State.taskHistory[t.id] = h;
            return h;
          })
    )
  );

  container.innerHTML = tasks
    .map((task, i) => {
      const tl = timeLabel(task.timeOfDay);
      const history = histories[i];
      const isDefault = task.isDefault === true;

      return `
    <div class="task-item ${task.done ? "done" : ""} ${!task.timeOfDay ? "time-independent" : ""}" data-id="${task.id}">
      <label class="task-check">
        <input type="checkbox" ${task.done ? "checked" : ""} data-id="${task.id}" />
        <span class="checkmark"></span>
      </label>

      <div class="task-body">
        <div class="task-top-row">
          <span class="task-name">${task.name}</span>
          ${isDefault ? `<span class="default-badge">default</span>` : ""}
          ${tl ? `<span class="task-time">${tl}</span>` : `<span class="task-time-indep">Time Independent</span>`}
        </div>
        ${task.description ? `<span class="task-desc">${task.description}</span>` : ""}
        <div class="task-meta-row">
          <div class="streak-row">${streakDots(history)}</div>
          ${task.until ? `<span class="until-badge">Until ${untilLabel(task.until)}</span>` : ""}
        </div>
      </div>

      <div class="task-actions">
        <button class="task-edit" data-id="${task.id}" title="Edit">✎</button>
        ${!isDefault ? `<button class="task-delete" data-id="${task.id}" title="Delete">✕</button>` : ""}
      </div>
    </div>`;
    })
    .join("");

  // ── Checkbox ──
  container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      const done = e.target.checked;
      await toggleTask(id, done);
      const task = State.tasks[profile].find((t) => t.id === id);
      if (task) {
        task.done = done;
        if (State.taskHistory[id]) State.taskHistory[id][0] = done;
      }
      await renderTasks(profile);
      emit("tasks-changed", profile);
    });
  });

  // ── Edit ──
  container.querySelectorAll(".task-edit").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      emit("open-edit-modal", e.currentTarget.dataset.id);
    });
  });

  // ── Delete (not shown for default tasks) ──
  container.querySelectorAll(".task-delete").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.currentTarget.dataset.id;
      if (!confirm("Delete this task?")) return;
      await deleteTask(id);
      State.tasks[profile] = State.tasks[profile].filter((t) => t.id !== id);
      delete State.taskHistory[id];
      await renderTasks(profile);
      emit("tasks-changed", profile);
    });
  });
}

// ─── RENDER STATS ─────────────────────────────────────────────────────────────

const CAT_QUOTES = [
  "CAT is a bunch of puzzles. Just gotta think out of the box.",
  "You just have to show up with a good attitude. You've beaten 90% already.",
  "Before looking for results, look for used rough sheets.",
  "Enjoy every question like you enjoy puzzles.",
  "Nothing rocket science in CAT. At least not for a daily chess player and a habituated puzzle solver like you. You got it.",
  "If this seems different, handover the question to the chess player in you.",
  "If this seems different, handover the question to the puzzle solver in you.",
  "If it was easy, everyone would do it.",
  "It's difficult. But It's also for us.",
  "Don't let the fear of the unknown stop you. Dive in, and you'll find your way.",
];

export function renderStats(profile) {
  const statsBox = document.getElementById("stats-box");
  if (!statsBox) return;

  if (profile === "534") {
    const { daysToCat, completionPercent } = State.stats["534"];
    const quote = CAT_QUOTES[Math.floor(Math.random() * CAT_QUOTES.length)];
    statsBox.innerHTML = `
      <div class="cat-banner">
        <div class="cat-target">
          <span class="cat-target-emoji">🎯</span>
          <span class="cat-target-text">Just need to get 15 marks in each section, i.e. 5 questions right in each subject!!</span>
        </div>
        <div class="cat-quote">"${quote}"</div>
      </div>
      <div class="stat-cards-row">
        <div class="stat-card">
          <span class="stat-label">Days till CAT</span>
          <span class="stat-value">${daysToCat}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Tasks done today</span>
          <span class="stat-value">${completionPercent}%</span>
        </div>
      </div>`;
  } else {
    const { gymStreak, completionPercent } = State.stats["515"];
    statsBox.innerHTML = `
      <div class="stat-card">
        <span class="stat-label">Gym streak</span>
        <span class="stat-value">${gymStreak} 🔥</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Tasks done today</span>
        <span class="stat-value">${completionPercent}%</span>
      </div>`;
  }
}

// ─── RENDER TOGGLE ────────────────────────────────────────────────────────────

export function renderToggle(profile) {
  document.querySelectorAll(".toggle-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.profile === profile);
  });
}