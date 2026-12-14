# Party DJ — Web Auth & Admin Dashboard Guide

> **TV App Note:** Login prompts, Google Sign-In, and the Admin Dashboard are **web-only**. They are automatically disabled in TV mode (`?tv=1`, Android TV / Google TV browsers, and the Android TV `.apk`).

---

## 1. How It Works
1. **First Play Free:** On the web app (`https://girindrag.github.io/partydj/`), any visitor can build and play their first full set with zero sign-in.
2. **Optional Sign-In ("Keep the party going"):** Starting a second set prompts **"KEEP THE PARTY GOING."** with **Continue with Google** *and* **Continue as guest** (login is never compulsory).
3. **Admin-Only Dashboard:** Only the single email configured in `VITE_ADMIN_EMAIL` (and enforced server-side in `firestore.rules`) can read all user login records.

---

## 2. One-Time Firebase Setup (Free Spark Plan, ~3 Minutes)

### Step A — Create Firebase Project & Web App
1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/) and click **Add project** (e.g., `partydj-web`).
2. In **Project Overview**, click the **Web (`</>`)** icon to register a web app (nickname: `Party DJ`).
3. Copy the `firebaseConfig` values:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

### Step B — Enable Google Sign-In & Authorize GitHub Pages
1. In Firebase Console, open **Build → Authentication → Get started**.
2. Go to **Sign-in method → Add new provider → Google → Enable** → pick a support email → **Save**.
3. Go to **Authentication → Settings → Authorized domains → Add domain** and add:
   ```
   girindrag.github.io
   ```

### Step C — Create Firestore Database & Admin-Only Security Rules
1. Open **Build → Firestore Database → Create database**.
2. Choose **Start in production mode** and select your closest region (e.g., `asia-south1` for India).
3. Open the **Rules** tab, paste the rules from `firestore.rules` (replacing `YOUR_ADMIN_EMAIL@gmail.com` with **your exact Admin Gmail address**), and click **Publish**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email == "YOUR_ADMIN_EMAIL@gmail.com";
    }

    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      allow read: if isAdmin();
    }

    match /login_events/{eventId} {
      allow create: if request.auth != null
        && request.resource.data.uid == request.auth.uid;
      allow read: if isAdmin();
    }
  }
}
```

> **Why this is secure:** Even if another user inspects the website source code, Firestore refuses all cross-user queries unless the verified Google token matches **only your Admin email**.

---

## 3. Add Config to GitHub Pages (`girindrag/partydj`)

1. Open your repository on GitHub: **https://github.com/girindrag/partydj/settings/variables/actions**
   *(Settings → Secrets and variables → Actions → **Variables** tab)*
2. Click **New repository variable** and add these 7 variables:
   - `VITE_ADMIN_EMAIL` → your Admin Gmail address (same email used in `firestore.rules`)
   - `VITE_FIREBASE_API_KEY` → from `firebaseConfig.apiKey`
   - `VITE_FIREBASE_AUTH_DOMAIN` → from `firebaseConfig.authDomain`
   - `VITE_FIREBASE_PROJECT_ID` → from `firebaseConfig.projectId`
   - `VITE_FIREBASE_STORAGE_BUCKET` → from `firebaseConfig.storageBucket`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` → from `firebaseConfig.messagingSenderId`
   - `VITE_FIREBASE_APP_ID` → from `firebaseConfig.appId`
3. Re-run the GitHub Pages workflow (**Actions → Deploy Party DJ to GitHub Pages → Run workflow**) so the live site builds with your keys.

---

## 4. How to Check Login Details as Admin

### Method 1 — In the Web Admin Dashboard (Recommended)
1. Open **https://girindrag.github.io/partydj/** on your laptop or phone.
2. Click **Sign in** in the top-right corner and sign in with **your Admin Google account** (or visit **https://girindrag.github.io/partydj/?admin=1** directly).
3. Once signed in as Admin, an **Admin** pill appears in the top-right bar — click it to open **Login Activity**.
4. Inside the Admin Dashboard you can inspect:
   - **Summary KPIs:** Total Logged-in Users, Total Logins, Active (24h), Total Sets Played
   - **Users tab:** Photo, Name, Email, Login Count, Sets Played, Last Set Title, Device, Timezone, First Login, Last Login
   - **Login Log tab:** Chronological audit log of every individual sign-in (Timestamp, User, Email, Provider, Device, Screen Size, Timezone)
   - **Search & Export:** Filter by name/email/device, click **Refresh**, or click **Export CSV** to download a spreadsheet.

### Method 2 — Directly in Firebase Console
1. Go to **Firebase Console → Build → Firestore Database → Data**:
   - **`users` collection:** One document per signed-in user with `name`, `email`, `loginCount`, `setsPlayed`, `lastSetTitle`, `firstLoginAt`, `lastLoginAt`, `device`, `timezone`.
   - **`login_events` collection:** Every sign-in event with exact `loggedInAt` timestamp and browser/screen metadata.
2. Go to **Firebase Console → Authentication → Users** to view all registered Google accounts and their UIDs.
