# SSC Daily Track

SSC + RRB study tracker web app for GitHub Pages.

## Features

- 10-hour and 12-hour study modes
- Subject-wise study tracking: Maths, English, GK, Reasoning, Test, Analysis
- Timetable checklist that automatically creates study records
- Daily study records with questions and accuracy
- Automatic Day 1-4-7 revision planning
- Mock test score tracking with weak topics
- Advanced analytics: subject hours, daily hours, accuracy, streak, consistency, mock trend
- Sunday test planner with subject-wise scores out of 50 each
- Standalone topic-wise study timer page (`timer.html`) plus in-app timers that keep elapsed time across background, offline and app-close periods using saved timestamps
- Mistake notebook with search, subject filter and revised status
- Study history calendar with daily-hour intensity
- Four colour themes and an exam countdown
- JSON backup and restore
- Firebase Google login and Firestore cloud saving
- Installable PWA with offline app shell

## Run locally

Use any static server from this folder:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Opening `index.html` directly with `file://` is not recommended because the app uses JavaScript modules.

## Firebase setup

1. Open Firebase Console and create a project.
2. Add a **Web app** and copy its Firebase config.
3. Paste the config into `firebase-config.js`.
4. In **Authentication → Sign-in method**, enable **Google**.
5. In **Authentication → Settings → Authorized domains**, add:
   - `localhost` for local testing
   - `YOUR_GITHUB_USERNAME.github.io` for GitHub Pages
6. Create a **Cloud Firestore** database.
7. In **Firestore → Rules**, paste the contents of `firestore.rules` and publish.

The app stores each user's tracker at:

```text
users/{uid}/app/dailyTrackV3
```

Only that signed-in user can read or write their own documents under the supplied rules. The previous app document at `users/{uid}/app/main` is read for one-time migration and is not overwritten.

## GitHub Pages setup

1. Create a GitHub repository, for example `ssc-daily-track`.
2. Push all files in this folder to the `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. The included workflow `.github/workflows/pages.yml` deploys the site on every push to `main`.
6. Your app URL will be similar to:

```text
https://YOUR_GITHUB_USERNAME.github.io/ssc-daily-track/
```

## Data and backup

- Without Firebase login, data is saved in the current browser using local storage.
- With Google login, the same data syncs to Firestore.
- Use **Settings → Download JSON backup** regularly, especially before changing devices or clearing browser data.
- Restore replaces current data with the selected backup.

## Study modes

### 12-hour mode

- Maths: 5 hours
- English: 2 hours
- GK: 2 hours, including GS, Science, Current Affairs and Computer
- Reasoning: 1.5 hours
- Daily Test: 1 hour
- Analysis: 30 minutes

### 10-hour mode

- Maths: 4.5 hours
- English: 1.5 hours
- GK: 1.5 hours
- Reasoning: 1 hour
- Daily Test: 1 hour
- Analysis: 30 minutes
