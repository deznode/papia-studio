#!/usr/bin/env python3
"""Size spec 070's DEFERRED surfaces (/settings, /dictionary, /glossary).

Run:  python3 arkhe/specs/070-kriolu-app-locale/size-deferred-surfaces.py

Implements the method extraction-audit.md describes -- walk the import graph
from each route entry point, extract JSX text, copy-bearing JSX attributes and
non-JSX string literals, then filter CSS values, Dexie index specs, DOMException
names, key names and brand nouns. The original audit's tooling was never
committed; this is a reimplementation, written 2026-09-21.

It excludes the 86 files spec 070 already covers (parsed from extraction-audit.md)
and attributes each remaining file to exactly one surface, so the three totals
can be summed.

RESULT AS OF 2026-09-21 -- settings 27 files / 132 strings, dictionary 22 / 217,
glossary 5 / 34. Total 54 files / 383 strings, ~= Wave 2a's 380.

TWO CAVEATS, both load-bearing:

1. ACCURACY IS +/-20, NOT EXACT. Hand-checking the 28 files with <=3 strings
   found ~10 residual false positives: tailwind `focus-visible:` class strings
   (CSS_HINT lists `focus:`, which does not match it), bare type names like
   `Promise`, the HTTP header `Content-Type`, and the brand noun
   "Peace Corps Cape Verde". Treat the output as ~370 real strings. Before
   trusting a number, read the printed strings -- do not read only the totals.

2. THE IMPORT REGEX HAD A BUG WORTH REMEMBERING. It first read
   `[^;\n]*?` between `import` and `from`, which forbids newlines and so missed
   every MULTI-LINE import. Settings came back as 12 strings instead of 132,
   because `settingsIa.tsx` -- which imports all 11 section components -- was
   never reached. A surface that looks implausibly small is the signal that the
   graph walk, not the extractor, is wrong. IMPORT_RE now uses re.S.
"""
import collections
import json
import os
import re
import sys

ROOT = "/Users/jcosta/Projects/papia-studio/packages/skrebe-web"
SRC = os.path.join(ROOT, "src")

ENTRIES = {
    "settings":   ["src/app/[locale]/(app)/settings/page.tsx"],
    "dictionary": ["src/app/[locale]/(app)/dictionary/page.tsx",
                   "src/app/[locale]/(app)/dictionary/new/page.tsx"],
    "glossary":   ["src/app/[locale]/(app)/glossary/page.tsx"],
}

# ---------- import graph ----------
IMPORT_RE = re.compile(r"""(?:^|\n)\s*(?:import|export)\s(?:[^;]*?)from\s*['"]([^'"]+)['"]""", re.S)
DYN_RE = re.compile(r"""import\(\s*['"]([^'"]+)['"]\s*\)""")
EXTS = [".tsx", ".ts", ".jsx", ".js"]

def resolve(spec, importer):
    if spec.startswith("@/"):
        base = os.path.join(SRC, spec[2:])
    elif spec.startswith("."):
        base = os.path.normpath(os.path.join(os.path.dirname(importer), spec))
    else:
        return None  # package
    for e in EXTS:
        if os.path.isfile(base + e):
            return base + e
    if os.path.isdir(base):
        for e in EXTS:
            p = os.path.join(base, "index" + e)
            if os.path.isfile(p):
                return p
    return base + ".tsx" if os.path.isfile(base + ".tsx") else None

def graph(entry_rel):
    start = os.path.join(ROOT, entry_rel)
    seen, stack = set(), [start]
    while stack:
        f = stack.pop()
        if f in seen or not os.path.isfile(f):
            continue
        seen.add(f)
        src = open(f, encoding="utf-8").read()
        for m in list(IMPORT_RE.finditer(src)) + list(DYN_RE.finditer(src)):
            r = resolve(m.group(1), f)
            if r and r not in seen:
                stack.append(r)
    return seen

# ---------- string extraction ----------
BRAND = {"papia", "papia studio", "skrebe", "alupec", "kriolu", "peace corps",
         "kabuverdianu", "badiu", "sanpajudu", "sotavento", "barlavento",
         "indexeddb", "dexie", "gemini", "google", "openai", "anthropic",
         "markdown", "json", "csv", "tmx", "ocr", "pdf", "ai", "llm", "url",
         "papia asr", "cape verdean", "cabo verde"}
DOMEX = {"NotFoundError","SecurityError","AbortError","QuotaExceededError",
         "NotAllowedError","TypeMismatchError","InvalidStateError","DataError",
         "ConstraintError","VersionError","NoModificationAllowedError"}
