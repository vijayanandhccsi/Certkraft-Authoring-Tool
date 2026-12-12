# design.md: CertKraft Studio

The visual rules for the CertKraft Studio web app (the authoring app). The look follows ExplicateX: a calm light workspace, a dark navy sidebar, blue/teal accents, a PowerPoint-style ribbon. Learner pages keep their own theme from each course's design settings; this file is only for the app's own screens.

## 1. Principles

1. **Calm and capable.** Light workspace, white panels, one strong blue for actions.
2. **Familiar.** Ribbon, outline, canvas and properties panel, as in PowerPoint, Storyline and ExplicateX.
3. **Tokens only.** No hard-coded colours, sizes or radii in components; use the tokens below.
4. **Lucide icons only.** No emoji as icons.
5. **Light mode only** for now.
6. **Accessible.** WCAG 2.2 AA contrast, full keyboard use, visible focus, 44 px touch targets.

## 2. Colour tokens

### App chrome

| Token            | Value   | Use                                          |
| ---------------- | ------- | -------------------------------------------- |
| `sidebar`        | #0F2236 | Left sidebar on Home                         |
| `sidebar-raised` | #17314D | Active and hover items in the sidebar        |
| `sidebar-border` | #24405F | Dividers and outlined buttons in the sidebar |
| `sidebar-ink`    | #FFFFFF | Text and icons in the sidebar                |
| `sidebar-muted`  | #B4C3D4 | Inactive sidebar items                       |
| `bg`             | #F4F6F9 | App background                               |
| `canvas-bg`      | #EAEFF5 | Area around the slide or page in the editor  |
| `surface`        | #FFFFFF | Cards, panels, ribbon, dialogs               |
| `border`         | #E2E8F0 | Card, panel and input borders                |
| `ink`            | #0F172A | Main text                                    |
| `ink-muted`      | #64748B | Secondary text, captions, placeholders       |

### Brand and actions

| Token               | Value   | Use                                                                       |
| ------------------- | ------- | ------------------------------------------------------------------------- |
| `primary`           | #155E8C | Primary buttons (Create course, + Add, Add block), active ribbon tab line |
| `primary-hover`     | #104B70 | Primary button hover                                                      |
| `primary-tint`      | #E6F1F8 | Selected card, selected tab, info banner background                       |
| `accent`            | #1AA3D9 | New course button, logo, highlights, selected thumbnail border            |
| `accent-hover`      | #1590C1 | Accent hover                                                              |
| `selection`         | #10B981 | Selected object on the canvas (outline and handles)                       |
| `timeline-playhead` | #DC2626 | Timeline playhead                                                         |

### Status

| Token     | Value                  | Use                   |
| --------- | ---------------------- | --------------------- |
| `success` | #047857 / tint #E1F6EC | Saved, valid, correct |
| `warning` | #B45309 / tint #FEF3C7 | Warnings              |
| `danger`  | #B42318 / tint #FDECEA | Errors, delete        |
| `info`    | #155E8C / tint #E6F1F8 | Info banners          |

### Course theme swatches (New course popup)

Ocean #0E5A8A, Blue #2563EB, Indigo #4F46E5, Violet #7C3AED, Pink #DB2777, Red #DC2626, Orange #EA580C, Green #16A34A, Teal #0F766E, Slate #334155.

Course cards on Home use the course's theme colour as a header band with the course initials in white.

## 3. Typography

Font: **Inter** (Google Fonts), fallback `Segoe UI, system-ui, sans-serif`. Code and JSON: **JetBrains Mono**.

| Style    | Size / line height | Weight                 | Use                                                         |
| -------- | ------------------ | ---------------------- | ----------------------------------------------------------- |
| Display  | 28 / 36            | 600                    | Home greeting ("Good evening")                              |
| H2       | 20 / 28            | 600                    | Section titles ("Start something new", "Recent")            |
| H3       | 16 / 24            | 600                    | Card titles, dialog titles, panel headings                  |
| Body     | 14 / 22            | 400                    | Default text                                                |
| Small    | 13 / 20            | 400                    | Card descriptions, field labels, ribbon labels              |
| Caption  | 12 / 16            | 400                    | Meta text ("3 lessons · 3 h ago"), status bar, group labels |
| Overline | 11 / 16            | 600, uppercase, 0.04em | "COURSE OUTLINE", panel group labels                        |

