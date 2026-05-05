# Earnify Website Backend

This project is a Node.js/Express backend for the Earnify website, with frontend pages and an admin dashboard.

## Features
- Registration with email verification or phone verification
- Login with email or African phone number
- Login and JWT authentication
- Deposit and withdrawal recording
- Profile view/update
- Password reset flow
- Admin dashboard for users, transactions, activity, and blocking/deleting accounts
- Persistent storage in `data/data.json`

## Setup
1. Copy `.env.example` to `.env`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open the website in a browser:
   - `http://localhost:3000`
   - `http://localhost:3000/admin.html`

## Admin
- Default admin user: `admin`
- Default admin password: `password123`
- Override these with `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env`

## Notes
- Data is stored in `data/data.json` for persistence between server restarts.
- If you use email delivery, configure SMTP credentials in `.env`.
- If you use phone verification, configure Twilio credentials in `.env`.
- For testing without a real SMS service, the backend logs SMS previews to the terminal.