# tailwind / css tokens that dominate false positives
CSS_HINT = re.compile(r"(^|\s)(flex|grid|gap-|px-|py-|pt-|pb-|pl-|pr-|mx-|my-|mt-|mb-|ml-|mr-|"
                      r"w-|h-|min-|max-|text-|bg-|border|rounded|shadow|opacity|absolute|relative|"
                      r"fixed|sticky|inline|block|hidden|overflow|items-|justify-|self-|space-|"
                      r"divide-|ring-|outline|cursor-|select-|pointer-|transition|duration-|ease-|"
                      r"animate-|z-|top-|left-|right-|bottom-|col-|row-|order-|font-|leading-|"
                      r"tracking-|whitespace|truncate|uppercase|lowercase|capitalize|antialiased|"
                      r"group|peer|dark:|hover:|focus:|active:|disabled:|sm:|md:|lg:|xl:|2xl:|aria-|data-)")
HAS_LETTER = re.compile(r"[A-Za-z]")
IDENT_RE = re.compile(r"^[a-z0-9]+(?:[-_.:][a-z0-9]+)*$")      # kebab/snake/dotted keys
CAMEL_RE = re.compile(r"^[a-z]+(?:[A-Z][a-z0-9]*)+$")           # camelCase identifiers
PASCAL_ONE = re.compile(r"^[A-Z][a-zA-Z0-9]*$")                 # single PascalCase token

DEXIE_RE = re.compile(r"^[&*+]{0,2}\[?[a-z][a-zA-Z0-9_]*(?:\+[a-z][a-zA-Z0-9_]*)*\]?(?:\s*,\s*[&*+]{0,2}\[?[a-z][a-zA-Z0-9_]*(?:\+[a-z][a-zA-Z0-9_]*)*\]?)*$")

def is_copy(s):
    t = s.strip()
    if t in ("use client","use server","use strict"):
        return False
    # DOM tag names and KeyboardEvent.key values
    if t.isupper() and len(t) > 1:
        return False
    if t in ("ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter","Escape","Tab",
             "Shift","Control","Meta","Backspace","PageUp","PageDown","Home","End"):
        return False
    # SVG path data: "M3 2.5h6.5a2 2 0 012 2V13H5z"
    if re.match(r"^[MmLlHhVvCcSsQqTtAaZz][MmLlHhVvCcSsQqTtAaZz0-9\s.,+-]*$", t) and re.search(r"\d", t):
        return False
    # code fragments, not prose
    if re.search(r"[(){}\[\]=;]|&&|\?\?|=>|\.\.\.|::", t):
        return False
    if not re.match(r"^[A-Za-z]", t):
        return False
    # Dexie index specifications: "id, source, policy", "++id", "&name", "[a+b]"
    if DEXIE_RE.match(t):
        return False
    if len(t) < 2 or not HAS_LETTER.search(t):
        return False
    low = t.lower()
    if low in BRAND or t in DOMEX:
        return False
    if t.startswith(("/", "./", "@/", "http", "#", "data:", "blob:", "--", "$")):
        return False
    if CSS_HINT.search(t) and not re.search(r"[.!?…]", t):
        return False
    if IDENT_RE.match(t) or CAMEL_RE.match(t):
        return False
    words = t.split()
    # single PascalCase word with no space: usually a component/type name
    if len(words) == 1 and PASCAL_ONE.match(t) and len(t) < 3:
        return False
    # require either a space, or a capitalised real word of decent length
    if len(words) == 1 and not (t[0].isupper() and len(t) >= 4):
        return False
    if re.match(r"^[0-9\s.,:%/-]+$", t):
        return False
    return True

JSX_TEXT = re.compile(r">\s*([A-Za-z][^<>{}\n]*?)\s*<")
ATTR = re.compile(r"""\b(title|aria-label|placeholder|alt|label|aria-description|
                       aria-roledescription|content|summary|caption)\s*=\s*["']([^"']+)["']""", re.X)
LIT = re.compile(r"""(?<![\w.])["']([^"'\n\\]{2,200})["']""")
CLASSNAME = re.compile(r"""\bclass(?:Name)?\s*=\s*["'][^"']*["']""")
IMPORT_LINE = re.compile(r"^\s*(?:import|export)\b.*$", re.M)
COMMENT = re.compile(r"//[^\n]*|/\*.*?\*/", re.S)
T_CALL = re.compile(r"""\bt(?:Raw|Rich)?\s*\(\s*["'][^"']+["']""")

