# Aadukalam Sports Arena – Court Booking App

Live app: `https://<your-app>.onrender.com` *(replace with your deployed Render URL after pushing to GitHub and deploying)*

Full-stack court booking application built with **Flask**, **SQLite (`sqlite3`)**, and **plain HTML/CSS/JavaScript**.

## How to Run Locally

1. **Create and activate a virtual environment** (Python 3.10+):
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
   *(On Mac/Linux: `source .venv/bin/activate`)*

2. **Install dependencies**:
   ```powershell
   pip install -r requirements.txt
   ```

3. **Start the Flask server**:
   ```powershell
   python app.py
   ```
   The database (`arena.db`) is automatically initialized from `schema.sql` and `seed.sql` on first run if missing. Open `http://127.0.0.1:5000` in your browser.

4. **Run the automated tests**:
   ```powershell
   python -m pytest -v
   node --test tests/quote.test.js
   ```

## Test Accounts (Seed Data)

| Role | Email | Password |
|---|---|---|
| Staff | `nandhini@aadukalam.in` | `Staff@2026` |
| Customer | `arun@example.com` | `Arun@2026` |
| Customer | `divya@example.com` | `Divya@2026` |
| Customer | `farhan@example.com` | `Farhan@2026` |

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `APP_ENV` | `development` | Set to `production` on the live host (enables `SESSION_COOKIE_SECURE` and enforces a non-default `SECRET_KEY`). |
| `SECRET_KEY` | `dev-only-secret` | Flask session cookie signing secret. Must be set to a random secret in `production` (e.g., `python -c "import secrets; print(secrets.token_hex(32))"`). |
| `DATABASE_PATH` | `arena.db` | Path to the SQLite database file (tests set this to `test_arena.db`). |

## API Endpoints

| Method & Path | Auth | Description | Status Codes |
|---|---|---|---|
| `GET /` | Public | Serves `static/index.html` | `200` |
| `GET /api/health` | Public | Returns `{"status": "ok", "env": APP_ENV}` | `200` |
| `GET /api/courts` | Public | Lists active courts (optional `?sport=` filter, case-insensitive) | `200` |
| `GET /api/courts/<id>` | Public | Returns one active court | `200`, `404` |
| `GET /api/courts/<id>/slots?date=YYYY-MM-DD` | Public | Returns 16 hourly slots (6–21) with availability | `200`, `400`, `404` |
| `GET /api/quote?court_id=&date=&start_hour=&hours=` | Public | Returns hourly rate breakdown, `subtotal`, `gst`, and `total` | `200`, `400`, `404` |
| `POST /api/auth/register` | Public | Registers a new customer and sets session cookie | `201`, `400`, `409` |
| `POST /api/auth/login` | Public | Logs in a user and sets `HttpOnly` session cookie | `200`, `400`, `401` |
| `POST /api/auth/logout` | Public | Clears the session cookie | `200` |
| `GET /api/auth/me` | Login | Returns the currently logged-in user | `200`, `401` |
| `POST /api/bookings` | Login | Books a slot with server-calculated `amount` | `201`, `400`, `401`, `404`, `409` |
| `GET /api/bookings/mine` | Login | Lists the logged-in user's bookings | `200`, `401` |
| `POST /api/bookings/<id>/cancel` | Owner or Staff | Cancels a booking | `200`, `401`, `403`, `404`, `409` |
| `GET /api/admin/bookings?date=YYYY-MM-DD` | Staff | Lists all bookings on a date with `customer_name` | `200`, `400`, `401`, `403` |
| `GET /api/admin/bookings/all` | Staff | Lists all bookings across all dates (optional `?status=` / `?date=`) with `customer_name` & `customer_email` | `200`, `400`, `401`, `403` |
