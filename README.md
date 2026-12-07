# Paybhai Tracker

Full group expense tracker for Godhra trip with **smart settlement**.

## Main Feature: Who pays whom

Example:
- Day 1: A pays ₹100 for cab (A, B, C) → each share ₹33.33
- Day 2: B pays ₹100 for cab (A, B) → each share ₹50

App automatically calculates final net and shows **minimum payments**:
- "Kartik → Krishna ₹XX"
- "Twinkle → Mehul ₹YY"

When net is zero → shows **All settled ✓** (no one needs to pay).

## Features

- Simple login (username + password only)
- All your screenshot expenses already loaded
- Clear "Who should pay whom" final settlement
- Person-wise balance (paid / share / net)
- Add expense → select who paid + who shared
- Notifications when new contribution added (toggle from Admin)
- Krishna Admin panel → login history + stay time

## Logins

| Username   | Password   | Role  |
|------------|------------|-------|
| **krishna** | **GHoST** | Admin |
| kartik     | kartik123  | User  |
| twinkle    | twinkle123 | User  |
| mehul      | mehul123   | User  |
| piyush     | piyush123  | User  |
| lata       | lata123    | User  |
| kt         | kt123      | User  |

## Run locally

```bash
cd godhra-expenses
npm install
npm run dev
```

Open http://localhost:3000

## Deploy on Vercel (live link)

1. Create free account on https://vercel.com (login with GitHub)
2. Create a new GitHub repository and upload this folder
3. In Vercel → **New Project** → Import the repo → Deploy
4. You will get a live link like `https://godhra-expenses-xxxx.vercel.app`

No environment variables needed.

**Note:** Data is in `data/db.json`. On Vercel filesystem is temporary, so after redeploy data may reset. For permanent storage later we can connect free Neon/Turso database.
