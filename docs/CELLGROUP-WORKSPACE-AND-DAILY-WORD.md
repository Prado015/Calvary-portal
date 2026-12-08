# Cellgroup workspace redesign + Daily Word

## What changed
**Frontend (live tree = `client/src/app/shared`, `features`, `core/services`, `core/utils`)**
- `features/cellgroups/cellgroup-shell.component.ts` – header + tabs + dialogs; child routes under `cellgroups/:id` (Overview, members, attendance, activities, mtm-fund, reports). `?year=` is kept in the URL.
- `features/cellgroups/tabs/*` – the six tabs. `features/cellgroups/dialogs/cellgroup-dialogs.component.ts` – every pop-up once (activity/attendance, MTM fund, leaders, edit cellgroup, activity details, delete confirms).
- `core/services/cellgroup-workspace.store.ts` – shared state; any save calls `reload()` so all tabs stay in sync.
- `shared/components/`: `cellgroup-header`, `cellgroup-navigation`, `background-customizer`, `member-details-drawer`, `daily-verse`, `charts/attendance-trend-chart`, `charts/year-compare-chart`.
- Daily Word card added to the sidebars of: `portal-layout` (now with a phone drawer), `admin-layout`, `ushering-shell`, `app-shell`.
- Settings → `daily-word-management.component.ts` (system admins only).
- `public/backgrounds/*.svg` – 4 preset header images.

**Backend**
- `models/Cellgroup.js`: optional `description`, `appearance{}` (defaults applied to old documents).
- `models/CellgroupActivity.js`: optional `title, startTime, venue, description, status` (missing status = completed).
- New: `CellgroupImage` (uploaded backgrounds/logos, separate collection), `DailyVerse`, `DailyWordConfig`.
- New endpoints: `PUT /api/cellgroups/:id/appearance`, `PUT|DELETE|GET /api/cellgroups/:id/image/:kind`, `/api/daily-word/*`.
- `GET /api/cellgroup-reports/:id` keeps every old key and adds `leadership, upcoming, recentActivities, canManage, canSeeFinance`, richer `summary`.

## Non-destructive database notes
No migration is required. Existing documents read the new fields' defaults. New indexes are created automatically on start
(`CellgroupActivity {cellgroup,status,date}`, `DailyVerse` unique published date, `CellgroupImage {cellgroup,kind}`).

## Behaviour changes to be aware of
- Duplicate activities (same cellgroup + date + type + title) are rejected with 409.
- Member contact/email/birthdate and MTM Fund data are no longer returned to users who neither manage the cellgroup nor are locked to it.
- Average attendance and counts now exclude scheduled/cancelled activities; `bible_study` members are counted.
- Daily Word stores public-domain translations only (KJV, WEB, ASV).
