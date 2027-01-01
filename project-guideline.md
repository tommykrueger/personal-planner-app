# Project Guideline – Personal Development Planner

## 1. Project Overview

Build a modern, responsive web application for personal development planning and habit tracking.

The application allows users to create individual development plans consisting of multiple phases. Each phase contains configurable goals that users can track daily.

The application should help users establish new habits, monitor their progress and evaluate their achievements over time.

The first use case is a personal fitness and health improvement plan. However, the application must be designed as a universal development planner that can also support learning, nutrition, lifestyle changes and other personal goals.

### Core principles

- Simple and intuitive user experience.
- Mobile-first and responsive design.
- No unnecessary complexity.
- LocalStorage as the initial persistence layer.
- Strict TypeScript usage.
- Reusable Vue components.
- Clear separation of concerns.
- Architecture prepared for a future backend integration.

## 2. Technology Stack

Use the following technologies:

- Vue 3 with Composition API.
- TypeScript with strict mode.
- Vite.
- Pinia for application state management.
- Vue Router.
- CSS with CSS Variables.
- Chart.js for statistics and visualizations.
- Lucide icons.

Use npm as package manager.

Do not introduce additional dependencies without a clear technical reason.

## 3. Application Architecture

Organize the application into clearly separated modules.

Suggested structure:

src/
  assets/
  components/
    common/
    layout/
    plans/
    phases/
    goals/
    calendar/
    statistics/

  views/
    DashboardView.vue
    TodayView.vue
    CalendarView.vue
    PlansView.vue
    PlanDetailView.vue
    StatisticsView.vue
    SettingsView.vue

  stores/
    planStore.ts
    trackingStore.ts
    settingsStore.ts

  services/
    storage/
      StorageAdapter.ts
      LocalStorageAdapter.ts
    planService.ts
    trackingService.ts
    statisticsService.ts

  composables/
    useCalendar.ts
    useProgress.ts
    useDate.ts

  types/
    plan.ts
    phase.ts
    goal.ts
    tracking.ts
    settings.ts

  utils/
    date.ts
    calculations.ts
    validation.ts

  router/
    index.ts

  styles/
    variables.css
    global.css
    components.css

  App.vue
  main.ts

The structure can be adapted when necessary, but responsibilities must remain clearly separated.

## 4. Data Architecture

Use TypeScript interfaces for all application entities.

### DevelopmentPlan

A plan represents a complete personal development project.

Properties:
- id: string
- name: string
- description: string
- createdAt: string
- updatedAt: string
- status: 'draft' | 'active' | 'completed' | 'archived'
- phases: DevelopmentPhase[]

### DevelopmentPhase

A plan consists of multiple phases.

Properties:
- id: string
- planId: string
- name: string
- description: string
- order: number
- durationDays: number
- startDate: string | null
- endDate: string | null
- status: 'draft' | 'scheduled' | 'active' | 'completed'
- goals: DevelopmentGoal[]

### DevelopmentGoal

A goal defines an individual daily or recurring task.

Properties:
- id: string
- title: string
- description: string
- category: string
- type: 'boolean' | 'numeric'
- frequency: 'daily' | 'weekly' | 'custom'
- targetValue?: number
- unit?: string
- required: boolean
- order: number
- active: boolean

Examples:
- Drink at least 1 liter of water.
- Exercise for 30 minutes.
- Eat one piece of fruit.
- Avoid snacks during weekdays.

### DailyTracking

Daily tracking data must be stored separately from plan definitions.

Properties:
- id: string
- planId: string
- phaseId: string
- goalId: string
- date: string
- status: 'completed' | 'failed' | 'skipped' | 'pending'
- value?: number
- note?: string
- updatedAt: string

Use ISO date strings (YYYY-MM-DD) for calendar dates.

Use ISO timestamps for createdAt and updatedAt.

Important:
Never use mutable JavaScript Date objects as persistent data structures.

## 5. Persistence Layer

LocalStorage is the only persistence mechanism in the initial version.

However, do not access LocalStorage directly from Vue components or Pinia stores.

Implement an abstraction layer.

Example interface:

interface StorageAdapter {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
}

Implement:

LocalStorageAdapter

The application services must communicate with the storage layer through this abstraction.

Requirements:

- Centralized storage keys.
- JSON serialization and deserialization.
- Error handling for invalid JSON.
- Handling of unavailable or full LocalStorage.
- Storage schema versioning.
- Data migration support.
- No direct localStorage access outside the adapter.

Use separate storage namespaces for plans, tracking data and settings.

Future backend integration must be possible by implementing another persistence adapter without changing the UI components.

Do not implement a backend in the initial version.

## 6. State Management

Use Pinia.

Separate application state into logical stores:

### planStore

Responsible for:
- Creating plans.
- Editing plans.
- Deleting plans.
- Managing phases.
- Starting and completing phases.
- Managing goals.

### trackingStore

Responsible for:
- Recording daily goal status.
- Updating tracking entries.
- Retrieving daily tracking data.
- Retrieving phase tracking data.
- Managing daily notes.

