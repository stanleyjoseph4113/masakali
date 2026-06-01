// app.js — Entry point: auth, routing, event wiring

import { State, emit, on } from "./state.js";
import {
  getTasksByProfile,
  getCompletionPercent,
  getGymStreak,
  addTask,
  updateTask,
  seedDefaultTasks,
} from "./firebase.js";
import { renderTasks, renderStats, renderToggle } from "./ui.js";

// ─── PIN ──────────────────────────────────────────────────────────────────────
const VALID_PINS = { "1534": true };

// ─── AUTH ─────────────────────────────────────────────────────────────────────
function initAuth() {
  const screen   = document.getElementById("auth-screen");
  const appEl    = document.getElementById("app-screen");
  const pinInput = document.getElementById("pin-input");
  const pinForm  = document.getElementById("pin-form");
  const pinError = document.getElementById("pin-error");

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = pinInput.value.trim();
    if (VALID_PINS[val]) {
      sessionStorage.setItem("masakali_auth", "1");
      screen.classList.add("hidden");
      appEl.classList.remove("hidden");
      loadProfile(State.currentProfile);
    } else {
      pinError.textContent = "Wrong PIN. Try again.";
      pinInput.value = "";
      pinInput.focus();
      pinInput.classList.add("shake");
      setTimeout(() => pinInput.classList.remove("shake"), 400);
    }
  });

  pinInput.addEventListener("input", () => { pinError.textContent = ""; });
}

// ─── PROFILE LOADING ──────────────────────────────────────────────────────────
async function loadProfile(profile) {
  State.currentProfile = profile;
  document.body.dataset.profile = profile;
  renderToggle(profile);
  renderStats(profile);

  const listEl = document.getElementById("task-list");
  listEl.innerHTML = `<div class="loading-pulse"><span></span><span></span><span></span></div>`;

  try {
    if (profile === "515") await seedDefaultTasks();

    State.tasks[profile] = await getTasksByProfile(profile);
    State.stats[profile].completionPercent = await getCompletionPercent(profile);

    if (profile === "515") {
      State.stats["515"].gymStreak = await getGymStreak();
    }

    renderStats(profile);
    await renderTasks(profile);
  } catch (err) {
    console.error("Failed to load tasks:", err);
    listEl.innerHTML = `<div class="empty-state"><p>⚠ Could not connect to Firebase. Check your config.</p></div>`;
  }
}

// ─── TOGGLE ───────────────────────────────────────────────────────────────────
function initToggle() {
  document.querySelectorAll(".toggle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const profile = btn.dataset.profile;
      if (profile !== State.currentProfile) loadProfile(profile);
    });
  });
}

// ─── MODAL HELPERS ────────────────────────────────────────────────────────────
function getFormValues() {
  const name        = document.getElementById("task-name").value.trim();
  const description = document.getElementById("task-desc").value.trim();
  const isTimeIndep = document.getElementById("time-independent").checked;
  const timeOfDay   = isTimeIndep ? null : (document.getElementById("task-time").value || null);
  const until       = document.getElementById("task-until").value || null;
  return { name, description, timeOfDay, until };
}

function fillForm(task) {
  document.getElementById("task-name").value  = task.name || "";
  document.getElementById("task-desc").value  = task.description || "";
  document.getElementById("task-until").value = task.until || "";
  const isTimeIndep = !task.timeOfDay;
  document.getElementById("time-independent").checked = isTimeIndep;
  document.getElementById("time-field").style.display = isTimeIndep ? "none" : "flex";
  document.getElementById("task-time").value = task.timeOfDay || "";
}

function resetForm() {
  document.getElementById("task-form").reset();
  document.getElementById("time-field").style.display = "flex";
  State.editingTaskId = null;
}

function openModal(title = "New Task") {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-submit").textContent = title === "Edit Task" ? "Save Changes" : "Add Task";
  document.getElementById("task-modal").classList.remove("hidden");
  document.getElementById("task-modal").classList.add("visible");
  document.getElementById("task-name").focus();
}

function closeModal() {
  document.getElementById("task-modal").classList.remove("visible");
  document.getElementById("task-modal").classList.add("hidden");
  resetForm();
}

// ─── MODAL INIT ───────────────────────────────────────────────────────────────
function initModal() {
  const openBtn   = document.getElementById("add-task-btn");
  const modal     = document.getElementById("task-modal");
  const closeBtn  = document.getElementById("modal-close");
  const form      = document.getElementById("task-form");
  const timeIndep = document.getElementById("time-independent");
  const timeField = document.getElementById("time-field");

  openBtn.addEventListener("click", () => {
    State.editingTaskId = null;
    resetForm();
    openModal("New Task");
  });

  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

  timeIndep.addEventListener("change", () => {
    timeField.style.display = timeIndep.checked ? "none" : "flex";
  });

  on("open-edit-modal", (taskId) => {
    const task = State.tasks[State.currentProfile].find((t) => t.id === taskId);
    if (!task) return;
    State.editingTaskId = taskId;
    fillForm(task);
    openModal("Edit Task");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving…";

    const { name, description, timeOfDay, until } = getFormValues();
    const profile = State.currentProfile;

    try {
      if (State.editingTaskId) {
        await updateTask(State.editingTaskId, { name, description, timeOfDay, until });
        const idx = State.tasks[profile].findIndex((t) => t.id === State.editingTaskId);
        if (idx !== -1) {
          State.tasks[profile][idx] = { ...State.tasks[profile][idx], name, description, timeOfDay, until };
        }
      } else {
        const docRef = await addTask({ name, description, timeOfDay, until, profile });
        State.tasks[profile].push({ id: docRef.id, name, description, timeOfDay, until, done: false, profile });
      }

      await renderTasks(profile);
      emit("tasks-changed", profile);
      closeModal();
    } catch (err) {
      console.error(err);
      submitBtn.textContent = "Error — retry";
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// ─── EVENT BUS ────────────────────────────────────────────────────────────────
on("tasks-changed", async (profile) => {
  State.stats[profile].completionPercent = await getCompletionPercent(profile);
  if (profile === "515") {
    State.stats["515"].gymStreak = await getGymStreak();
  }
  renderStats(profile);
});

// ─── BOOT ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initAuth();
  initToggle();
  initModal();

  if (sessionStorage.getItem("masakali_auth") === "1") {
    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-screen").classList.remove("hidden");
    loadProfile(State.currentProfile);
  }
});