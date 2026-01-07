Start with **Phase 0: “Bundle + Editor”** and get a working loop on your machine. The next thing to do is lock in the *spine* and build the smallest vertical slice that everything else will plug into.

## Next 3 steps (in order)

### 1) Create the repo and the core types (1–2 hours)

**Deliverable:** a Next.js app that compiles + a `DocumentBundle` TypeScript type.

* Scaffold: Next.js + TS + Tailwind
* Add a `/lib/schema/bundle.ts` with:

  * `DocumentBundle`, `Annotation`, `Segment`, `ReviewEvent`
* Add a `BUNDLE_VERSION = "0.1"` constant

Why this is #1: every future feature (highlights, suggestions, TM, eval, Electron) depends on the bundle shape.

---

### 2) Local-first storage + import/export (half day)

**Deliverable:** you can create/save/load a bundle locally and export/import `.papia.json`.

* Add IndexedDB via **Dexie**
* Implement:

  * `createBundle()`
  * `saveBundle(bundle)`
  * `loadBundle(id)`
  * `listBundles()`
* UI: “My Drafts” screen with **New / Open / Import / Export**

This preserves your long-term vision while still being single-user, no accounts.

---

### 3) Editor screen with CodeMirror 6 (half day)

**Deliverable:** editable Markdown surface wired to the bundle.

* Route: `/editor/[id]`
* CodeMirror shows `bundle.target.text`
* On change → update bundle + autosave (debounced)
* Add a read-only source pane (optional for now, but nice)

At the end of this step, you have the “truth surface” working.

---

## What comes immediately after (Phase 1)

Once the editor loop exists, add intelligence without destabilizing anything:

4. **Translate button** (stub first)

* Button calls a placeholder API that returns mock Kriolu text
* Later swap to real LLM call without UI changes

5. **Checks v0 → highlights**

* Start with the easiest: numbers/links preservation
* Then ALUPEC lint (basic rules + house list)
* Render annotations as highlights in CodeMirror + issues list sidebar

6. **Suggestions v0**

* Click highlight → show 2–3 alternatives + “Apply”
* Log accept/reject events

## Your “today” task list (copy/paste)

* [ ] Create Next.js repo + Tailwind
* [ ] Add `DocumentBundle` types + version constant
* [ ] Add Dexie store + create/save/load/list
* [ ] Build Drafts screen (New/Open/Import/Export)
* [ ] Build Editor screen with CodeMirror bound to `bundle.target.text`

If you want, I can turn this into a **file-by-file starter repo layout** (folders + filenames + what each file contains) so you can implement it in a straight line with minimal thrash.