### settingsStore

Responsible for:
- Application preferences.
- Theme settings.
- General configuration.

All persistent state changes must be saved through the appropriate service layer.

Avoid duplicating business logic between components and stores.

## 7. Main Application Features

### Dashboard

Display:
- Currently active plan.
- Current phase.
- Current progress.
- Today's goals.
- Recent activity.
- Upcoming phase milestones.

### Plan Management

Users can:
- Create new plans.
- Edit existing plans.
- Delete plans.
- Duplicate plans.
- Archive completed plans.

A plan can contain multiple phases.

### Phase Management

Users can:
- Create phases.
- Define phase duration.
- Define phase start dates.
- Add and edit goals.
- Reorder phases.
- Start a phase.
- Complete or repeat a phase.

Only one phase of a plan should be active at a time.

Starting a new phase must not automatically destroy previous tracking data.

### Daily Tracking

Display all goals scheduled for the selected date.

Support the following states:

- Completed.
- Failed.
- Skipped.
- Pending.

Users can optionally add notes.

Tracking data must be associated with the actual calendar date.

Users must be able to review and edit previous days.

### Calendar

Implement a monthly calendar view.

Display daily completion levels using visual indicators:

- Green: All applicable goals completed.
- Light green: Most goals completed.
- Yellow: Partially completed.
- Red: Low completion.
- Gray: No tracking data.

Clicking a calendar day opens its detailed tracking view.

Provide month navigation.

### Statistics

Calculate:
- Overall completion percentage.
- Completion percentage per goal.
- Completion percentage per category.
- Fully completed days.
- Partially completed days.
- Failed goals.
- Tracking consistency.
- Weekly and monthly trends.

Statistics must be calculated from actual tracking data.

Do not count pending or skipped goals as failed goals.

A day without tracking data must not automatically be interpreted as a failed day.

### Phase Evaluation

At the end of a phase, generate a summary containing:

- Phase duration.
- Number of documented days.
- Overall completion rate.
- Goal-specific completion rates.
- Best performing goals.
- Goals with the lowest completion rates.
- Personal notes.

Allow users to:
- Complete the phase.
- Repeat the phase.
- Adjust the next phase.
- Start the next phase.

Do not force users to achieve 100% completion.

## 8. Date and Calendar Logic

Date handling must be consistent throughout the application.

Important rules:

- Use local calendar dates.
- Avoid UTC conversion problems when calculating calendar days.
- Use YYYY-MM-DD for date-only values.
- Support month boundaries and leap years.
- Calculate phase end dates consistently.
- Prevent accidental duplicate tracking entries for the same goal and date.

Create reusable date utilities.

Do not implement date calculations independently in multiple components.

## 9. UI / UX Guidelines

Design a clean, modern and minimal application.

Visual direction:

- Modern dashboard.
- Light theme as default.
- Optional dark theme.
- Neutral background colors.
- Green as primary progress color.
- Clear typography.
- Consistent spacing.
- Rounded cards.
- Subtle borders and shadows.
- Responsive layouts.

The interface must work on:
- Desktop.
- Tablet.
- Smartphone.

Use reusable components for:
- Buttons.
- Cards.
- Form inputs.
- Progress bars.
- Badges.
- Modals.
- Empty states.
- Confirmation dialogs.

Provide useful feedback for all user actions.

Avoid unnecessary animations and visual clutter.

## 10. Validation and Error Handling

Implement validation for:
- Empty plan names.
- Invalid phase durations.
- Invalid start dates.
- Missing goal titles.
- Invalid numeric targets.
- Duplicate tracking entries.

Show understandable error messages.

Confirm destructive operations such as deleting plans or phases.

Never silently discard user data.

## 11. Future Backend Compatibility

The initial version must work completely offline and without a backend.

The architecture should allow future implementation of:

- PHP REST API.
- Database persistence.
- User authentication.
- Cloud synchronization.
- Multiple devices.

Keep persistence logic independent of the UI.

Do not introduce backend-specific dependencies into Vue components.

Do not implement authentication or API functionality until explicitly requested.

## 12. Development Rules for AI

When modifying the project:

1. Inspect the existing project structure before making changes.
2. Respect existing conventions.
3. Use TypeScript strict mode.
4. Avoid the use of `any`.
5. Prefer small, reusable components.
6. Keep business logic outside Vue templates.
7. Do not duplicate functionality.
8. Do not introduce unnecessary dependencies.
9. Do not rewrite working code without a clear reason.
10. Keep all components responsive.
11. Handle loading, empty and error states.
12. Test important business logic.

Before implementing larger features, explain the proposed changes and affected files.

Implement features incrementally.

After each implementation step:
- Check TypeScript errors.
- Run the production build.
- Fix regressions.
- Summarize the changes.

Do not implement features outside the requested scope.

## 13. Definition of Done

A feature is complete when:

- It works as expected.
- It is responsive.
- Data persists after page reload.
- TypeScript reports no errors.
- No existing functionality is broken.
- Error and empty states are handled.
- Components follow the project architecture.
