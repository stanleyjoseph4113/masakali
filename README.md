# 515 · 534 — Daily Dashboard

A personal habit + task tracker with a PIN-gated glassmorphism UI.

## Structure

```
app/
├── index.html          # Entry point
├── css/
│   └── style.css       # Glassmorphism design system
└── js/
    ├── firebase.js     # Firebase service layer (config here)
    ├── state.js        # Central state + event bus
    ├── ui.js           # DOM rendering
    └── app.js          # Boot, auth, routing, modal
```

## Setup

### 1. Firebase Project
1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project
3. Enable **Firestore Database** (start in test mode)
4. Go to Project Settings → Your apps → Add web app
5. Copy the config object

### 2. Paste your config into `js/firebase.js`
```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "...",
};
```

### 3. Firestore rules (for personal use)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;  // tighten after testing
    }
  }
}
```

### 4. Deploy to GitHub Pages
```bash
git init
git add .
git commit -m "init: 515·534 dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

Then in GitHub repo → **Settings → Pages → Source: main / root**

## Profiles
| Profile | Focus |
|---------|-------|
| **515** | Physical — gym, swimming, personal streaks |
| **534** | Study — CAT prep, reading, quant tasks |

## Firestore Schema

**Collection:** `tasks`

| Field | Type | Notes |
|-------|------|-------|
| `name` | string | Task name |
| `description` | string | Optional detail |
| `profile` | "515" \| "534" | Which profile owns it |
| `timeOfDay` | "HH:MM" \| null | null = whole-day task |
| `done` | boolean | Checked off today |
| `createdAt` | timestamp | Auto-set |

## PIN
Default PIN: **1534**  
Change in `js/app.js` → `const VALID_PINS = { "1534": true }`

## Roadmap ideas
- [ ] Streak tracking (auto-increment on completion)
- [ ] Daily reset (cron or Firestore TTL)
- [ ] CAT countdown auto-calc from target date
- [ ] Repeat/habit scheduling (`repeatEvery`, `until`)
- [ ] Study time logger for 534
