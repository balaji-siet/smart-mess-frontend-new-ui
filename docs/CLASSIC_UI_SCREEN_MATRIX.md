# SMART MESS classic UI reconciliation matrix

This audit keeps the current screen logic authoritative. The presentation is marked mixed where the screen still contains newer dark/neon visual tokens or layouts.

| Screen | Current presentation | Functional features retained | Action |
|---|---|---|---|
| Login | Mixed | role tabs, password visibility, remember account, One Tap/biometric flow, reset | Reconcile visual shell only; remove standalone fingerprint action if present |
| Register | Mixed | backend registration and validation | Restore classic form/card styling |
| Student Dashboard | Mixed | profile, reminders, feedback/photo upload, reservation and leaderboard navigation, offline state | Keep logic; restore classic card hierarchy and dashboard button-only participants |
| Meal Reservation | Mixed | backend availability/cutoff, date/time pickers, queue, reserve/cancel | Keep handlers; restore classic meal cards and yellow accents |
| Attendance | Mixed | attendance API and role routing | Restore classic header/cards |
| Leaderboard | Mixed | leaderboard API and ranking | Keep ranking module; do not render it on dashboard |
| Top Hostel Participants | Mixed | dedicated leaderboard route | Keep route and backend data; classic module presentation |
| Notifications | Mixed | cached/backend notifications and read state | Classic list/card presentation |
| Change Password | Mixed | backend change-password flow | Classic modal/form presentation |
| Profile | Mixed | profile fetch and photo upload | Classic profile card and upload control |
| Supervisor Dashboard | Mixed | counts, charts, history, notifications, zero fallbacks | Classic metrics/cards; preserve all data states |
| Menu Management | Mixed | menu CRUD, publish/reset, notifications | Classic form/action cards |
| Reservation Schedule | Mixed | schedule/cutoff CRUD, date/time pickers | Classic schedule form |
| Live Attendance | Mixed | live attendance API/NFC dashboard | Classic table/card layout |
| Non-Attending Students | Mixed | no-show API and reporting | Classic list/empty state |
| Student Management | Mixed | student directory and management actions | Classic table/card styling |
| Attendance Reports | Mixed | report filters, export/history | Classic report cards |
| Waste Analytics | Mixed | waste metrics and analytics | Classic charts/cards |
| Diagnostics | Mixed | backend/network diagnostics | Classic diagnostics cards |

## Reconciliation boundary

Only JSX presentation, styles, colors, typography, card containers, and presentation-only icons may change. API calls, state, hooks, handlers, validation, navigation, offline services, biometric logic, notification logic, and backend payloads must remain intact.
