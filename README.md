# Personal Development Planner

## Development

Requirements: Node.js and npm.

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Apache Deployment

The `dist` build directory is the DocumentRoot. The included `.htaccess` file
routes Vue paths to `index.html`, so they remain accessible when the page is
reloaded directly. `mod_rewrite` must be enabled, and `AllowOverride FileInfo`
(or `AllowOverride All`) must be permitted for `dist`.
When adding routes, update the rule in `public/.htaccess`.

## Data Backups

Under **Settings → Data Management**, you can download all plans, including
their phases and goals, tracking entries, daily notes, and settings as UTF-8
JSON. The file contains personal data and should be stored securely. It can be
imported from the same section. The import displays a summary and, after
explicit confirmation, replaces **all** existing app data. We recommend
exporting the current data separately beforehand.

The backup contains `metadata` with the application name, `formatVersion`,
`storageVersion`, and `exportedAt`, as well as `data` with `plans`, `tracking`,
`dayNotes`, and `settings`. The format and storage versions must both be 1;
other versions are rejected. Files may be no larger than 10 MiB.
`exportService` reads exclusively through the existing `StorageService`;
`importService` validates the JSON, metadata, and all records using the
existing storage validators. Unknown fields in records are preserved; unknown
fields at the backup or metadata level are ignored. Invalid or incomplete
files are not written.

Before importing, the Storage Service saves the existing data as a recovery
point in the same LocalStorage. If there is not enough space, nothing is
overwritten. After a write error, recovery is attempted. If recovery also
fails, the recovery point is retained and applied again on the next app start;
until then, further storage access is blocked. LocalStorage does not provide
transactions across multiple keys: simultaneous access from other tabs or a
persistent storage failure can prevent recovery. Therefore, close other app
tabs before importing and download a separate backup. The stores are updated
only after a successful import. No other browser data is exported or replaced.

## Data Model

The interfaces are in `src/types/`: `DevelopmentPlan`, `DevelopmentPhase`,
`DevelopmentGoal`, `DailyTracking`, and `UserSettings`. Calendar dates use
`YYYY-MM-DD`; timestamps use ISO 8601 with a time zone. IDs must be non-empty
strings; when new records are created, they must receive a unique ID, for
example using `crypto.randomUUID()`. Phases and goals may also contain
`createdAt` and `updatedAt`, and tracking entries may contain `createdAt`.
These metadata fields are optional so that data remains valid according to the
original guideline. Settings are a single record without their own ID and may
contain `updatedAt`.

## Persistence

- `src/services/storage/StorageAdapter.ts` defines the replaceable interface.
  `get` returns `null` when a key is missing; therefore, stored JSON `null` is
  not allowed and is treated as an error.
- `LocalStorageAdapter.ts` encapsulates the only direct LocalStorage access
  and JSON handling. `StorageError.ts` distinguishes invalid data or JSON,
  unavailable storage, storage limits, serialization errors, and version
  errors.
- `storageKeys.ts` defines separate keys for the version, plans, tracking, and
  settings. `validation.ts` checks the stored structure, date formats, and
  duplicate IDs within each entity type. This does not replace subsequent
  business validation.
- `StorageService.ts` reads and writes typed records through the adapter.
  `index.ts` provides the application instance. Business logic belongs in
  separate services, not in the adapter.
- `src/main.ts` initializes storage and stores before the app starts. If an
  error occurs, a notice is displayed and the cause is also logged to the
  browser console.

## State Management

| Store (`src/stores/`) | Service (`src/services/`) | Actions |
| --- | --- | --- |
| `planStore` | `planService` | load, create, edit, activate, archive, duplicate, delete; getters `activePlan`, `planById` |
| `trackingStore` | `trackingService` | load, `recordGoal` (create or update), `updateEntry`, `saveNote`; getters `entriesByDate`, `entriesByPhase` |
| `settingsStore` | `settingsService` | load, `updateSettings`, `setTheme`; getter `theme` |

- `initializeStores(pinia)` checks storage and synchronously loads all stores
  once per Pinia instance, before mounting.
- Before each change, services read the stored state and write only when
  something has actually changed. Stores update their state only after a
  successful write. Changes from other browser tabs appear only after a
  change in the relevant store or after reloading the page.
