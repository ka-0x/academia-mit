#!/usr/bin/env python3
"""Build src/data/roadmaps.json from the two source roadmap Markdown files.

Usage: python3 scripts/generate-roadmaps.py
Sources: scripts/sources/course-6.md, scripts/sources/course-18.md
Output:  src/data/roadmaps.json

The source roadmaps are the author's own documents. This script only
restructures them into blocks for the Career Roadmap page. It keeps every
sentence, list item, note and tier entry, in the original order. A token
coverage check at the end fails the script if any word from a source file is
missing from the output.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "scripts" / "sources"
OUT = ROOT / "src" / "data" / "roadmaps.json"

CODE_RE = re.compile(r"^\d{1,2}\.[0-9A-Z]{1,4}$")
CODE_PAIR_RE = re.compile(r"^\d{1,2}\.[0-9A-Z]{1,4}(?:/\d{1,2}\.[0-9A-Z]{1,4})+$")
LEVEL_RE = re.compile(r"^\[([ECASO])\]$")

ROADMAPS = [
    {
        "id": "course-6",
        "source": "course-6.md",
        "label": "Course 6",
        "shortLabel": "6",
        "name": "Electrical Engineering and Computer Science",
        "tagline": "Computer science, electrical engineering, hardware, security and quantitative software.",
        "accent": "gold",
    },
    {
        "id": "course-18",
        "source": "course-18.md",
        "label": "Course 18",
        "shortLabel": "18",
        "name": "Mathematics",
        "tagline": "Probability, statistics, analysis, optimization, stochastic modelling and mathematical finance.",
        "accent": "blue",
    },
]


def clean(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\u00a0", " ")).strip()


def slug_for_code(code: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", code.lower()).strip("-")


def collect_list(lines: list[str], i: int) -> tuple[list[str], int]:
    """Collect a Markdown bullet list starting at or after line i."""
    items: list[str] = []
    n = len(lines)
    while i < n:
        raw = lines[i]
        stripped = raw.strip()
        if not stripped:
            i += 1
            continue
        if stripped.startswith("- "):
            items.append(clean(stripped[2:]))
            i += 1
            continue
        # Continuation line of the previous bullet (indented, not a new block).
        if items and raw.startswith("  ") and not stripped.startswith(("#", "**", "---")):
            items[-1] = clean(items[-1] + " " + stripped)
            i += 1
            continue
        break
    return items, i


LABEL_RE = re.compile(r"^\*\*(.+?):?\*\*:?\s*(.*)$")
PLAIN_PREREQ_RE = re.compile(r"^(Prerequisites?|Prerequisite/corequisite|Corequisites?):\s*(.*)$", re.I)
PLAIN_TOPICS_RE = re.compile(r"^(Topics|Study):\s*$", re.I)


def parse_body(lines: list[str]) -> list[dict]:
    """Parse the body of one roadmap entry into ordered blocks."""
    blocks: list[dict] = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i].strip()
        if not line or line == "---":
            i += 1
            continue

        m = LABEL_RE.match(line)
        if m:
            label = m.group(1).strip().rstrip(":")
            rest = clean(m.group(2))
            low = label.lower()
            if low in ("topics", "study"):
                items = [rest] if rest else []
                more, i = collect_list(lines, i + 1)
                items.extend(more)
                blocks.append({"type": "topics", "label": label, "items": items})
                continue
            if low.startswith("prerequisite") or low.startswith("corequisite"):
                if rest:
                    blocks.append({"type": "prereq", "label": label, "text": rest})
                    i += 1
                else:
                    items, i = collect_list(lines, i + 1)
                    blocks.append({"type": "prereq", "label": label, "text": " ".join(items)})
                continue
            if low in ("why it matters", "quant importance", "why"):
                if not rest:
                    j = i + 1
                    while j < n and not lines[j].strip():
                        j += 1
                    if j < n and not lines[j].strip().startswith(("**", "#", "- ")):
                        rest = clean(lines[j])
                        i = j + 1
                    else:
                        i += 1
                else:
                    i += 1
                blocks.append({"type": "why", "label": label, "text": rest})
                continue
            if not rest:
                j = i + 1
                while j < n and not lines[j].strip():
                    j += 1
                if j < n and not lines[j].strip().startswith(("**", "#", "- ")):
                    rest = clean(lines[j])
                    i = j + 1
                else:
                    i += 1
            else:
                i += 1
            blocks.append({"type": "note", "label": label, "text": rest})
            continue

        if PLAIN_TOPICS_RE.match(line):
            items, i = collect_list(lines, i + 1)
            blocks.append({"type": "topics", "label": "Topics", "items": items})
            continue

        m = PLAIN_PREREQ_RE.match(line)
        if m:
            blocks.append({"type": "prereq", "label": m.group(1), "text": clean(m.group(2))})
            i += 1
            continue

        if line.startswith("- "):
            items, i = collect_list(lines, i)
            blocks.append({"type": "ul", "items": items})
            continue

        # Plain paragraph: join following plain lines.
        para = [line]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if not nxt or nxt == "---" or nxt.startswith(("- ", "**", "#")) or PLAIN_PREREQ_RE.match(nxt) or PLAIN_TOPICS_RE.match(nxt):
                break
            para.append(nxt)
            i += 1
        blocks.append({"type": "p", "text": clean(" ".join(para))})
    return blocks


def parse_prose(lines: list[str]) -> list[dict]:
    """Parse front matter / intro prose into ordered blocks."""
    blocks: list[dict] = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i].strip()
        if not line or line == "---":
            i += 1
            continue
        if line.startswith("### "):
            blocks.append({"type": "h3", "text": clean(line[4:])})
            i += 1
            continue
        if line.startswith("## "):
            blocks.append({"type": "h2", "text": clean(line[3:])})
            i += 1
            continue
        if line.startswith("# "):
            blocks.append({"type": "h1", "text": clean(line[2:])})
            i += 1
            continue
        m = LABEL_RE.match(line)
        if m:
            label = m.group(1).strip().rstrip(":")
            rest = clean(m.group(2))
            if not rest:
                j = i + 1
                while j < n and not lines[j].strip():
                    j += 1
                if j < n and lines[j].strip().startswith("- "):
                    items, i = collect_list(lines, j)
                    blocks.append({"type": "labeled-list", "label": label, "items": items})
                    continue
                if j < n and not lines[j].strip().startswith(("**", "#", "- ")):
                    blocks.append({"type": "labeled", "label": label, "text": clean(lines[j])})
                    i = j + 1
                    continue
                blocks.append({"type": "labeled", "label": label, "text": ""})
                i += 1
                continue
            blocks.append({"type": "labeled", "label": label, "text": rest})
            i += 1
            continue
        if line.startswith("- "):
            items, i = collect_list(lines, i)
            blocks.append({"type": "ul", "items": items})
            continue
        para = [line]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if not nxt or nxt == "---" or nxt.startswith(("- ", "**", "#")):
                break
            para.append(nxt)
            i += 1
        blocks.append({"type": "p", "text": clean(" ".join(para))})
    return blocks


def parse_entry_heading(text: str) -> dict:
    """Parse 'N. CODE — Title [E]' style headings."""
    m = re.match(r"^(\d+)\.\s+(.*)$", text.strip())
    if not m:
        raise ValueError(f"Not an entry heading: {text!r}")
    number, rest = m.group(1), clean(m.group(2))
    level = None
    lm = re.search(r"\s*\[([ECASO])\]\s*$", rest)
    if lm:
        level = lm.group(1)
        rest = rest[: lm.start()].strip().rstrip("—–-").strip()
    code = None
    code_text = None
    title = rest
    if " — " in rest:
        left, right = rest.split(" — ", 1)
        left = left.strip()
        if CODE_RE.match(left):
            code = left
            title = right.strip()
        elif CODE_PAIR_RE.match(left):
            code_text = left
            title = right.strip()
    else:
        cm = re.match(r"^(\d{1,2}\.[0-9A-Z]{1,4}(?:/\d{1,2}\.[0-9A-Z]{1,4})+)\s+(.*)$", rest)
        if cm:
            code_text = cm.group(1)
            title = cm.group(2).strip()
    kind = "course" if code else ("note" if code_text else "area")
    return {
        "number": number,
        "code": code,
        "codeText": code_text,
        "title": title,
        "level": level,
        "kind": kind,
        "slug": slug_for_code(code) if code else None,
    }


def parse_roadmap(spec: dict) -> dict:
    path = SRC / spec["source"]
    lines = path.read_text(encoding="utf-8").splitlines()

    # Split into front matter, stages and the final priority section.
    stage_re = re.compile(r"^# STAGE (\d+)\s+[—-]\s+(.+?)\s*$")
    final_re = re.compile(r"^# FINAL PRIORITY CLASSIFICATION\s*$")

    front_lines: list[str] = []
    stages_raw: list[dict] = []
    final_lines: list[str] = []
    current: dict | None = None
    in_final = False

    for line in lines:
        sm = stage_re.match(line)
        if sm:
            current = {"id": int(sm.group(1)), "title": clean(sm.group(2)), "lines": []}
            stages_raw.append(current)
            continue
        if final_re.match(line):
            in_final = True
            current = None
            continue
        if in_final:
            final_lines.append(line)
        elif current is not None:
            current["lines"].append(line)
        else:
            front_lines.append(line)

    front = parse_prose(front_lines)
    h1 = next((b["text"] for b in front if b["type"] == "h1"), spec["label"])
    h2 = next((b["text"] for b in front if b["type"] == "h2"), "")
    # Remove only the title and subtitle from the front blocks; keep other headings.
    removed = False
    kept = []
    for block in front:
        if not removed and block["type"] == "h1":
            removed = True
            continue
        kept.append(block)
    removed = False
    front = []
    for block in kept:
        if not removed and block["type"] == "h2":
            removed = True
            continue
        front.append(block)

    # Classification legend, wherever it appears in the front matter.
    legend: list[dict] = []
    for block in front:
        candidates = list(block.get("items") or [])
        if block["type"] == "p":
            candidates.append(block["text"])
        for item in candidates:
            lm = re.match(r"^\[([ECASO])\]\s+(.+?)\s+—\s+(.+)$", item)
            if lm:
                legend.append({"tag": lm.group(1), "name": lm.group(2).strip(), "text": lm.group(3).strip()})

    stages: list[dict] = []
    for raw in stages_raw:
        stage_lines = raw["lines"]
        # Find the first entry heading; everything before it is stage prose.
        first_entry = None
        plain_allowed = (spec["id"] == "course-6" and raw["id"] == 11) or (
            spec["id"] == "course-18" and raw["id"] in (0, 10, 11)
        )
        for idx, line in enumerate(stage_lines):
            if re.match(r"^### (\d+\.\d+|\d+\.)\s+", line):
                first_entry = idx
                break
            if plain_allowed and re.match(r"^\d+\.\s+.+$", line):
                first_entry = idx
                break
        intro_lines = stage_lines[:first_entry] if first_entry is not None else stage_lines
        body_lines = stage_lines[first_entry:] if first_entry is not None else []
        prose = parse_prose(intro_lines)

        entries: list[dict] = []
        pending_group: str | None = None
        block: list[str] | None = None
        meta: dict | None = None

        def flush() -> None:
            nonlocal block, meta
            if meta is not None and block is not None:
                entry = dict(meta)
                entry["body"] = parse_body(block)
                if pending_group:
                    entry["group"] = pending_group
                entries.append(entry)
            block = None
            meta = None

        for line in body_lines:
            gm = re.match(r"^### (\d+\.\d+)\s+(.+?)\s*$", line)
            if gm:
                flush()
                pending_group = clean(f"{gm.group(1)} {gm.group(2)}")
                continue
            hm = re.match(r"^### (\d+)\.\s+(.+?)\s*$", line)
            if hm:
                flush()
                meta = parse_entry_heading(f"{hm.group(1)}. {hm.group(2)}")
                block = []
                continue
            if plain_allowed:
                pm = re.match(r"^(\d+)\.\s+(.+?)\s*$", line)
                if pm and not line.startswith(" "):
                    flush()
                    meta = parse_entry_heading(f"{pm.group(1)}. {pm.group(2)}")
                    block = []
                    continue
            if block is not None:
                block.append(line)
        flush()

        stages.append(
            {
                "id": raw["id"],
                "label": f"STAGE {raw['id']}",
                "title": raw["title"],
                "prose": prose,
                "entries": entries,
            }
        )

    # Final priority classification.
    final_intro: list[dict] = []
    tiers: list[dict] = []
    outro: list[dict] = []
    tier_re = re.compile(r"^## (TIER \d+|Tier \d+)\s+—\s+(.+?)\s*$")
    current_tier: dict | None = None
    outro_start: int | None = None
    for idx, line in enumerate(final_lines):
        tm = tier_re.match(line)
        if tm:
            current_tier = {"heading": clean(f"{tm.group(1)} — {tm.group(2)}"), "number": int(re.search(r"\d+", tm.group(1)).group(0)), "items": []}
            tiers.append(current_tier)
            continue
        if current_tier is None:
            final_intro.append(line)
            continue
        im = re.match(r"^(\d+)\.\s+(.+?)\s*$", line)
        if im:
            text = clean(im.group(2))
            item = {"number": im.group(1), "text": text, "code": None, "codeText": None, "label": text, "slug": None}
            if " — " in text:
                left, right = text.split(" — ", 1)
                left = left.strip()
                if CODE_RE.match(left):
                    item["code"] = left
                    item["label"] = right.strip()
                    item["slug"] = slug_for_code(left)
                elif CODE_PAIR_RE.match(left):
                    item["codeText"] = left
                    item["label"] = right.strip()
            current_tier["items"].append(item)
            continue
        if line.strip():
            outro_start = idx
            break
    if outro_start is not None:
        outro = parse_prose(final_lines[outro_start:])

    return {
        "id": spec["id"],
        "label": spec["label"],
        "shortLabel": spec["shortLabel"],
        "name": spec["name"],
        "tagline": spec["tagline"],
        "accent": spec["accent"],
        "title": h1,
        "subtitle": h2,
        "front": front,
        "legend": legend,
        "stages": stages,
        "final": {
            "title": "FINAL PRIORITY CLASSIFICATION",
            "intro": parse_prose(final_intro),
            "tiers": tiers,
            "outro": outro,
        },
    }


def collect_strings(value, out: list[str]) -> None:
    if isinstance(value, str):
        out.append(value)
    elif isinstance(value, dict):
        for item in value.values():
            collect_strings(item, out)
    elif isinstance(value, list):
        for item in value:
            collect_strings(item, out)


def tokens(text: str) -> Counter:
    return Counter(re.findall(r"[a-z0-9]+", text.lower()))


def main() -> None:
    roadmaps = [parse_roadmap(spec) for spec in ROADMAPS]

    # Coverage check: every token in each source file must appear in the output.
    ok = True
    for spec, roadmap in zip(ROADMAPS, roadmaps):
        source_text = (SRC / spec["source"]).read_text(encoding="utf-8")
        source_tokens = tokens(source_text)
        strings: list[str] = []
        collect_strings(roadmap, strings)
        # Stage labels ("STAGE 0" ... "STAGE 11") are rendered from the stage id.
        strings.append(" ".join(f"STAGE {stage['id']}" for stage in roadmap["stages"]))
        out_tokens = tokens(" ".join(strings))
        missing = source_tokens - out_tokens
        if missing:
            ok = False
            print(f"[{spec['id']}] MISSING TOKENS: {dict(list(missing.items())[:20])}", file=sys.stderr)
        else:
            print(f"[{spec['id']}] token coverage OK ({sum(source_tokens.values())} tokens)")

    if not ok:
        sys.exit(1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"roadmaps": roadmaps}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    for roadmap in roadmaps:
        entries = [e for s in roadmap["stages"] for e in s["entries"]]
        courses = [e for e in entries if e["kind"] == "course"]
        unique = {e["code"] for e in courses}
        tier_items = sum(len(t["items"]) for t in roadmap["final"]["tiers"])
        print(
            f"{roadmap['id']}: {len(roadmap['stages'])} stages, {len(entries)} entries "
            f"({len(courses)} subject entries, {len(unique)} unique codes), {tier_items} tier items"
        )
    print(f"Wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
