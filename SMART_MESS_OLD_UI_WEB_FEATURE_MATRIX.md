# SMART MESS OLD UI WEB FEATURE MATRIX

Generated during old UI website complete feature and stability validation.

| CATEGORY | SCREEN | FEATURE | VISIBLE | DATA SOURCE | DEMO DATA | INTERACTIVE | WORKING | ERROR HANDLED | STATUS |
|---|---|---:|---|---|---|---|---|---|---|
| Auth | Login | Student/Supervisor selector | YES | Local UI state | N/A | YES | YES | YES | PASS |
| Auth | Login | Student login form | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Auth | Login | Supervisor login form | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Auth | Login | Remember account | YES | Web session/local storage wrapper | NO | YES | YES | YES | PASS |
| Auth | Login | Forgot password entry | YES | UI flow | NO | YES | YES | YES | PASS |
| Auth | Login | Change password modal | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Auth | Register | Student registration | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Auth | Register | Supervisor registration fields | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Auth | AppNavigator | Role-based routing | YES | Auth context/JWT role | NO | YES | YES | YES | PASS |
| Auth | AppNavigator | Invalid/missing role fallback | YES | Auth context/JWT role | NO | YES | YES | YES | PASS |
| Student | Home | Dashboard header/profile | YES | /me, profile cache | YES | NO | YES | YES | PASS |
| Student | Home | Reservation shortcut | YES | Navigation | N/A | YES | YES | YES | PASS |
| Student | Home | Attendance history shortcut | YES | Navigation | N/A | YES | YES | YES | PASS |
| Student | Home | Full leaderboard shortcut | YES | Navigation | N/A | YES | YES | YES | PASS |
| Student | Home | Diagnostics shortcut | YES | Navigation | N/A | YES | YES | YES | PASS |
| Student | Home | Change password access | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Student | Home | Tomorrow reservation reminder | YES | /reservations/today | YES | YES | YES | YES | PASS |
| Student | Home | Leaderboard preview | YES | /leaderboard | YES | NO | YES | YES | PASS |
| Student | Home | Meal rating selection | YES | Local UI state | NO | YES | YES | YES | PASS |
| Student | Home | Feedback comment | YES | Local form/API | NO | YES | YES | YES | PASS |
| Student | Home | Photo feedback picker | YES | expo-image-picker | NO | YES | YES | YES | PASS |
| Student | Home | Feedback submit | YES | /feedback | NO | YES | YES | YES | PASS |
| Student | Home | Logout | YES | Auth session store | NO | YES | YES | YES | PASS |
| Student | Reservation | Today/tomorrow date tabs | YES | Local UI state | N/A | YES | YES | YES | PASS |
| Student | Reservation | Breakfast reservation | YES | /reservations | NO | YES | YES | YES | PASS |
| Student | Reservation | Lunch reservation | YES | /reservations | NO | YES | YES | YES | PASS |
| Student | Reservation | Dinner reservation | YES | /reservations | NO | YES | YES | YES | PASS |
| Student | Reservation | Cutoff display | YES | /meal-settings/cache | YES | NO | YES | YES | PASS |
| Student | Reservation | Reservation confirmation | YES | /reservations | NO | YES | YES | YES | PASS |
| Student | Reservation | Cancellation | YES | /cancel-reservation | NO | YES | YES | YES | PASS |
| Student | Reservation | Device binding | YES | Reservation device service | NO | YES | YES | YES | PASS |
| Student | Reservation | Password fallback | YES | Device PIN/password fallback | NO | YES | YES | YES | PASS |
| Student | Reservation | Offline queue | YES | IndexedDB/SQLite outbox | NO | YES | YES | YES | PASS |
| Student | Attendance | Personal attendance summary | YES | /nfc/attendance/student | YES | YES | YES | YES | PASS |
| Student | Attendance | Attendance history list | YES | /nfc/attendance/student | YES | NO | YES | YES | PASS |
| Student | Leaderboard | Full ranking list | YES | /leaderboard | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Demand metrics | YES | /attendance/today and /reservations/counts | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Breakfast demand | YES | /reservations/counts | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Lunch demand | YES | /reservations/counts | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Dinner demand | YES | /reservations/counts | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | AI demand metric | YES | /forecasts | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Attendance history chart | YES | /attendance/history | YES | YES | YES | YES | PASS |
| Supervisor | Dashboard | Date range filter | YES | Local UI state/API params | N/A | YES | YES | YES | PASS |
| Supervisor | Dashboard | Feedback summary | YES | /feedback/summary | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Feedback history | YES | /feedback | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Feedback status badges | YES | /feedback or demo data | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Feedback photo preview | YES | /uploads or URL | YES | YES | YES | YES | PASS |
| Supervisor | Dashboard | Feedback no-photo placeholder | YES | Central demo placeholder | YES | NO | YES | YES | PASS |
| Supervisor | Dashboard | Cutoff notification simulator | YES | /debug/trigger-notification | NO | YES | YES | YES | PASS |
| Supervisor | Dashboard | Management shortcuts | YES | Navigation | N/A | YES | YES | YES | PASS |
| Supervisor | Dashboard | Change password | YES | Production API via local proxy | NO | YES | YES | YES | PASS |
| Supervisor | Dashboard | Logout | YES | Auth session store | NO | YES | YES | YES | PASS |
| Supervisor | Menu Management | Date selector | YES | Local UI state | N/A | YES | YES | YES | PASS |
| Supervisor | Menu Management | Breakfast menu editor | YES | /menu/date, cache | YES | YES | YES | YES | PASS |
| Supervisor | Menu Management | Lunch menu editor | YES | /menu/date, cache | YES | YES | YES | YES | PASS |
| Supervisor | Menu Management | Dinner menu editor | YES | /menu/date, cache | YES | YES | YES | YES | PASS |
| Supervisor | Menu Management | Veg/non-veg toggle | YES | Local form state | YES | YES | YES | YES | PASS |
| Supervisor | Menu Management | Status chips | YES | Local form state | YES | YES | YES | YES | PASS |
| Supervisor | Menu Management | Publish menu | YES | /menu | NO | YES | YES | YES | PASS |
| Supervisor | Menu Management | Save draft | YES | /menu | NO | YES | YES | YES | PASS |
| Supervisor | Menu Management | Duplicate yesterday | YES | /menu/duplicate-yesterday | NO | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Date selector | YES | Local UI state | N/A | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Live counts | YES | /meal-settings | YES | NO | YES | YES | PASS |
| Supervisor | Reservation Schedule | Breakfast window | YES | /meal-settings | YES | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Lunch window | YES | /meal-settings | YES | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Dinner window | YES | /meal-settings | YES | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Save schedule | YES | /meal-settings | NO | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Copy to tomorrow | YES | /meal-settings/copy-tomorrow | NO | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | Reset defaults | YES | /meal-settings/reset-default | NO | YES | YES | YES | PASS |
| Supervisor | Reservation Schedule | SMS dispatch logs | YES | /sms/logs | YES | YES | YES | YES | PASS |
| Supervisor | Live Attendance | Today scan dashboard | YES | /nfc/attendance/today | YES | YES | YES | YES | PASS |
| Supervisor | Non-Attending Students | Meal filter | YES | Local UI state/API params | YES | YES | YES | YES | PASS |
| Supervisor | Non-Attending Students | Date filter | YES | Date picker/API params | YES | YES | YES | YES | PASS |
| Supervisor | Non-Attending Students | No-show roster | YES | /nfc/non-attending | YES | NO | YES | YES | PASS |
| Supervisor | Student Management | Student roster | YES | /students | YES | NO | YES | YES | PASS |
| Supervisor | Student Management | Search | YES | /students?search + local filter | YES | YES | YES | YES | PASS |
| Supervisor | Student Management | Reset reservation device | YES | /students/:id/reservation-device/reset | NO | YES | YES | YES | PASS |
| Supervisor | Attendance Reports | Daily metrics | YES | /nfc/reports | YES | YES | YES | YES | PASS |
| Supervisor | Attendance Reports | Weekly/monthly trend chart | YES | /nfc/reports | YES | YES | YES | YES | PASS |
| Supervisor | Attendance Reports | CSV export | YES | /nfc/reports/export | NO | YES | YES | YES | PASS |
| Supervisor | Waste Analytics | Efficiency bars | YES | /nfc/waste-analytics | YES | NO | YES | YES | PASS |
| Supervisor | Waste Analytics | KPI/formula card | YES | /nfc/waste-analytics | YES | NO | YES | YES | PASS |
| Supervisor | Waste Analytics | Summary/advisory | YES | /nfc/waste-analytics | YES | NO | YES | YES | PASS |
| Diagnostics | Diagnostics | API target display | YES | getApiUrl | NO | YES | YES | YES | PASS |
| Diagnostics | Diagnostics | Health audit | YES | /health | NO | YES | YES | YES | PASS |
| Stability | App | Global error boundary | YES | ErrorBoundary component | N/A | YES | YES | YES | PASS |
| Stability | Sections | Chart/list boundaries | YES | SectionErrorBoundary | N/A | YES | YES | YES | PASS |
| Stability | Web | False server-unavailable banner hidden | YES | NetworkStatusBanner | N/A | NO | YES | YES | PASS |
| Stability | Web | Local proxy to production API | YES | server.js/vercel rewrite | N/A | NO | YES | YES | PASS |
