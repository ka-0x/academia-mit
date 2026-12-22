#!/usr/bin/env python3
"""Build a finance roadmap entry from scripts/sources/course-15-3.md and append to roadmaps.json."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "scripts" / "sources" / "course-15-3.md"
OUT = ROOT / "src" / "data" / "roadmaps.json"

text = SRC.read_text(encoding="utf-8")

def clean(s):
    return re.sub(r"\s+", " ", s.replace("\u00a0", " ")).strip()

def slug_for_code(code):
    return re.sub(r"[^a-z0-9]+", "-", code.lower()).strip("-")

CODE_RE = re.compile(r"^\d{1,2}\.[0-9A-Z]{1,4}$")

def parse_subject_cell(cell):
    # returns (starred, code, title)
    cell = clean(cell)
    starred = cell.startswith("★")
    if starred:
        cell = cell.lstrip("★").strip()
    # extract code
    m = re.match(r"^(\d{1,2}\.[0-9A-Z]{1,4}(?:/\d{1,2}\.[0-9A-Z]{1,4})?)\s+(.*)$", cell)
    if not m:
        return starred, None, cell
    code = m.group(1)
    title = m.group(2).strip()
    return starred, code, title

def split_table_row(line):
    # markdown table row
    line = line.strip()
    if not line.startswith("|"):
        return None
    parts = [p.strip() for p in line.strip().strip("|").split("|")]
    return parts

# Parse phases
# Find phase headings
phase_pattern = re.compile(r"^###\s+(Phase\s+\d+:\s*.+|Needed only for an MIT-equivalent degree.*)$", re.M)
matches = list(phase_pattern.finditer(text))

phases = []  # list of (title, body_text)
for i, m in enumerate(matches):
    start = m.end()
    end = matches[i+1].start() if i+1 < len(matches) else len(text)
    # also stop at ## headings
    body = text[start:end]
    # cut at next ## 
    cut = body.find("\n## ")
    if cut != -1:
        body = body[:cut]
    phases.append((m.group(1).strip(), body))

# Also capture goal table (under ## Which subjects matter most for each goal)
goal_section = ""
gm = re.search(r"## Which subjects matter most for each goal(.*?)(?=\n## |\Z)", text, re.S)
if gm:
    goal_section = gm.group(1)

# Parse a table into list of row dicts given header
def parse_tables(body):
    tables = []
    lines = body.splitlines()
    i = 0
    while i < len(lines):
        if lines[i].strip().startswith("|"):
            # collect table
            tbl = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                tbl.append(lines[i])
                i += 1
            # parse
            rows = []
            header = None
            for j, l in enumerate(tbl):
                parts = split_table_row(l)
                if parts is None:
                    continue
                if j == 0:
                    header = parts
                    continue
                if all(re.fullmatch(r"[-: ]+", p) for p in parts):
                    continue
                rows.append((header, parts))
            tables.append((header, [r[1] for r in rows]))
        else:
            i += 1
    return tables

# Build stages
stages = []
subject_lookup = {}  # number -> {code,title,slug}
stage_id = 0
for phase_title, body in phases:
    stage_id += 1
    tables = parse_tables(body)
    entries = []
    prose = []
    # For GIR section, no numbered subject tables; handle separately
    is_gir = "MIT-equivalent degree" in phase_title
    if is_gir:
        # build a ul of requirements from the table
        for header, rows in tables:
            for row in rows:
                if len(row) >= 2:
                    prose.append({"type": "labeled", "label": row[0] + ":", "text": row[1]})
        # add a note
        prose.insert(0, {"type": "p", "text": "These are General Institute Requirements. They build scientific reasoning but are not priorities for your goals."})
        stages.append({
            "id": stage_id,
            "label": f"Stage {stage_id-1}" if False else f"Phase {stage_id}",
            "title": phase_title.replace("### ", "").strip() if False else phase_title,
            "prose": prose,
            "entries": [],
        })
        # fix label/title
        stages[-1]["label"] = "GIRs" if is_gir else f"Phase {stage_id}"
        continue

    # normal phase: entries from table(s). There may be one table.
    for header, rows in tables:
        # header like ['#','Subject','Take after','Why it matters']
        for row in rows:
            if not row or len(row) < 4:
                continue
            num = clean(row[0])
            if not re.fullmatch(r"\d+", num):
                continue
            subject_cell = row[1]
            take_after = clean(row[2])
            why = clean(row[3])
            starred, code, title = parse_subject_cell(subject_cell)
            level = "E" if starred else "O"
            slug = slug_for_code(code) if (code and CODE_RE.match(code)) else None
            body_blocks = []
            if take_after:
                body_blocks.append({"type": "prereq", "label": "Take after:", "text": take_after})
            if why:
                body_blocks.append({"type": "why", "label": "Why it matters:", "text": why})
            entry = {
                "number": num,
                "code": code,
                "codeText": None,
                "title": title,
                "level": level,
                "kind": "course",
                "slug": slug,
                "body": body_blocks,
            }
            entries.append(entry)
            subject_lookup[num] = {"code": code, "title": title, "slug": slug, "starred": starred}

    # stage label: "Phase N"
    # derive phase number from title
    pm = re.search(r"Phase\s+(\d+)", phase_title)
    phase_num = pm.group(1) if pm else str(stage_id)
    stages.append({
        "id": int(phase_num) if phase_num.isdigit() else stage_id,
        "label": f"Phase {phase_num}",
        "title": phase_title,
        "prose": [],
        "entries": entries,
    })

# Build tiers from goal table
tiers = []
gm2 = re.search(r"\|\s*Goal\s*\|\s*Priority subjects\s*\|", goal_section)
goal_rows = []
# parse table in goal_section
gtabs = parse_tables(goal_section)
for header, rows in gtabs:
    for row in rows:
        if len(row) >= 2:
            goal_rows.append(row)

tier_number = 1
for row in goal_rows:
    goal = clean(row[0])
    subjects_str = clean(row[1])
    # extract numbers
    nums = re.findall(r"\d+", subjects_str)
    items = []
    for n in nums:
        info = subject_lookup.get(n)
        if not info:
            continue
        items.append({
            "number": n,
            "text": info["title"],
            "code": info["code"],
            "codeText": None,
            "label": info["code"] or info["title"],
            "slug": info["slug"],
        })
    if items:
        tiers.append({
            "heading": goal,
            "number": tier_number,
            "items": items,
        })
        tier_number += 1

# Build roadmap object
roadmap = {
    "id": "course-15-3",
    "label": "Course 15-3",
    "shortLabel": "15-3",
    "name": "Finance (MIT Course 15-3)",
    "tagline": "Finance, investing, corporate finance, quantitative finance and building a firm.",
    "accent": "gold",
    "title": "Course 15-3 Finance",
    "subtitle": "The investor's self-study roadmap: MIT Course 15-3 (finance) plus the mathematics, computing and economics it rests on.",
    "front": [
        {"type": "p", "text": "An investor's self-study roadmap built on MIT Course 15-3 (finance), with the mathematics, statistics, computing, economics, accounting and law it rests on."},
        {"type": "labeled", "label": "★", "text": "must take for your goals. There are 42 of these."},
        {"type": "labeled", "label": "†", "text": "my suggested order, not an official MIT prerequisite, or a detail I could not confirm."},
    ],
    "legend": [
        {"tag": "E", "name": "Essential", "text": "Must take for your goals (starred subjects)."},
        {"tag": "O", "name": "Optional", "text": "Valuable additional knowledge."},
    ],
    "stages": stages,
    "final": {
        "title": "Priority classification",
        "intro": [
            {"type": "p", "text": "Do Phases 1-4 whatever the goal. Then lean toward your track, using the numbers above."},
        ],
        "tiers": tiers,
        "outro": [
            {"type": "p", "text": "The 42 starred subjects come to roughly 6,000 hours by MIT's unit measure: about six years at 20 hours a week, or three at 40."},
        ],
    },
}

# Merge into roadmaps.json
data = json.loads(OUT.read_text(encoding="utf-8"))
# remove existing course-15-3 if present
data["roadmaps"] = [r for r in data["roadmaps"] if r.get("id") != "course-15-3"]
data["roadmaps"].append(roadmap)
OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("Added finance roadmap. Stages:", len(stages), "Subjects:", len(subject_lookup), "Tiers:", len(tiers))
