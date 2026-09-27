#!/usr/bin/env python3
"""T-16 session 2 — build the Wave 2b remainder review surface.

Same method as `review-sweep.py` (T-13 session 2): rule on words, not strings.
Every unreviewed Wave 2b string is tokenised (ICU-aware) and each word checked
against the sources that already carry authority:

  1. the ALUPEC wordlist, confidence > 0 (a PROMPT, not a verdict),
  2. every Kriolu string outside Wave 2b — Wave 1 (spec 068) and Wave 2a
     (T-13, closed 2026-09-17) are both reviewed,
  3. the Wave 2b keys ruled in T-16 session 1 (2026-09-18).

Usage: python3 review-sweep-2b.py [--json]
"""
import importlib.util, json, sys
from pathlib import Path

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location("sweep", HERE / "review-sweep.py")
sweep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sweep)

NEW_NS = {"proofread", "wordEntry", "glossaryEntry", "ui", "alternatives",
          "dictionaryLabels"}
ADDED = {"glossaryPolicy.groupLabel", "glossaryPanel.missingInTarget",
         "translationMemory.gutterPartial", "editorView.draftUnchanged"}

# T-16 session 1 (2026-09-18) — the 17 flagged rows, expanded to their keys.
RULED_PREFIXES = (
    "proofread.chips.", "dictionaryLabels.pos.", "dictionaryLabels.posPlural.",
    "dictionaryLabels.posAbbr.",
)
RULED_KEYS = {
    "proofread.toolbar.register", "proofread.toolbar.selection",
    "proofread.toolbar.skipStyle", "proofread.runCta.body",
    "proofread.overlay.looksGood", "proofread.overlay.quickPolish",
    "proofread.rail.kbdMove", "alternatives.footHint",
    "alternatives.kinds.canonical",
    "glossaryPolicy.groupLabel",
    "glossaryEntry.eyebrow.editing", "glossaryEntry.eyebrow.newGlobal",
    "glossaryEntry.eyebrow.new", "glossaryEntry.title.create",
    "glossaryEntry.primary.create", "glossaryEntry.fields.policy",
    "glossaryEntry.fields.disfavoredForm", "glossaryEntry.fields.preferredForm",
    "glossaryEntry.fields.asideFirstWins", "glossaryEntry.fields.preferHelper",
    "glossaryEntry.scope.label", "glossaryEntry.savesToGlobal",
    "glossaryEntry.savesToGlobalPrefer",
    "dictionaryLabels.flag.needs-review", "dictionaryLabels.flagFilter.review",
    "wordEntry.reviewNotice", "wordEntry.fields.english",
    "wordEntry.reasons.wrong-gloss", "wordEntry.fields.pos",
    "wordEntry.reasons.wrong-pos", "wordEntry.fields.wordPlaceholder",
    "wordEntry.fields.englishPlaceholder", "wordEntry.fields.examplePlaceholder",
}

# Authorised outside any catalog string: Tier 1 terms in term-glossary.md,
# and names in messages/papia.vocabulary.txt.
GLOSSARY_TERMS = {"aseita", "rejeita"}
VOCAB = {l.strip().lower() for l in
         (sweep.MSG / "papia.vocabulary.txt").read_text().splitlines()
         if l.strip() and not l.startswith("#")}

def in_2b(k):
    return k.split(".")[0] in NEW_NS or k in ADDED

def ruled(k):
    return k in RULED_KEYS or k.startswith(RULED_PREFIXES)

def main():
    en = sweep.flatten(json.loads((sweep.MSG / "en.json").read_text()))
    kea = sweep.flatten(json.loads((sweep.MSG / "kea.json").read_text()))
    idx = sweep.load_wordlist()

    approved = {}
    for k, v in kea.items():
        if not in_2b(k) or ruled(k):
            for w in sweep.words(v):
                approved.setdefault(w.lower(), set()).add(k)

    rows = [k for k in en if in_2b(k) and not ruled(k)]
    out = []
    for k in rows:
        # `''` is ICU's escaped apostrophe, not a word.
        toks = [t for t in dict.fromkeys(sweep.words(kea[k])) if t.strip("'")]
        info = []
        for t in toks:
            a = sweep.attest(t, idx)
            src = None
            if t.lower() in GLOSSARY_TERMS:
                src = "term-glossary"
            elif t.lower() in VOCAB:
                src = "vocabulary"
            elif t.lower() in approved:
                src = "approved:" + sorted(approved[t.lower()])[0]
            elif a and (a.get("confidence") or 0) > 0:
                src = f"wordlist:{a['confidence']:g}={a.get('english')}"
            info.append({"word": t, "source": src,
                         "conf0": bool(a and not (a.get("confidence") or 0))})
        out.append({"key": k, "en": en[k], "kea": kea[k], "words": info})

    if "--json" in sys.argv:
        print(json.dumps(out, ensure_ascii=False, indent=1))
        return
    novel = [r for r in out if any(w["source"] is None for w in r["words"])]
    print(f"2b total {sum(in_2b(k) for k in en)} · ruled s1 {sum(in_2b(k) and ruled(k) for k in en)}"
          f" · remainder {len(out)} · clean {len(out)-len(novel)} · novel {len(novel)}")
    types = {}
    for r in novel:
        for w in r["words"]:
            if w["source"] is None:
                types.setdefault(w["word"].lower(), []).append(r["key"])
    for t, ks in sorted(types.items()):
        print(f"{t}\t{len(ks)}\t{', '.join(ks)}")

if __name__ == "__main__":
    main()