Weights used: 400, 500, 600 only.

## 4. Spacing, shape, elevation, motion

- Spacing unit 4 px: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Radius: control 6 px, card 8 px, dialog 10 px, pill 999 px.
- Border: 1 px solid `border`.
- Shadow: cards `0 1px 2px rgba(15,23,42,.06)`; dialogs `0 12px 32px rgba(15,23,42,.18)`; overlay behind dialogs `rgba(15,23,42,.45)`.
- Motion: 150–200 ms ease-out; respect `prefers-reduced-motion`.
- Focus ring: 2 px `accent`, 2 px offset, on every interactive element.

## 5. Layout

### Home

- Sidebar 240 px (64 px icon-only below 1024 px): logo, **+ New course** (accent, full width), Home, All courses, Samples, Import, Open package; bottom: Guide me, Help, user and Logout.
- Content: max width 1280 px, 40 px padding. Greeting + one-line subtitle, optional dismissible info banner, **Start something new** cards (5 across), **Recent** (count badge, search 240 px, grid/list toggle), **Samples**.
- Start card: 200 × 210, illustration area 100 px high on `bg`, title H3, description Small muted. Selected/hover: `primary-tint` background, `primary` border.
- Course card: 235 wide, 96 px colour band with initials (28 px, 600), then title (H3) and meta (Caption).

### New course popup

- 860 px wide dialog: header (title + close), Course title field, **Start with** cards (4 across, selected = `primary` border + `primary-tint`), **Theme colour** swatches (28 px circles, selected = 2 px ring), helper text, footer with Cancel (secondary) and **+ Create course** (primary).

### Editor

- **Ribbon** (top, 96 px): tabs File, Home, Insert, Design, Animations, Preview, Review, View, Help. Active tab = `primary` text with 2 px underline. Commands are icon + label, grouped with a caption label under each group (Course, Import, Share, Info) and 1 px dividers.
- **Course outline** (left, 220 px, collapsible): overline "COURSE OUTLINE" + lesson count, **+ Add** (primary, small), lessons as collapsible groups, slide thumbnails 16:9 with the selected one outlined in `accent`, **+ New slide** at the bottom.
- **Canvas** (centre, `canvas-bg`): slide 16:9 centred with a white surface; content lessons show a 720 px page column with the lesson title, "Author notes (not published)", **+ Add block** and **Quizzes & Assessments**.
- **Right panel** (360 px, collapsible): icon tabs with labels (Background, Objects on the slide, Animations & sounds, Triggers, Layers, More) for slides; text tabs (Lesson & navigation, Comments) for content lessons. A context card at the top says what is being edited.
- **Timeline** (bottom of the canvas area, 180 px, resizable): play, time readout, Length, Snap, S/M/L zoom, playhead in `timeline-playhead`, legend (persistent, timed, animation, event-driven).
- **Status bar** (28 px): lesson type and name, slide x of y, object count, lesson x of y; on the right a green dot + "All changes saved".

## 6. Components

- **Buttons:** primary (`primary` fill, white text), accent (`accent` fill, for New course only), secondary (white, `border`), ghost (text only, ribbon commands), danger. Height 36 px (32 px small, 44 px on touch). Icon 16 px, gap 8 px.
- **Inputs and selects:** 36 px high, `border`, radius 6, placeholder `ink-muted`.
- **Tabs:** underline style in the ribbon; pill style (`primary-tint`) in the right panel.
- **Cards:** `surface`, `border`, radius 8, shadow on hover only.
- **Dialogs:** header, scrollable body, footer with actions on the right; Escape closes; focus trapped.
- **Banners:** `primary-tint` background, `primary` text, action button on the right, close ×.
- **Toasts:** bottom-centre, dark (`ink`) with white text, 4 s.
- **Empty states:** icon, one sentence, one action.

## 7. Icons

Lucide, 16 px in buttons and ribbon, 20 px in panel tabs, 32 px in start cards, stroke 1.75.

## 8. Accessibility

- Text ≥ 4.5:1, large text and UI ≥ 3:1.
- Every control reachable by keyboard; ribbon tabs as a tablist; outline as a tree; canvas objects selectable with Tab and moved with arrow keys.
- Visible focus ring everywhere.
- Status messages in `role="status"`, errors in `role="alert"`.
