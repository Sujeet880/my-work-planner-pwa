# My Work Planner — Unified Design System

Authoritative design-system specification for My Work Planner across Owner Workspace, Client Portal, Authentication, Settings, and PWA shells.

## 1. Visual Philosophy
Clean, light, focused productivity workspace inspired by the structural discipline of Linear, fast capture of Todoist, intentional planning of Sunsama, readable tracking of Toggl Track, and progressive disclosure of Notion.

Avoid glassmorphism, backdrop blurs over content cards, decorative gradients on operational surfaces, oversized `24px–28px` card radii, excessive colored shadows, decorative illustrations, shouty uppercase section headings, and pill-shaped action buttons.

## 2. Color Tokens (`src/index.css` `@theme`)

| Role | Token | Hex | Contrast Note (WCAG 2.2 AA) |
| :--- | :--- | :--- | :--- |
| Primary Action / Active / Focus | `--color-primary` | `#2563EB` | White text on `#2563EB`: 5.17:1 (AA) |
| Primary Hover | `--color-primary-hover` | `#1D4ED8` | White text on `#1D4ED8`: 6.70:1 (AA) |
| Primary Pressed | `--color-primary-pressed` | `#1E40AF` | White text on `#1E40AF`: 8.72:1 (AAA) |
| Primary Subtle Surface | `--color-primary-subtle` | `#EFF6FF` | `#1D4ED8` text on `#EFF6FF`: 6.13:1 (AA) |
| Application Canvas | `--color-canvas` | `#F8FAFC` | Grounded subtle cool slate |
| Primary Surface | `--color-surface` | `#FFFFFF` | Cards, panels, inputs, dialogs |
| Secondary / Hover Surface | `--color-surface-subtle` | `#F1F5F9` | Subtle segmented tracks, hover rows |
| Standard Border | `--color-border` | `#E2E8F0` | Primary structural separation |
| Strong Border | `--color-border-strong` | `#CBD5E1` | Interactive inputs & active borders |
| Primary Text | `--color-text-primary` | `#0F172A` | 17.85:1 on white |
| Secondary Text | `--color-text-secondary` | `#475569` | 7.58:1 on white |
| Muted / Metadata Text | `--color-text-muted` | `#64748B` | 4.76:1 on white / 4.56:1 on `#F8FAFC` (AA) |
| Success Text / Surface | `--color-success` / `-soft` | `#15803D` / `#DCFCE7` | 4.86:1 on `#DCFCE7` (AA) |
| Warning Text / Surface | `--color-warning` / `-soft` | `#92400E` / `#FEF3C7` | 6.62:1 on `#FEF3C7` (AA) |
| Danger Text / Surface | `--color-danger` / `-soft` | `#B91C1C` / `#FEE2E2` | 5.44:1 on `#FEE2E2` (AA) |
| Info Text / Surface | `--color-info` / `-soft` | `#1D4ED8` / `#DBEAFE` | 5.26:1 on `#DBEAFE` (AA) |

Use blue intentionally for primary actions, selected navigation, running timer state, relevant links, and keyboard focus rings. Never rely solely on color to communicate priority, completion, overdue state, or integration errors.

## 3. Typography (`Inter` + System Sans Stack)
- **Large Page Title**: `28px / 36px`, `font-semibold`, `-0.02em` tracking
- **Standard Page Title**: `24px / 32px`, `font-semibold`, `-0.015em` tracking
- **Section Heading**: `20px / 28px`, `font-semibold`
- **Subsection Heading**: `16px / 24px`, `font-semibold`
- **Task / Card Title**: `14px–16px`, `font-medium`
- **Standard Body**: `14px / 20px`
- **Supporting Text**: `13px / 18px`
- **Metadata**: `12px / 16px`
- **Tabular Numerals**: `.tabular-nums-strict` required on all timers, durations, counts, calendar times, and numerical metrics.

Use sentence case consistently across headings, form labels, and buttons. Reserve uppercase strictly for compact calendar column day headers (`Mon`..`Sun`) if needed.

## 4. Spacing (4px Base Grid)
`XS: 4px`, `SM: 8px`, `MD: 12px`, `LG: 16px`, `XL: 24px`, `2XL: 32px`, `3XL: 40px`, `4XL: 48px`.
- Desktop page padding: `24px–32px`
- Tablet page padding: `20px–24px`
- Mobile page padding: `16px`
- Related form field gap: `16px`; group gap: `24px`

## 5. Corner Radii & Elevation
- **Small controls / badges / tags**: `6px` (`rounded-md`)
- **Buttons & inputs**: `8px` (`rounded-lg`)
- **Cards, panels, rows**: `12px` (`rounded-xl`)
- **Dialogs & overlays**: `14px` (`rounded-[14px]`)
- **Avatars / timer indicators**: `9999px` (`rounded-full`)

Elevation communicates layer hierarchy only:
- **Level 0**: Canvas & flat workspace sections
- **Level 1**: Cards & primary panels (`1px solid #E2E8F0` + `--shadow-level-1`)
- **Level 2**: Dropdowns, popovers (`1px solid #E2E8F0` + `--shadow-level-2`)
- **Level 3**: Dialogs, confirmation sheets (`1px solid #CBD5E1` + `--shadow-level-3`)

## 6. Component & Overlay Behavior
- **Buttons**: `primary`, `secondary`, `outline`, `ghost`, `destructive`, `success`, `icon` sizes `sm | md | lg | icon`. Use specific verbs (`Create task`, `Save changes`, `Stop & save`).
- **Dialogs (`useDialogAccessibility`)**: LIFO stack isolates `Escape` to topmost dialog only; focus moves into dialog on open (without stealing page return target via React `autoFocus`); `Tab`/`Shift+Tab` stay trapped inside; background scroll locks; closing restores focus to original page opener. Nested `Discard Changes?` focuses `Keep editing` by default.
- **Motion**: `100–150ms` micro-interactions, `120–180ms` menus, `180–250ms` dialogs; strictly honors `prefers-reduced-motion`.

## 7. Terminology & Progressive Disclosure
- **Scopes**: `Today`, `Upcoming`, `Unscheduled` (`?tab=inbox`), `Open Tasks` (`?tab=all`), `Completed`, `Archived`, `Client Inbox`.
- **Distinctions**: Separate task **estimate** (`plannedDurationMinutes`) from **reserved calendar time** (`scheduledStartTime` / `task_calendar_blocks`), and **active unsaved time** from **saved tracked time**.
- **Information Levels**: Surface Level 1–2 information immediately; keep secondary configuration in labeled expandable sections (`TaskFormModal`); exclude internal DB/RPC/backend terminology from user-facing UI.
