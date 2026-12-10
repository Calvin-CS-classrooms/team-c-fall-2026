[Jump to How to Run the App](#how-to-run-the-app)

# Team-C-Fall-2026

John Cho  
Wilson Hornbaker  
Grant McKenzie  
Kevin Ofori-Kwafo  
Ezer Ouoba  
Ponjul Shedul


## Team Documents
- [Team Contract](team-contract.md)
- [Coding Standard](docs/CodingStandard.md)

## Vision Statement
- [Vision Statement doc](vision-statement.md)
<br><br>
**Calvin Ratings** is a campus discovery and decision-making app for Calvin University students and staff. It combines recent community reports with place and event information so users can decide where to go, what to expect, and which campus resources fit their needs. Unlike Calvin's official website or generic review and map apps, it provides Calvin-specific context, location-purpose information, campus-only participation, and clearly timestamped ratings for current conditions.
<br><br>

## How to Run the App

Calvin Ratings has two parts, and both must run on **the same computer**:

- **Server** ([`server/`](./server)): a Node.js/Express REST API on port 3000. It talks to our Supabase database and handles accounts.
- **App** ([`client/`](./client)): an [Expo](https://expo.dev) React Native app. You open it on your phone with Expo Go, or in a web browser.

### What you need

- [Node.js](https://nodejs.org/) (LTS) and npm, which comes with it.
- The [Expo Go](https://expo.dev/go) app on your phone (or an Android emulator / iOS simulator).
- Your phone and computer on **the same Wi-Fi** (for example, both on eduroam).
- The Supabase project URL and service role key. Ask a teammate, or see the comments in [`server/.env.example`](server/.env.example) for where to find them in the Supabase dashboard.

### 1. Set up the server (first time only)

```bash
cd server
npm install
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
```

Open `server/.env` and fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Paste the values as they are, with no quotes or `< >` around them. **Never commit `server/.env`**: it holds the secret key and is git-ignored.

### 2. Start the server (terminal 1)

```bash
cd server
npm start
```

It runs at `http://localhost:3000`. To check it, open http://localhost:3000/api/locations in a browser: you should see a list of buildings. Leave this terminal running.

### 3. Start the app (terminal 2)

```bash
cd client
npm install    # first time, or after pulling new changes
npx expo start --clear
```

Always run Expo from the **`client` folder**, not the main project folder.

### 4. Open the app

- **Phone:** scan the QR code in the terminal. On iPhone, use the Camera app; on Android, use Expo Go.
- **Web:** press `w`. **Emulator:** press `a` (Android) or `i` (iOS).

The app finds the server by itself: it uses the address of the computer running Expo, with port 3000. If your computer's Wi-Fi address changes (for example, after reconnecting), stop Expo, run `npx expo start --clear` again, and scan the new QR code. To use a server somewhere else, set `EXPO_PUBLIC_API_URL` in `client/.env.local` (for example `EXPO_PUBLIC_API_URL=https://api.example.com`); it takes priority.

Create an account with your Calvin email. Supabase emails you a six-digit code to confirm it.

> [!IMPORTANT]
> On Windows, the first time you run the server, allow Node.js through the firewall **including Public networks** (eduroam counts as public). Otherwise your phone can't reach the server.

### If something goes wrong

| Problem | Fix |
|---|---|
| `Unable to resolve "../../App"` | You started Expo from the main folder. Run it from `client`. |
| The app shows places but you can't log in or rate | The phone can't reach the server. Check the server is running, the phone and computer are on the same Wi-Fi, and Node.js is allowed through the firewall. Then restart Expo with `--clear`. (Without the server, the app shows its built-in list of places, but nothing is saved.) |
| The server stops with `Missing SUPABASE_URL` or `Invalid supabaseUrl` | `server/.env` is missing or a value is wrong. Check step 1. |
| The sign-up email never arrives | Check the spam folder, then the email settings in [`docs/supabase-auth.md`](docs/supabase-auth.md). |
| The QR code opens an old version | Close the app in Expo Go and scan again after `npx expo start --clear`. |

### Database

Our team's Supabase project is already set up. For a new Supabase project, follow [`docs/supabase-auth.md`](docs/supabase-auth.md) and run the SQL files in [`supabase/`](supabase) in the SQL Editor. The full API is described in [`docs/api.md`](docs/api.md).

### Tests and checks

| Folder | Command | What it does |
|---|---|---|
| `client` | `npm test` | App tests (Jest) |
| `client` | `npm run lint` | Lint |
| `client` | `npx tsc --noEmit` | Type check |
| `server` | `npm test` | Server tests (Jest, using test data, no database needed) |
| `server` | `npm run lint` | Lint |

GitHub Actions runs the tests and lint on every pull request.
