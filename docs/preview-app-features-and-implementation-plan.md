# CertKraft Authoring Tool: Features and Implementation Plan

Goal: turn preview.certkraft.com into a web-based e-learning authoring tool with the UI/UX of ExplicateX and the strongest features of Articulate Storyline 360. No Windows app.

## 0. What the app produces

The app has two outputs. Both are stored as JSON, so AI Chat, validation and version history work the same way for each.

| Output                | Built in                                                                  | Saved as                                                | Final output                                          |
| --------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| **Slide-based video** | Slide lesson editor (canvas, timeline, narration, characters, animations) | Slide JSON (slides, objects, timeline, audio, captions) | MP4 rendered with HyperFrames                         |
| **Block-based page**  | Content lesson editor (Add block, Quizzes & Assessments)                  | Page JSON (today's block format)                        | JSON file for the CertKraft site; optional HTML/SCORM |

- When you create a course or lesson, you choose the output type: Video (slides) or Page (blocks)
- Both kinds can sit in one course, and they share the media library, design.md theme, narration and quiz engine
- Interactive slide features (triggers, layers, states, branching) work in Preview and HTML/SCORM publishing. In MP4 they play along one linear path, because a video can't take clicks.

## 1. Current state (preview.certkraft.com)

- Learning paths > chapters, each path with versioned `rules.md`, `guide.md`, `design.md`
- Chapter = scrolling reading page stored as JSON blocks
- Editor: JSON + live preview (mobile 390 / tablet 768 / desktop 1280), validation, versions, save and refresh
- Block gallery (~40 blocks): text, lists, callout, image, video, embeds, code, terminal, accordion, tabs, flipcard, timeline, carousel, walkthrough, hotspot, drag-and-drop, before/after, kanban, timer, comparison, scenario, smartsheet, grid, card, layouts
- AI Chat (Gemini) to generate and edit pages
- Media library, batch validate

## 2. Target UI/UX (ExplicateX style)

**Home screen**

- Dark navy left sidebar: New course, Home, All courses, Samples, Import, Open package; Guide me, Licence, Help at the bottom
- Greeting header and a dismissible info banner
- "Start something new" cards: Interactive scenario, Content lesson, Blank course, From PowerPoint/Word/PDF, Open a package
- Recent courses: cards with gradient header and initials, lesson count, last edited; grid/list toggle; search
- Samples section

**New course popup**

- Course title, "Start with" cards (Interactive scenario, Content lesson, Content + scenario, Blank), theme colour swatches

**Editor**

- Ribbon tabs: File, Home, Insert, Design, Animations, Preview, Review, View, Help
- File tab: New, Open, Save, Save a copy, Import storyboard, Import images, Import audio, Publish/export, Course details, Version history, Navigation settings
- Left: Course outline (lessons, slide thumbnails, + Add, New slide, drag to reorder, right-click menu)
- Center: 16:9 canvas (slides) or scrolling page (content lessons); select, drag, resize, double-click to edit text
- Right panel tabs: Background, Objects on the slide, Animations & sounds, Triggers, Layers, States, Debug
- Bottom: Timeline (play, length, snap, zoom, object rows)
- Status bar: lesson, slide x of y, object count, "All changes saved"

**Content lesson editor (scrolling page)**

- Center: lesson title, collapsible "Author notes (not published)", then the page blocks
- Buttons under the title: **+ Add block** (opens the block gallery) and **Quizzes & Assessments** (knowledge check or scored quiz)
- Outline shows the lesson as one page thumbnail; New slide button at the bottom of the outline
- Right panel tabs: **Lesson & navigation** and **Comments**
  - Lesson title
  - Lesson visibility: "Hide this lesson from learners"
  - Built-in Next button: when learners can leave this lesson (Course default, always available, after viewing all blocks, after passing the quiz, hidden)
  - Course defaults (collapsible): default navigation rules for every lesson
  - Comments: review notes on the lesson and its blocks, never published
- AI Chat as a side panel; JSON as an optional "Code view"

## 3. Feature gap

| Feature                                             | ExplicateX            | Storyline 360     | CertKraft today  |
| --------------------------------------------------- | --------------------- | ----------------- | ---------------- |
| Content lessons (scrolling pages)                   | Yes                   | No (Rise)         | Yes              |
| Slide lessons with layers and states                | Yes                   | Yes               | No               |
| Triggers, variables, conditions                     | Yes (plain sentences) | Yes               | No               |
| Flowchart / Story View                              | Yes                   | Yes               | No               |
| Visual WYSIWYG editor                               | Yes                   | Yes               | No (JSON + AI)   |
| Timeline and animations, motion paths               | Yes                   | Yes               | No               |
| Slide master and layouts                            | Yes                   | Yes               | design.md only   |
| Characters (poses, expressions, lip-sync)           | Yes                   | Yes (no lip-sync) | No               |
| AI narration + synced captions                      | Yes                   | Yes               | No               |
| Import audio (MP3/WAV/M4A)                          | Yes                   | Yes               | No               |
| AI images                                           | Yes                   | Yes               | No               |
| 360° images                                         | Yes                   | Yes               | No               |
| Quizzes in slides                                   | Yes                   | Yes               | Partial (blocks) |
| Question banks, random draw, result slides          | No                    | Yes               | No               |
| Feedback masters                                    | No                    | Yes               | No               |
| Software simulation (screen recording)              | No                    | Yes               | No               |
| Sliders, dials, scrolling panels, markers           | Partial               | Yes               | No               |
| Player (menu, glossary, resources, seekbar)         | Yes                   | Yes               | No               |
| Accessibility (focus order, alt text, keyboard, CC) | Partial               | Yes               | Partial          |
| Import PowerPoint/Word/PDF                          | Yes                   | PowerPoint        | No               |
| Translation export/import                           | No                    | Yes               | No               |
| Publish SCORM 1.2/2004, HTML                        | Yes                   | Yes               | No               |
| Publish xAPI, cmi5                                  | No                    | Yes               | No               |
| MP4 export                                          | Yes                   | Yes               | No               |
| Review links with comments                          | Yes                   | Yes (Review 360)  | No               |
| Debug panel / course checker                        | Yes                   | No                | Validation only  |
| Guide me (in-app help search)                       | Yes                   | No                | No               |
| AI page generation                                  | No                    | AI Assistant      | Yes              |

## 3a. Triggers (Storyline 360 style)

Every trigger reads as one sentence: **Action** + **Object** + **When** (event) + **Source object** + **Conditions**.
Example: _Show layer "Correct" when the user clicks "Submit" if Score ≥ 80._

**Triggers panel (right side)**

- Grouped by: Slide triggers, Layer triggers, Object triggers, Master slide triggers, Player triggers (Next, Prev, Submit, Menu)
- Each trigger shown as a plain sentence; edit, duplicate, copy/paste, reorder (order matters), enable/disable, delete
- Variables manager: True/False, Number, Text; project-wide; built-in variables (slide progress, elapsed time, results score)
- Debug panel: live variable values and a trace of which triggers fired during Preview

**Trigger wizard (popup)**

- Action, Object, When, Object (source), Conditions with AND / OR, plus Else branch
- Smart dropdowns show only valid choices for the selected action/event

**Actions**

- Common: Change state of, Show layer, Hide layer, Jump to slide, Jump to scene, Lightbox slide, Close lightbox
- Variables: Set, Add, Subtract, Multiply, Divide, Toggle, Assign random number
- Media: Play, Pause, Stop media; Pause, Resume, Restart timeline
- Movement: Move along motion path, Animate (entrance/emphasis/exit)
- Quiz: Submit interaction, Submit results, Review results, Reset results
- Navigation: Next slide, Previous slide, Restart course, Exit course
- More: Jump to URL/file, Send email, Execute JavaScript, Play sound, Show/hide player menu tab

**When (events)**

- User: clicks, double-clicks, right-clicks, hovers over, presses a key, drags over, drops on
- Timeline: starts, ends, reaches a time or cue point
- Media: starts, completes
- State: changes to / from a state
- Variable: value changes
- Objects: animation completes, object intersects / stops intersecting, enters / leaves slide
- Layers: opened, closed; Slide: revisited (reset to initial or resume saved state)

**Conditions**

- Variable compare: ==, !=, <, >, <=, >=, contains (text)
- Object state: is / is not (for example Visited, Selected, Disabled, Correct)
- Combine with AND / OR; Else action when conditions fail

**JSON model (example)**

```json
{
  "id": "t1",
  "action": "showLayer",
  "target": "layer:correct",
  "when": "click",
  "source": "obj:submit",
  "conditions": { "all": [{ "var": "Score", "op": ">=", "value": 80 }] },
  "else": { "action": "showLayer", "target": "layer:tryAgain" },
  "enabled": true
}
```

**Runtime**

- A small trigger engine in the player: event bus → match triggers in order → evaluate conditions → run actions
- Same engine runs in Preview, published HTML/SCORM/xAPI and review links
- Course checker flags triggers that point at deleted objects, layers or slides

## 4. Implementation plan

### Phase 1: App shell (ExplicateX look)

- Home screen, New course popup, sidebar navigation
- Map learning paths to courses, chapters to content lessons
- Editor shell: ribbon, course outline, right panel, status bar, autosave
- Keep JSON editor as "Code view"; AI Chat as side panel
- Theme colour per course (feeds design.md)

### Phase 2: Visual editing for content lessons

- Insert ribbon built from the block gallery
- Click to select a block, edit its fields in the right panel, inline text editing
- Drag to reorder blocks; undo/redo
- Course checker (extend Batch validate)

### Phase 3: Slide lessons

- 16:9 canvas with objects (text, shape, image, button, character)
- Layers, states (normal, hover, pressed, visited, selected, disabled, custom)
- Storyline-style triggers: Triggers panel, trigger wizard, variables manager, conditions with AND/OR/Else, trigger engine (see 3a)
- Timeline, entrance/exit animations, motion paths, transitions
- Slide master and layouts
- Story View / flowchart, Debug panel, Preview with navigation rules

### Phase 4: Assessment

- Question types on slides and pages (MCQ, multi-select, drag-drop, matching, hotspot, sequence)
- Question banks, random draw, result slides, pass/fail
- Feedback masters (Correct/Incorrect/Try again layers)

### Phase 5: Media and AI

- Narration, two sources per slide or block:
  - **Built-in TTS:** voices built into the app (open-source models running in the browser or on the CertKraft server, no per-minute fees), voice picker, speed and pitch, expressive tags such as [laugh] and [sigh], "Generate narration for every slide"
  - **External audio:** upload a voice-over recorded elsewhere (or made in another TTS tool) and use it as the narration instead of built-in TTS
  - Switch any slide between built-in TTS and external audio; the script stays attached to both
  - Captions and lip-sync work for both: from TTS timing, or by aligning the script to the uploaded audio
- AI images in Media
- Import audio:
  - Insert ▸ Audio ▸ From file (MP3, WAV, M4A, OGG), drag-and-drop onto a slide or page, or pick from the Media library
  - Attach as slide narration, background music (loop, volume, fade in/out) or an object sound (played by a trigger)
  - Record narration in the browser (microphone)
  - Audio editor: trim, split, fade, volume, silence removal; waveform shown on the timeline
  - Captions: import SRT/VTT, or auto-generate from the audio with speech-to-text, then sync line by line
  - Replace audio keeps its triggers and timeline position; server converts to MP3/AAC and normalizes loudness
- Characters with poses, expressions and lip-sync
- 360° image block with markers and tours
- Software simulation (screen recording, Watch/Try/Test)
- Import PowerPoint/Word/PDF storyboard
- AI assistant: draft quizzes, rewrite text, write alt text; translation export/import

### Phase 6: Player, publish and review

- Course player: menu with numbering, glossary, resources, seekbar, light/dark theme
- Publish: SCORM 1.2/2004, xAPI, cmi5, standalone HTML
- MP4 export with **HyperFrames** (recommended) or **Remotion**: the course player renders each slide frame by frame with narration, animations and captions into an MP4
- Review links with per-slide comments and versions
- Accessibility pass: focus order, keyboard, captions, contrast

## 5. Suggested tech

- Database: **MySQL** (courses, lessons, slides/page JSON, versions, media, users, review comments)
- App design system: see `design.md`

- Front end: React, Zustand for editor state, dnd-kit for outline and blocks
- Canvas: DOM-based objects with a move/resize library (e.g. react-moveable)
- Timeline and animations: GSAP (seekable, so the same timeline plays in the browser and renders to video)
- 360°: Pannellum or Three.js
- Characters: Rive or Lottie with viseme-based lip-sync
- TTS: built-in open-source voice models (browser or CertKraft server); speech-to-text alignment for external audio captions
- Publish: SCORM/xAPI wrapper on the existing page runtime; MP4 via HyperFrames or Remotion on a render worker

**Video rendering: HyperFrames vs Remotion**

- **HyperFrames (recommended):** open source (Apache 2.0), renders plain HTML/CSS with GSAP, Lottie or Three.js animations through headless Chrome + FFmpeg. Fits CertKraft because slides and pages are already HTML, so no rewrite is needed.
- **Remotion:** React-based, mature, with cloud rendering (Lambda). Needs slides written as React components, and a paid company licence for companies above 3 people.

## 5b. Environments

- Build and test everything on the local VM first (local MySQL, `pnpm dev`).
- Deploy to the VPS only when a phase is complete: production build, MySQL on the VPS, migrations, process manager, Nginx + HTTPS.

## 6. Next steps

1. Connect GitHub and share the repo so work can start
2. Confirm Phase 1 scope
3. Build Phase 1 on a branch and open a pull request for review
