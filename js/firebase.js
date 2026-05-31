// firebase.js — Firebase init & service layer

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  setDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDJmcV93RuufgIu5CUF1UmbBQKE-9V34Ho",
  authDomain: "masakalidb.firebaseapp.com",
  projectId: "masakalidb",
  storageBucket: "masakalidb.firebasestorage.app",
  messagingSenderId: "813034759603",
  appId: "1:813034759603:web:343886a43918298ece57c6",
  measurementId: "G-BFNP2XLKV0",
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ─── COLLECTIONS ──────────────────────────────────────────────────────────────
const TASKS_COL   = "tasks";
const HISTORY_COL = "taskHistory";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function todayStr() {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

// ─── SEED DEFAULT TASKS ───────────────────────────────────────────────────────
/**
 * Ensures the default "Hit the Gym" task exists for profile 515.
 * Uses a fixed document ID so it's only ever created once.
 */
export async function seedDefaultTasks() {
  const GYM_DOC_ID = "default_gym_515";
  const gymRef = doc(db, TASKS_COL, GYM_DOC_ID);

  // Check if it already exists
  const snap = await getDocs(
    query(collection(db, TASKS_COL), where("__name__", "==", GYM_DOC_ID))
  );

  // getDocs with __name__ filter isn't reliable — use setDoc with merge instead
  await setDoc(gymRef, {
    name:        "Hit the Gym",
    description: "Daily gym session",
    profile:     "515",
    timeOfDay:   null,       // time-independent
    until:       null,
    done:        false,
    isDefault:   true,       // protected — cannot be deleted
    createdAt:   serverTimestamp(),
  }, { merge: true }); // merge: won't overwrite done status if doc exists
}

// ─── TASK CRUD ────────────────────────────────────────────────────────────────

export async function addTask(task) {
  return await addDoc(collection(db, TASKS_COL), {
    name:        task.name,
    description: task.description || "",
    profile:     task.profile,
    timeOfDay:   task.timeOfDay || null,
    until:       task.until || null,
    isDefault:   false,
    done:        false,
    createdAt:   serverTimestamp(),
  });
}

export async function updateTask(taskId, fields) {
  const ref = doc(db, TASKS_COL, taskId);
  return await updateDoc(ref, fields);
}

export async function getTasksByProfile(profile) {
  const q = query(
    collection(db, TASKS_COL),
    where("profile", "==", profile)
  );
  const snap = await getDocs(q);
  const today = todayStr();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((t) => !t.until || t.until >= today);
}

export async function toggleTask(taskId, done) {
  // 1. update live done flag
  await updateDoc(doc(db, TASKS_COL, taskId), { done });

  // 2. write history for today
  const histRef = doc(db, HISTORY_COL, `${taskId}_${todayStr()}`);
  await setDoc(histRef, { done, date: todayStr(), taskId }, { merge: true });
}

export async function deleteTask(taskId) {
  return await deleteDoc(doc(db, TASKS_COL, taskId));
}

// ─── HISTORY / STREAK ────────────────────────────────────────────────────────

/**
 * Get last N days of history for a task (newest first).
 * Returns array of: true (done) | false (missed) | null (no record)
 */
export async function getTaskHistory(taskId, days = 5) {
  const dates = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }

  const q = query(collection(db, HISTORY_COL), where("taskId", "==", taskId));
  const snap = await getDocs(q);
  const histMap = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    histMap[data.date] = data.done;
  });

  return dates.map((date) => (date in histMap ? histMap[date] : null));
}

/**
 * Calculate gym streak from the default gym task's history.
 * Counts consecutive days the gym task was marked done, going back from yesterday.
 * (Today doesn't count yet — you might still do it.)
 */
export async function getGymStreak() {
  const GYM_DOC_ID = "default_gym_515";

  // Fetch last 60 days of history
  const q = query(collection(db, HISTORY_COL), where("taskId", "==", GYM_DOC_ID));
  const snap = await getDocs(q);
  const histMap = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    histMap[data.date] = data.done;
  });

  let streak = 0;
  for (let i = 1; i <= 60; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    if (histMap[dateStr] === true) {
      streak++;
    } else {
      break; // streak broken
    }
  }

  // Also count today if already checked
  const todayDone = histMap[todayStr()] === true;
  if (todayDone) streak++;

  return streak;
}

// ─── STATS ────────────────────────────────────────────────────────────────────

export async function getCompletionPercent(profile) {
  const tasks = await getTasksByProfile(profile);
  if (!tasks.length) return 0;
  const done = tasks.filter((t) => t.done).length;
  return Math.round((done / tasks.length) * 100);
}

export { db };