def extract(path):
    src = open(path, encoding="utf-8").read()
    src = COMMENT.sub(" ", src)
    src = IMPORT_LINE.sub(" ", src)
    src = CLASSNAME.sub(" ", src)
    # strings already routed through next-intl are not hardcoded copy
    keyed = len(T_CALL.findall(src))
    src_nok = T_CALL.sub(" ", src)
    found = set()
    for m in JSX_TEXT.finditer(src_nok):
        s = m.group(1).strip()
        if is_copy(s):
            found.add(s)
    for m in ATTR.finditer(src_nok):
        if is_copy(m.group(2)):
            found.add(m.group(2).strip())
    for m in LIT.finditer(src_nok):
        if is_copy(m.group(1)):
            found.add(m.group(1).strip())
    return found, keyed

# ---------- run ----------
per_surface = {}
allfiles = {}
for name, entries in ENTRIES.items():
    files = set()
    for e in entries:
        files |= graph(e)
    per_surface[name] = files
    allfiles[name] = files

# files already inside spec 070's scope = already keyed (use next-intl)
def uses_intl(p):
    s = open(p, encoding="utf-8").read()
    return ("useTranslations" in s or "getTranslations" in s
            or "next-intl" in s)

# The 86 files spec 070 already covers, parsed straight out of the audit.
_AUDIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "extraction-audit.md")
IN_SCOPE = set(re.findall(r"`(src/[^`]+\.(?:tsx|ts))`", open(_AUDIT, encoding="utf-8").read()))

report = {}
for name, files in per_surface.items():
    rows = []
    for f in sorted(files):
        if "/src/" not in f: continue
        rel = f.split("/src/", 1)[1]
        if ("src/" + rel) in IN_SCOPE:
            continue
        if rel.endswith((".test.tsx", ".test.ts")) or "__tests__" in rel:
            continue
        if rel in ("lib/ai-providers.ts",):
            continue
        strings, keyed = extract(f)
        if strings or keyed:
            rows.append((rel, len(strings), keyed, uses_intl(f), sorted(strings)))
    report[name] = rows

out = {}
for name, rows in report.items():
    untouched = [r for r in rows if not r[3] and r[1] > 0]
    partial  = [r for r in rows if r[3] and r[1] > 0]
    done     = [r for r in rows if r[3] and r[1] == 0]
    out[name] = dict(
        files_reachable=len(per_surface[name]),
        new_strings=sum(r[1] for r in rows),
        new_files=len(untouched), new_files_strings=sum(r[1] for r in untouched),
        partial_files=len(partial), partial_strings=sum(r[1] for r in partial),
        already_done_files=len(done),
    )
# cross-surface dedup: attribute each file to exactly one surface
owner = {}
for name in ("settings","dictionary","glossary"):
    for rel,n,keyed,intl,strings in report[name]:
        if n and rel not in owner:
            owner[rel]=(name,n,intl,strings)
shared = collections.Counter()
for name in report:
    for rel,n,keyed,intl,strings in report[name]:
        if n: shared[rel]+=1

uniq = collections.Counter()
uniq_files = collections.Counter()
for rel,(name,n,intl,strings) in owner.items():
    uniq[name]+=n; uniq_files[name]+=1
print("=== DEDUPLICATED (each file counted once, spec-070 files excluded) ===")
tot=0; totf=0
for name in ("settings","dictionary","glossary"):
    print(f"  {name:11} {uniq_files[name]:3} files  {uniq[name]:4} strings")
    tot+=uniq[name]; totf+=uniq_files[name]
print(f"  {'TOTAL':11} {totf:3} files  {tot:4} strings")
print(f"  files touched by >1 surface: {sum(1 for v in shared.values() if v>1)}")
print()
print("=== TOP FILES, with strings ===")
for rel,(name,n,intl,strings) in sorted(owner.items(), key=lambda kv:(kv[1][0],-kv[1][1])):
    print(f"\n-- [{name}] {rel}  ({n}){' PARTIAL' if intl else ''}")
    print("   " + " | ".join(strings[:10]))
print()
json.dump({"summary_before_dedup": out}, sys.stdout, indent=1)
print()
for name, rows in report.items():
    print(f"\n===== {name.upper()} =====")
    for rel, n, keyed, intl, strings in sorted(rows, key=lambda r: -r[1]):
        if n == 0: continue
        tag = "PARTIAL" if intl else "NEW    "
        print(f"  {tag} {n:3}  {rel}")
