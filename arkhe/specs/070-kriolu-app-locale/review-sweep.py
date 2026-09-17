#!/usr/bin/env python3
"""T-13 session 2 — build the namespace-by-namespace review surface.

For every unreviewed Wave 2a key: English source, Kriolu draft, and per-token
attestation against the 3,198-entry ALUPEC wordlist.

Attestation is a PROMPT, not a verdict (wave-2a-context.md, method note):
present is strong evidence, absent is weak evidence.
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path("/Users/jcosta/Projects/papia-studio")
MSG = ROOT / "packages/skrebe-web/messages"
WL = ROOT / "packages/text-core/src/alupec/alupec-wordlist.json"

# Wave 1 (landing page, spec 068) — already reviewed, out of scope for T-13.
WAVE1 = {"a11y","nav","footer","hero","orthography","verbs","howItWorks",
         "studio","tools","docsBand","localeSwitcher","docsFallback"}

# The 23 strings ruled in T-13 session 1 (2026-09-15).
RULED_S1 = {
 "glossaryPolicy","userMenu.quotaUnlimited","userMenu.quotaUsage",
 "skrebe.reopenPermissionDenied","skrebe.alreadyUsingFolder","editor.modifiedAt",
 "common.charCount","wordListPanel.tabBrowse","wordListPanel.emptyNoneHint",
 "wordListPanel.dialects.common","glossaryPanel.anySource",
 "glossaryPanel.overrideTitle","glossaryPanel.overrideMessage",
 "glossaryPanel.overrideConfirm","glossaryPanel.presetTooltip",
 "issues.tooltipAlternatives","issues.nextHint","issues.copied",
 "header.sotavento","header.barlavento",
}
# Ruled 2026-09-13 on the `purmeru`->`primeru` question only (word, not string).
RULED_WORD_ONLY = {
 "glossaryPanel.addFirst","wordListPanel.addFirst",
 "editorView.makeDraftDescription","editor.placeCursorFirst",
 "translationMemory.emptyHint",
}

def flatten(d, prefix=""):
    out = {}
    for k, v in d.items():
        p = f"{prefix}.{k}" if prefix else k
        if isinstance(v, dict):
            out.update(flatten(v, p))
        elif isinstance(v, list):
            for i, item in enumerate(v):
                if isinstance(item, (dict, list)):
                    out.update(flatten({str(i): item}, p))
                else:
                    out[f"{p}[{i}]"] = item
        else:
            out[p] = v
    return out

def load_wordlist():
    entries = json.loads(WL.read_text())["entries"]
    idx = {}
    for e in entries:
        idx.setdefault(e["word"].lower(), []).append(e)
        for ov in e.get("orthographic_variants") or []:
            idx.setdefault(ov.lower(), []).append(e)
    return idx

# ICU: keep literal arm text, drop {arg}, drop `plural`/`select` keywords.
TAG = re.compile(r"<[^>]+>")
ICU_KEYWORDS = {"plural", "select", "selectordinal", "one", "other", "zero",
                "two", "few", "many", "offset", "date", "time", "number"}

ARG_NAME = re.compile(r"\s*([A-Za-z0-9_]+)\s*")
SUBMSG_TYPES = {"plural", "select", "selectordinal"}

def strip_icu(src):
    """Remove ICU argument syntax, preserving literal text inside plural arms.

    A flat `{...}` strip cannot do this: the braces nest. Nor can a local
    lookahead — inside `{n, plural, one {palavra} other {palavras}}` the arm
    body `{palavra}` is character-identical to the simple argument `{palavra}`.
    The two are told apart only by enclosing context, so this keeps a stack:
    a brace opened directly inside a plural/select arm list is an ARM (literal
    Kriolu a reviewer must see), anything else with a `name,`/`name}` head is
    an ARGUMENT (a placeholder, dropped)."""
    out, i, n = [], 0, len(src)
    stack = []  # True when the frame is a plural/select arm list
    while i < n:
        c = src[i]
        if c == "{":
            in_armlist = bool(stack) and stack[-1]
            if in_armlist:
                stack.append(False)   # arm body: literal text
                i += 1
                continue
            m = ARG_NAME.match(src, i + 1)
            if m and m.end() < n and src[m.end()] in ",}":
                if src[m.end()] == "}":
                    i = m.end() + 1   # simple {arg}, fully consumed
                    continue
                j = m.end() + 1       # past the comma: read the format type
                t = ARG_NAME.match(src, j)
                fmt = (t.group(1).lower() if t else "")
                while j < n and src[j] not in "{}":
                    j += 1            # skip type, offset, style
                stack.append(fmt in SUBMSG_TYPES)
                i = j
                continue
            stack.append(False)       # bare literal group
            i += 1
            continue
        if c == "}":
            if stack:
                stack.pop()
            i += 1
            continue
        out.append(c)
        i += 1
    return "".join(out)

def words(s):
    if not isinstance(s, str):
        s = str(s)
    s = strip_icu(TAG.sub(" ", s))
    toks = re.findall(r"[\w\u00C0-\u024F'-]+", s, re.UNICODE)
    return [w for w in toks
            if not w.isdigit() and w.lower() not in ICU_KEYWORDS and len(w) > 1]

def attest(tok, idx):
    hits = idx.get(tok.lower())
    if not hits:
        return None
    best = max(hits, key=lambda e: e.get("confidence") or 0)
    return best

def approved_corpus(kea):
    """Words already appearing in REVIEWED Kriolu copy.

    Wave 1 (85 strings, reviewed spec 068) + the 23 ruled in T-13 session 1.
    Stronger evidence than the wordlist, which is a partial dictionary."""
    corpus = {}
    for k, v in kea.items():
        ns = k.split(".")[0]
        if ns in WAVE1 or ns in RULED_S1 or k in RULED_S1:
            for w in words(v):
                corpus.setdefault(w.lower(), set()).add(k)
    return corpus

def main():
    en = flatten(json.loads((MSG / "en.json").read_text()))
    kea = flatten(json.loads((MSG / "kea.json").read_text()))
    idx = load_wordlist()
    approved = approved_corpus(kea)

    ns_filter = sys.argv[1:] or None
    namespaces = {}
    for key in en:
        ns = key.split(".")[0]
        if ns in WAVE1:
            continue
        if ns_filter and ns not in ns_filter:
            continue
        namespaces.setdefault(ns, []).append(key)

    for ns in namespaces:
        keys = namespaces[ns]
        rows = []
        for k in keys:
            ruled = (ns in RULED_S1) or (k in RULED_S1)
            if ruled:
                continue
            rows.append(k)
        if not rows:
            continue
        print(f"\n## {ns}  ({len(rows)} unreviewed of {len(keys)})\n")
        for k in rows:
            e, kv = en[k], kea.get(k, "‹MISSING›")
            toks = words(kv)
            chips = []
            for t in dict.fromkeys(toks):
                a = attest(t, idx)
                in_appr = t.lower() in approved
                if a and (a.get("confidence") or 0) > 0:
                    chips.append(f"{t}✓{a['confidence']:g}={a.get('english')}")
                elif a:
                    chips.append(f"{t}⚠conf0={a.get('english')}")
                elif in_appr:
                    src = sorted(approved[t.lower()])[0]
                    chips.append(f"{t}◆approved({src})")
                else:
                    chips.append(f"{t}✗")
            mark = " ⟨word-ruled⟩" if k in RULED_WORD_ONLY else ""
            short = k[len(ns)+1:]
            print(f"- **{short}**{mark}")
            print(f"  - EN: {e}")
            print(f"  - KEA: {kv}")
            print(f"  - {' · '.join(chips)}")

if __name__ == "__main__":
    main()
