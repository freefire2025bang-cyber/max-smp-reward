# MAX SMP Reward

## Run locally
1. Install Node.js 20 or newer.
2. Open this project folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and change `SESSION_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` before the first start.
5. Run `npm run dev`.
6. Open the Vite address shown in the terminal (usually `http://localhost:5173`).

The backend API runs on port 3001. Player and reward data is saved in `server/data.json`; uploaded item images are saved in `server/uploads/`.

## Admin account
If the database has no admin account on its first start, the server creates the admin account using the values in `.env`. If no `.env` values are configured, the fallback is `maxadmin` / `ChangeThisAdminPassword123!`. Change this before using the site publicly. Environment credentials only create the initial admin; they do not reset an existing account.

## Included features
- Login and registration, Dashboard, Profile, Claim Reward, Buy Items, and Transactions.
- Admin transaction approvals/rejections.
- Gift Coins with player search and Gift History.
- Ad creation and enable/disable; ad claims remain pending until admin approval.
- Item creation, editing (including optional image replacement), enable/disable, and permanent deletion.
- Redeem codes with per-player reward, maximum player usage, enable/disable, deletion, redemption history, and server-side duplicate/limit checks.

## Important deployment note
This project is a starter application, not a hardened production service. Before public deployment, configure a strong session secret and admin password, use HTTPS, and replace the default in-memory Express session store with a persistent session store. The JSON-file database is intended for a small starter setup, not concurrent multi-server hosting.
