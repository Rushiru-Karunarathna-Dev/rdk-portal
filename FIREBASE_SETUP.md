# Firebase Setup Guide — RDK Software Internal Portal

Until you add your Firebase keys to `.env.local`, the portal runs in **Local Mode** (browser `localStorage`, starting at **0** records with no sample data).

---

## 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `rdk-software-portal`).
2. Register a **Web app** (`</>`) and copy the `firebaseConfig` object.

## 2. Configure `.env.local`
Copy `.env.local.example` to `.env.local` and paste your values:

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

Restart the Next.js server after saving `.env.local`.

## 3. Enable Services in Firebase Console
1. **Authentication → Sign-in method:** Enable **Google** (choose `rushiru.karunarathna.dev@gmail.com` as the project support email and click **Save**).
   - Under **Authentication → Settings → Authorized domains**, `localhost` is already enabled; add your production domain (e.g. `portal.rdksoftware.com`) when you deploy.
2. **Firestore Database:** Create database in **Production mode** (choose `asia-south1` Mumbai for lowest latency in Sri Lanka).
3. **Storage (Not needed!):** Keep Firebase on the **100% free Spark plan** (no card required). For expense receipts (images/PDFs), upload them to a shared Google Drive folder and paste the link into **Receipt Link (Google Drive / URL)** inside the Expenses form.

## 4. Publish Security Rules
- In **Firestore → Rules**, paste the contents of `firestore.rules` and click **Publish**.

## 5. Sign In & Approve Your Team (No manual UID copy needed!)
1. **CEO first login:** Open the portal and click **Continue with Google** using **`rushiru.karunarathna.dev@gmail.com`**.
   - Your account is **automatically** created and approved as **CEO (Admin)**!
2. **Directors (2) & Accountant (1):** Ask them to open the portal and click **Continue with Google** with their Gmail accounts.
   - They will automatically land on a **Waiting for CEO Approval** screen and **cannot** view any company data yet.
3. **Approve & assign roles:** As CEO, open **Team & Roles** (you'll also see an amber banner on the Dashboard + a badge in the sidebar), select `Director` or `Accountant` for each request, and click **Approve**.
   - Their screen switches into the portal automatically in real time!

## 6. Connect Google Sheets (Optional — ~2 minutes)
1. Create a new Google Sheet (e.g. `RDK Software — Accounts & Projects`).
2. Open **Extensions → Apps Script**, paste the contents of `GOOGLE_SHEETS_APPS_SCRIPT.gs`, and click **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*).
3. Copy the Web App URL (`https://script.google.com/macros/s/.../exec`).
4. Paste it in the portal under **Reports → Google Sheets Sync** (as CEO or Accountant) and click **Save URL** → **Sync to Google Sheets**.

## 7. Run & Deploy
```bash
npm run dev      # Local development
npm run build    # Production build check
```
Deploy easily to **Vercel** or **Firebase App Hosting** — just add the same `NEXT_PUBLIC_FIREBASE_*` environment variables in your hosting dashboard.
