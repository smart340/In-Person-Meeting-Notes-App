# In-Person Meeting Notes App

Record meetings on your phone, get a transcript and summary when it’s done, and open them from a push notification.

**Flow:** Tap record → put phone away → tap stop when the meeting ends. The app uploads the audio. A few minutes later you get a notification; tap it to open the transcript and summary in the app.

---

## What you need before starting

- **Node.js** 20 or newer
- **Python** 3.11 or newer
- **Supabase account** (free at supabase.com)
- **OpenAI API key** (for transcription and summary)

Check versions:

```bash
node -v    # expect v20.x or higher
python --version   # or python3 --version on Mac/Linux
```

---

## Setup (do these in order)

### Step 1: Supabase

1. Go to [supabase.com](https://supabase.com), sign in, and create a new project. Wait until it’s ready.
2. In the project, open **SQL Editor** → **New query**.
3. Open the file `supabase/migrations/001_meetings.sql` in this repo. Copy everything in it and paste into the SQL Editor, then click **Run**. You should see success (this creates the `meetings` table and the `recordings` storage bucket).
4. Go to **Authentication** → **Providers**. Find **Anonymous** and turn **Enable Anonymous Sign-In** on. Save.
5. Go to **Project Settings** (gear icon) → **API**. You’ll need:
   - **Project URL**
   - **anon public** key (under “Project API keys”)
   - **service_role** key (under “Project API keys”, marked secret — use only in the backend)

Leave this tab open; you’ll paste these into your env files next.

---

### Step 2: Backend (Python)

The backend downloads the audio, transcribes it with Whisper, writes a summary, saves both to the DB, and sends the push notification.

1. Open a terminal in the project folder and go into the backend:

   ```bash
   cd backend
   ```

2. Create a virtual environment and turn it on:

   **Windows (Command Prompt or PowerShell):**
   ```bash
   python -m venv venv
   venv\Scripts\activate
   ```

   **Mac / Linux:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

   You should see `(venv)` in the prompt.

3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Create the backend env file. Copy the example and then edit it:

   **Windows:**
   ```bash
   copy .env.example .env
   ```

   **Mac / Linux:**
   ```bash
   cp .env.example .env
   ```

   Open `backend/.env` and set:

   - `OPENAI_API_KEY` — your OpenAI API key
   - `SUPABASE_URL` — the Project URL from Supabase (e.g. `https://abcdefgh.supabase.co`)
   - `SUPABASE_SERVICE_ROLE_KEY` — the **service_role** key from Supabase (the secret one, not the anon key)

   You can leave `EXPO_ACCESS_TOKEN` blank unless you need higher push limits.

5. Start the backend (keep this terminal open):

   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

   You should see something like “Uvicorn running on http://0.0.0.0:8000”. The `--host 0.0.0.0` is required so your phone or emulator can reach it.

---

### Step 3: App env and backend URL

The app needs to know where Supabase and your backend are. The only tricky part is **backend URL**, because it depends on how you run the app.

1. In the **project root** (not inside `backend`), copy the app env example and edit it:

   **Windows:**
   ```bash
   copy .env.example .env
   ```

   **Mac / Linux:**
   ```bash
   cp .env.example .env
   ```

2. Edit the root `.env` and set:

   - `EXPO_PUBLIC_SUPABASE_URL` — same Supabase Project URL as in the backend
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` — the **anon public** key from Supabase (not the service_role)
   - `EXPO_PUBLIC_BACKEND_URL` — see table below

3. Choose **EXPO_PUBLIC_BACKEND_URL** from this table:

   | How you run the app | EXPO_PUBLIC_BACKEND_URL |
   |---------------------|-------------------------|
   | **Android emulator** (e.g. LDPlayer, Android Studio AVD) | `http://10.0.2.2:8000` |
   | **iOS simulator** (Mac) | `http://localhost:8000` |
   | **Physical phone** (same Wi‑Fi as your computer) | `http://YOUR_PC_IP:8000` |

   For a physical phone, get your computer’s IP:

   - **Windows:** run `ipconfig` and use the **IPv4 Address** of your Wi‑Fi adapter (e.g. `172.20.1.65`).
   - **Mac / Linux:** run `ifconfig` or `ip addr` and use the IP of the interface you use for Wi‑Fi.

   Then set for example: `EXPO_PUBLIC_BACKEND_URL=http://172.20.1.65:8000`

4. (Optional) For push notifications, set `EXPO_PUBLIC_EAS_PROJECT_ID` to your EAS project ID. If you leave it blank, the app still works; you just won’t get the “transcript ready” push (you can still open the meeting from the Meetings tab).

---

### Step 4: Install and run the app

1. Open a **new** terminal in the project root (not in `backend`).

2. Install dependencies (use this so install doesn’t fail on peer deps):

   ```bash
   npm install --legacy-peer-deps
   ```

3. Restart clean so env and cache are correct on all devices:

   ```bash
   npx expo start --clear
   ```

4. Run the app:

   - **Expo Go:** Scan the QR code with Expo Go (Android/iOS), or press `a` for Android / `i` for iOS in the terminal. Good for quick testing; background recording may be limited.
   - **Development build (full behavior):** Run `npx expo run:android` or `npx expo run:ios`. You need Android Studio / Xcode and the right SDK set up for that.

5. If you change `.env` or switch between emulator and physical device, stop the app and run again:

   ```bash
   npx expo start --clear
   ```

   Then reopen the app. This avoids “Network request failed” or wrong backend URL.

---

## If something goes wrong

- **“Not signed in” / “Setup required”**  
  Supabase Anonymous sign-in must be on (Authentication → Providers → Anonymous). Root `.env` must have real values for `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (no placeholders). Then run `npx expo start --clear` and open the app again.

- **“Network request failed”**  
  The app can’t reach the backend. Check: (1) Backend is running (`uvicorn ... --host 0.0.0.0 --port 8000`). (2) `EXPO_PUBLIC_BACKEND_URL` matches how you run the app (see table in Step 3). (3) Physical device and PC on the same Wi‑Fi. After changing `.env`, run `npx expo start --clear` and reopen the app.

- **Transcript / summary stay empty**  
  Backend must use the **service_role** key in `backend/.env`, not the anon key. In the backend terminal you should see a log like “DB updated: meeting … has transcript (N chars) and summary (M chars)”. If you see “0 rows” or an error, the service role key is wrong or missing.

- **“No projectId found” (push)**  
  Push needs an EAS project ID. Either set `EXPO_PUBLIC_EAS_PROJECT_ID` in the root `.env` (from Expo dashboard or after `eas init`) or leave it unset and use the app without “transcript ready” push (you can still open meetings from the Meetings tab).

---

## Architecture (short)

- **Config plugin** (`plugins/withBackgroundAudio.js`): Sets up iOS (UIBackgroundModes audio, mic usage text) and Android (RECORD_AUDIO, foreground service permissions, notification channel) so recording can run in the background.
- **Expo Router:** File-based routes and deep links. The notification sends `meetingId`; tapping it opens `/meeting/[id]`.
- **Supabase:** Anonymous auth so we have a stable user id without sign-up. RLS: users only see their own meetings; app uploads to storage under their id. Backend uses the service_role key to update transcript/summary/status (service_role bypasses RLS).
- **Backend:** One endpoint, `POST /process-meeting`. It returns 202 and does the real work in the background: download audio from the URL, transcribe with Whisper, summarize with GPT-4o-mini, update the `meetings` row, then send the Expo push. That way the app doesn’t time out and the push goes out when the transcript is ready.
- **Recording:** expo-av with “stays active in background” and the plugin’s native config. On Android, a real foreground service (e.g. Notifee) would make background recording more reliable; the plugin sets up permissions so you can add that later.

---

## What I’d improve with more time

- Android: run recording inside a proper foreground service so it’s less likely to stop when the app is in the background.
- Handle phone calls / other apps taking the mic (pause or resume, or a clear message).
- Optional email or OAuth so meetings can follow the user across devices.
- Retry failed uploads or backend calls and store pending uploads when offline.
- Cache the meetings list and meeting detail for offline viewing, then sync when back online.
- E2E tests (e.g. record → background → stop → notification → open meeting) and unit tests for backend and Supabase usage.

---

## Deliverables

- **Repo:** This GitHub repo (app + backend + README).
- **Screen recording:** Shows: start recording → background the app → stop → receive notification → open meeting and view transcript/summary.

---

## Security

Don’t commit real keys. Use `.env` files (and keep them in `.gitignore`). The OpenAI key and Supabase **service_role** key belong only in `backend/.env` and must never be in the app or in the repo.
