# SMART MESS — Permanent Feature Protection & Regression Checklist

> **CRITICAL RULE FOR ALL FUTURE DEVELOPMENT & UI REDESIGNS:**
> UI changes may modify styles, layout, color palettes, typography, cards, icons, and micro-animations.
> **UI changes must NEVER remove, comment out, mock, or alter without explicit requirement:**
> - API calls & endpoints
> - Action handlers (`onPress`, submission, cancellation, refresh)
> - Component state & React hooks (`useEffect`, `useFocusEffect`, polling timers)
> - Navigation targets and routes in `AppNavigator.tsx`
> - Input validation & security gates
> - Authentication & role isolation logic
> - Offline SQLite operations, repositories, and sync queue
> - Dynamic reservation window calculations & cutoff enforcement
> - Role-based routing contracts
> - Database operations and schema caches

---

## 1. Active User-Facing Screen Inventory (All 15 Required Screens)

| # | Screen Name | Component | Access Role | Navigation Entry Point | Status |
|---|---|---|---|---|---|
| 1 | Login | `LoginScreen.tsx` | Unauthenticated | App Root / Auth Stack | **PRESENT** |
| 2 | Register | `RegisterScreen.tsx` | Unauthenticated | Login → "Create Account" | **PRESENT** |
| 3 | Student Dashboard | `HomeScreen.tsx` | Student | Login → Role Routing (`isStudent`) | **PRESENT** |
| 4 | Meal Reservation | `ReservationScreen.tsx` | Student / Supervisor | Home → "Reserve", Quick Actions → "Schedule" | **PRESENT** |
| 5 | Mess Attendance | `AttendanceScreen.tsx` | Student / Supervisor | Home → "Attendance", Supervisor → "History" | **PRESENT** |
| 6 | Leaderboard | `LeaderboardScreen.tsx` | Student / Supervisor | Home → "Leaderboard" (tab & quick action) | **PRESENT** |
| 7 | Supervisor Dashboard | `SupervisorDashboardScreen.tsx` | Supervisor | Login → Role Routing (`isSupervisor`) | **PRESENT** |
| 8 | Menu Management | `MenuManagementScreen.tsx` | Supervisor | Supervisor Dashboard → "Menu Setup" | **PRESENT** |
| 9 | Reservation Schedule | `ReservationScheduleScreen.tsx` | Supervisor | Supervisor Dashboard → "Cutoffs / Schedules" | **PRESENT** |
| 10 | Live Attendance | `NfcAttendanceDashboardScreen.tsx` | Supervisor | Supervisor Dashboard → "Live Mess Attendance" | **PRESENT** |
| 11 | Non-Attending Students | `NonAttendingStudentsScreen.tsx` | Supervisor | Supervisor Dashboard → "No-Show Monitoring" | **PRESENT** |
| 12 | Attendance Reports | `AttendanceReportsScreen.tsx` | Supervisor | Supervisor Dashboard → "Reports / Attendance" | **PRESENT** |
| 13 | Waste Analytics | `WasteAnalyticsScreen.tsx` | Supervisor | Supervisor Dashboard → "Analytics / Waste" | **PRESENT** |
| 14 | Student Management | `StudentManagementScreen.tsx` | Supervisor | Supervisor Dashboard → "Students Directory" | **PRESENT** |
| 15 | Diagnostics | `DiagnosticsScreen.tsx` | Student / Supervisor / Login | Login Settings / Supervisor Tools | **PRESENT** |

---

## 2. Student Feature Checklist

- [x] **Student Login**: Roll number & password authentication against `/api/login`.
- [x] **Student Registration**: Name, roll number, hostel room, department, year, password against `/api/register`.
- [x] **Student Dashboard (`HomeScreen`)**:
  - Live meal overview with meal selector pills (Breakfast, Lunch, Dinner).
  - Dynamic Serving Time & Cutoff Time display formatted via `scheduleUtils.ts`.
  - Student sustainability points / XP counter badge.
  - Quick action buttons (Schedule, Attendance, XP Board, Alerts).
  - Bottom navigation pill bar (Today, Reserve, Leaderboard, Sign Out).
- [x] **Meal Reservation (`ReservationScreen`)**:
  - Meal reservation toggles for Breakfast, Lunch, Dinner.
  - Dynamic OPEN / CLOSED status calculation based on live server schedule.
  - Reservation cutoff countdown timer.
  - Cancellation capability when window is open.
  - Duplicate reservation protection.