- Changes are made exclusively through store actions; direct state mutations
  are not persisted.
- Errors are thrown as `ServiceError` (`not-found`, `validation`) or
  `StorageError` and must subsequently be displayed by the UI.

### Rules

- At most one plan can be active. Activating a plan changes the previous one
  to `draft`.
- Deleting a plan also removes its tracking data. The UI must ask for
  confirmation first.
- Duplicates receive new IDs, the `draft` status, no dates, and no tracking.
- There can be at most one tracking entry per goal and date. Notes belong to
  that entry.

## Plan Management

- `/plans` (`PlansView`): overview, create plans, edit plans, and delete plans.
- `/plans/:planId` (`PlanDetailView`): manage phases and goals, and start and
  complete phases.
- Phase and goal logic is in `phaseService`; actions are in `planStore`.
  Forms and services use the same validations from
  `src/utils/validation.ts`.
- A plan can have at most one active phase. Starting a phase completes the
  previously active phase and activates the plan.
- End date = start date + duration − 1 day (both the start and end dates count).
  When completing a phase early, the planned end date remains unchanged.
- Deleting a phase also removes its tracking data.
- Plan progress is the proportion of completed phases.

## Daily View

`/today` (`TodayView`) shows the goals for a calendar day in the active plan.

- The relevant phase is the started phase whose date range includes the
  selected date; if ranges overlap, the phase with the later start date takes
  precedence. The logic is in `dayService`.
- For now, all frequencies are displayed as daily.
- Daily progress = completed / (all goals − skipped). Pending goals and days
  without tracking are not considered failures.
- Future days are read-only; `trackingService` rejects changes.
- Daily notes (`DayNote`, one per plan and date) are stored under
  `personal-development-planner:day-notes` and are deleted with the plan.

## Calendar

`/calendar` (`CalendarView`) displays the active plan's months (weeks start on
Monday).

- Colors: 100%, 75% or higher, 40% or higher, and below 40%; calculated from
  the goals applicable on that day, as in the daily view (skipped goals are
  excluded).
- Gray indicates nothing documented, only pending goals, no phase, or all
  goals skipped.
- `useCalendar` provides the month grid; `calendarService` evaluates each day.
- Clicking a day opens `/today?date=YYYY-MM-DD`.
- Phases completed early are considered active only through `completedAt`.
  Phases without this field (older data) are considered active through their
  planned end date.

## Statistics

Calculations are in `services/statisticsService.ts`. The dashboard displays
metrics for the active plan; `/statistics` shows results for each started
phase. Charts are rendered by `components/statistics/BaseChart.vue` (Chart.js
is loaded on demand).

- Only documented days (at least one status other than `pending`) up to and
  including today are counted. Other days appear as gaps, not as 0%.
- Goal completion: completed / (completed + failed + pending), summed across
  all goal-days. Skipped goals are excluded; if there are no countable goals,
  “–” is displayed.
- Phase progress is time-based (day x of y).
- Streaks count consecutive documented days with 100% completion across all
  phases of the plan. Undocumented days and days when all goals were skipped
  do not break a streak; today breaks it only if there is a failure.
- Phase reports also show daily notes from the phase's date range.
- Weekly (starting Monday) and monthly trends cover all started phases of the
  plan; counts are summed instead of averaging daily values.

### Initialization and Schema Version

Schema version 1 stores the version separately as a JSON number. Initialization
checks the version and **all** existing data before adding any missing default
records. Existing valid values are not rewritten. If the version is missing,
existing data is accepted only if it conforms to schema 1, after which the
version is added. The version is written last; initialization can be retried
after a write error. LocalStorage does not provide transactions across multiple
keys.

Invalid or unknown older and newer versions are not automatically overwritten
or reset. There are no previously released schema versions yet, so no data
formats require migration. For future changes, an explicit, tested migration
must be added before increasing the version; unknown versions remain blocked
until then.

Errors from read, write, and delete operations are propagated as
`StorageError`. In particular, invalid data and insufficient storage are not
reported as empty data or successful writes. The adapter and service can be
replaced for tests or a future persistence solution.
