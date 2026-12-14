# EventSync – Centralized Inter-College Meet Winner Management System

**Enter Once → Store Once → Display Everywhere.**

EventSync is a real-time React + Firebase web application for managing winners across an Inter-College Meet. Venue coordinators submit winner records from a shared portal using event-specific hashed access codes, the central Admin desk verifies and publishes entries (`PENDING → APPROVED → PUBLISHED`), and results stream immediately to the Main Auditorium Live Display and the read-only Certificate Management Desk.

---

## Technology Stack

- **Frontend:** React 19 + Vite, JavaScript, Tailwind CSS v4, Lucide React
- **Forms & Validation:** React Hook Form + Zod
- **Routing:** React Router DOM
- **Backend & Real-Time DB:** Firebase Authentication, Cloud Firestore (`onSnapshot` + atomic `runTransaction`), Cloud Functions (`functions/index.js`), Firebase Hosting
- **Excel Export:** SheetJS (`xlsx`)
- **Testing:** Vitest + React Testing Library

---

## Project Structure

```text
src/
  assets/
  components/
    admin/         # Winner details/edit/reject/audit modals, event/sub-event/coordinator/participant modals
    common/        # BrandLogo, StatusBadge, ConfirmModal, DataTable, SearchFilterBar, DashboardCard, etc.
    coordinator/   # AccessCodeGate, SubmissionPreviewModal, PendingEditModal
  contexts/        # AuthContext, SettingsContext, ToastContext
  hooks/           # useOnlineStatus
  layouts/         # PublicLayout, AdminLayout
  pages/           # Home, CoordinatorEntry, AdminLogin, AdminDashboard, AdminEvents, AdminParticipants,
                   # AdminWinners, LiveResults, Certificates, AdminReports, AdminSettings
  schemas/         # Zod validation schemas
  services/        # Firebase client, auth/events/participants/winners/coordinators/audit/export/seed services
  test/            # Vitest unit and workflow tests
  utils/           # SHA-256 hashing, sanitization, deterministic lock keys, formatters, event catalog
functions/         # Optional Firebase Cloud Functions v2 for server-side custom tokens & validation
firestore.rules    # Role-based Firestore Security Rules
firestore.indexes.json
firebase.json
.env.example
```

---

## 1. Installation & Environment Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in your Firebase Web App credentials (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).

3. Start the local development server:
   ```bash
   npm run dev
   ```

---

## 2. Firebase Configuration & Security Setup

### A. Enable Authentication Providers
In **Firebase Console → Authentication → Sign-in method**:
1. Enable **Email/Password** (for Super Admin login at `/admin/login`).
2. Enable **Anonymous** sign-in (used by the coordinator access-code flow when Cloud Functions are not enabled; if you deploy Cloud Functions and set `VITE_USE_CLOUD_FUNCTIONS=true`, coordinators receive scoped Custom Tokens instead).

### B. Provision Your First Super Admin
Admin privileges are never hardcoded in the frontend. To authorize an admin user:
1. Create a user in **Firebase Console → Authentication → Users** (copy their **User UID**).
2. In **Cloud Firestore**, create a document at `admins/<USER_UID>`:
   ```json
   {
     "adminId": "<USER_UID>",
     "email": "admin@college.edu",
     "role": "SUPER_ADMIN",
     "isActive": true
   }
   ```

### C. Deploy Firestore Security Rules & Indexes
Install the Firebase CLI if needed (`npm install -g firebase-tools`), log in, and deploy rules and indexes:
```bash
firebase login
firebase use --add
firebase deploy --only firestore:rules,firestore:indexes
```

### D. Optional: Deploy Cloud Functions (Blaze Plan)
To enable server-side custom token minting and callable validation:
```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```
Then set `VITE_USE_CLOUD_FUNCTIONS=true` in `.env`.

---

## 3. Initial Event Setup & Sample Data

1. Sign in at `/admin/login`.
2. Open **Admin Dashboard** (`/admin/dashboard`) or **Events & Codes** (`/admin/events`) and click **Load Official Meet 2026 Events** to populate the 9 official events and their sub-events (Paper Presentation – TechVista, Prompt Engineering – PromptX, Debugging – Bug Busters, Hardware & Software Hackathon – QUBORA, Quiz – BrainByte, My Idea – IdeaSpark, Technical and Fun – Code & Chaos, E-Waste – ReTech Revolution, As You Like It – Talent Fiesta).
3. Create venue coordinator access codes in **Events & Codes → Coordinator Codes** (only SHA-256 hashes are stored in Firestore; copy the generated code shown once after creation).
4. **Testing with Sample Data:** In **Admin Settings** (`/admin/settings`), you can click **Seed Sample Test Data** (creates sample participants, colleges, sample coordinator code `SAMPLE-2026`, and 3 clearly labeled `SAMPLE` winner records). Before the live event, click **Purge All Sample Test Data** to remove all `isSampleData: true` documents cleanly.

---

## 4. Verification, Testing & Production Build

- Run linter:
  ```bash
  npm run lint
  ```
- Run automated tests (crypto/sanitization, Zod validation schemas, and critical page/route security workflows):
  ```bash
  npm test
  ```
- Build for production:
  ```bash
  npm run build
  ```

---

## 5. Deployment to Firebase Hosting

```bash
npm run build
firebase deploy --only hosting,firestore:rules,firestore:indexes
```
`firebase.json` is configured with SPA rewrites (`** → /index.html`) so all routes (`/entry`, `/live`, `/certificates`, `/admin/*`) resolve correctly.