- [x] **Mess Attendance History (`AttendanceScreen`)**:
  - Pulls authenticated student's attendance records from `/api/nfc/attendance/me`.
  - Displays check-in timestamps and meal verification tags.
- [x] **Leaderboard (`LeaderboardScreen`)**:
  - Displays hostel rankings based on low wastage XP.
- [x] **Remember Account & Biometrics**:
  - Secure credential storage via `expo-secure-store`.
  - Fingerprint / Biometric authentication via `expo-local-authentication`.
  - One-tap quick login for remembered accounts.
- [x] **Offline Capabilities**:
  - SQLite cached profile, menu, and reservation reads (`expo-sqlite`).
  - Offline reservation queue via `offlineOperationRepository`.
  - Reconnect synchronization via `offlineSyncService` and `networkService`.
  - `NetworkStatusBanner` indicating connectivity state.

---

## 3. Supervisor Feature Checklist

- [x] **Supervisor Login**: Password-based supervisor credentials against `/api/login`.
- [x] **Supervisor Dashboard (`SupervisorDashboardScreen`)**:
  - Real-time reserved demand counts for Breakfast, Lunch, Dinner (`todayCounts`).
  - Live demand metrics cards with refresh capability.
  - Complete 10-tile Management Tools Grid:
    1. Menu Setup (`MenuManagement`)
    2. Cutoffs & Timings (`ReservationSchedule`)
    3. Student Directory (`StudentManagement`)
    4. Mess Reports (`AttendanceReports`)
    5. Waste Analytics (`WasteAnalytics`)
    6. No-Show List (`NonAttendingStudents`)
    7. Live Mess Attendance (`NfcAttendanceDashboard`)
    8. Student Attendance History (`Attendance`)
    9. XP Leaderboard (`Leaderboard`)
    10. System Diagnostics (`Diagnostics`)
- [x] **Menu Management (`MenuManagementScreen`)**:
  - Dishes and items editor for all three meal slots.
  - Offline write protection (blocks modifications if network is unavailable).
- [x] **Reservation Schedule (`ReservationScheduleScreen`)**:
  - Meal serving time editor.
  - Reservation cutoff hours and minutes configuration.
  - Active toggle synchronization with backend.
- [x] **Live Mess Attendance (`NfcAttendanceDashboardScreen`)**:
  - Live counter of scanned students.
  - Scanned vs. reserved percentage display.
- [x] **No-Show List (`NonAttendingStudentsScreen`)**:
  - Filterable list of students who reserved but did not attend.
- [x] **Attendance Reports (`AttendanceReportsScreen`)**:
  - Daily and weekly meal attendance aggregations.
- [x] **Waste Analytics (`WasteAnalyticsScreen`)**:
  - Food wastage trends, reduction percentage, and variance calculations.
- [x] **Student Management (`StudentManagementScreen`)**:
  - Searchable student directory with department and hostel filters.
- [x] **Diagnostics (`DiagnosticsScreen`)**:
  - Endpoint latency test, database reachability, and JWT token verification.

---

## 4. Security & Role Isolation Checklist

- [x] **JWT Storage**: Tokens stored securely in `AsyncStorage` / `SecureStore`.
- [x] **Role Separation**:
  - `isSupervisor` routes strictly to the Supervisor Stack.
  - `isStudent` routes strictly to the Student Stack.
  - Missing, invalid, or corrupted role falls back safely to `LoginScreen`.
  - Supervisor never unintentionally defaults to Student view.
- [x] **Offline Login Protection**: Fresh unauthenticated logins are blocked while offline.
- [x] **Biometrics Protection**: No raw biometric data stored; authenticated via OS Secure Enclave / Keystore.

---

## 5. Infrastructure & Environment Checklist

- [x] **Expo SDK 54**: `expo@~54.0.36`, `expo-modules-core@3.0.30`.
- [x] **Native Compatibility**:
  - `expo-crypto@~15.0.9` (prevents fatal `AnyTypeCache` crash).
  - `expo-sqlite@~16.0.10` (prevents fatal SQLite binding crash).
- [x] **Production API**:
  - Base URL defaults strictly to `https://bava-backend.onrender.com/api`.
  - Invalid emulator IP overrides (`10.0.2.2`, `127.0.0.1`, `localhost`) are automatically purged from storage on launch.
- [x] **Android Build Toolchain**:
  - NDK `27.1.12297006` configured with CMake.
  - Debug signing allowed without breaking release fail-closed configuration.
