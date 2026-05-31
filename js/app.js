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

// ─── STATIC PIN ───────────────────────────────────────────────────────────────
const VALID_PINS = { 1534: true }; // extend as needed

// ─── AUTH ─────────────────────────────────────────────────────────────────────
function initAuth() {
  const screen = document.getElementById("auth-screen");
  const app = document.getElementById("app-screen");
  const pinInput = document.getElementById("pin-input");
  const pinForm = document.getElementById("pin-form");
  const pinError = document.getElementById("pin-error");

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = pinInput.value.trim();
    if (VALID_PINS[val]) {
      screen.classList.add("hidden");
      app.classList.remove("hidden");
      loadProfile(State.currentProfile);
    } else {
      pinError.textContent = "Wrong PIN. Try again.";
      pinInput.value = "";
      pinInput.focus();
      pinInput.classList.add("shake");
      setTimeout(() => pinInput.classList.remove("shake"), 400);
    }
  });

  // Show dots for PIN
  pinInput.addEventListener("input", () => {
    pinError.textContent = "";
  });
}

// ─── PROFILE LOADING ─────────────────────────────────────────────────────────
async function loadProfile(profile) {
  State.currentProfile = profile;
  document.body.dataset.profile = profile;
  renderToggle(profile);
  renderStats(profile);

  const loadingEl = document.getElementById("task-list");
  loadingEl.innerHTML = `<div class="loading-pulse"><span></span><span></span><span></span></div>`;

  try {
    // Ensure gym task exists before loading 515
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
    loadingEl.innerHTML = `<div class="empty-state"><p>⚠ Could not connect to Firebase. Check your config.</p></div>`;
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

// ─── ADD TASK MODAL ───────────────────────────────────────────────────────────
function initModal() {
  const openBtn = document.getElementById("add-task-btn");
  const modal = document.getElementById("task-modal");
  const closeBtn = document.getElementById("modal-close");
  const form = document.getElementById("task-form");
  const wholeDay = document.getElementById("whole-day");
  const timeField = document.getElementById("time-field");

  openBtn.addEventListener("click", () => {
    modal.classList.remove("hidden");
    modal.classList.add("visible");
    document.getElementById("task-name").focus();
  });

  const closeModal = () => {
    modal.classList.remove("visible");
    modal.classList.add("hidden");
    form.reset();
    timeField.style.display = "flex";
  };

  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  wholeDay.addEventListener("change", () => {
    timeField.style.display = wholeDay.checked ? "none" : "flex";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.textContent = "Saving…";
    submitBtn.disabled = true;

    const name = document.getElementById("task-name").value.trim();
    const description = document.getElementById("task-desc").value.trim();
    const isWholeDay = wholeDay.checked;
    const timeOfDay = isWholeDay
      ? null
      : document.getElementById("task-time").value || null;

    const newTask = {
      name,
      description,
      timeOfDay,
      profile: State.currentProfile,
      done: false,
    };

    try {
      const docRef = await addTask(newTask);
      State.tasks[State.currentProfile].push({ id: docRef.id, ...newTask });
      renderTasks(State.currentProfile);
      emit("tasks-changed", State.currentProfile);
      closeModal();
    } catch (err) {
      console.error(err);
      submitBtn.textContent = "Error — retry";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Add Task";
    }
  });
}

// ─── EVENT BUS LISTENERS ─────────────────────────────────────────────────────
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
});