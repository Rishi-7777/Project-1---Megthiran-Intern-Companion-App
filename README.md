# Megthiran Intern Companion App (`26T-M2-AD-P01`)

This repository is the complete source code for **Project 1 (Megthiran Intern Companion App)** and contains the implementation for all assigned tasks (**T1–T6**) in one place.

## Overview

Built with React Native, Expo, and Firebase, the app supports both intern and administrator workflows, including authentication, role-based access, task management, learning modules, attendance tracking, live tech updates, offline caching with background sync, and an AI assistant.

## Tasks Included (T1–T6)

- **T1 — Cross-Platform Architecture & Reusable Components:** Multi-screen Expo/React Native layout with reusable cards, navigation bars, and role-based shells (`App.js`).
- **T2 — Onboarding, Authentication & Role-Based Flows:** Firebase Authentication flows and Firestore `students/{uid}` role checks separating `student` and `admin` views.
- **T3 — State Management, Forms & Validation:** React hook state management, input validation, assignment modes, and dynamic completion/attendance metrics.
- **T4 — REST APIs & Real-Time Updates:** Real-time Firestore `onSnapshot` listeners alongside Hacker News API integration with loading, error, and refresh states.
- **T5 — Offline-First Storage, Notifications & Sync:** `AsyncStorage` caching, `NetInfo` connectivity tracking, queued offline actions (`flushSyncQueue`), and local notifications.
- **T6 — AI Assistant, Testing & Release Readiness:** Groq-powered AI assistant chat integrated into the app, supported by repository code, Drive screenshots, and screen recordings.

## Setup & Run

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure Firebase in `firebaseConfig.js` and set `EXPO_PUBLIC_GROQ_API_KEY` in your local `.env` file (do not commit real secrets).
3. Start the app:
   ```bash
   npx expo start
   ```
