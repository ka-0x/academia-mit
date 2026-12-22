#!/usr/bin/env python3
"""Build the four curriculum YAML files from the source roadmap Markdown.

Usage: python3 scripts/generate-curriculum.py
Sources: scripts/sources/course-6.md, course-17.md, course-18.md
Outputs: content/curriculum/6-3.yaml, 6-5.yaml, 17.yaml, 18.yaml

The source roadmaps are the user's own curriculum documents. This script only
restructures them; it does not add courses, completions or claims.
"""
from __future__ import annotations

import re
import sys
from collections import OrderedDict
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("PyYAML is required: python3 -m pip install pyyaml")

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "scripts" / "sources"
OUT = ROOT / "content" / "curriculum"
LEVELS = "ECASO"
CODE_RE = re.compile(r"\b\d{1,2}\.[0-9A-Z]{1,4}(?:\[J\])?\b")
CODE_EXACT = re.compile(r"^[0-9]{1,2}\.[0-9A-Z]{1,4}(?:\[J\])?(?:/[0-9]{1,2}\.[0-9A-Z]{1,4})?$")

# Cross-listed and equivalent subjects that must appear once with aliases.
ALIAS_TO_CANONICAL = {
    "24.04": "17.01",
    "15.302": "17.045",
    "18.C06": "18.06",
}
CANONICAL_DISPLAY = {
    "17.01": "17.01[J]",
    "17.045": "17.045[J]",
    "18.06": "18.06",
}
KNOWN_ALIASES = {
    "17.01": [{"code": "24.04[J]", "title": "Justice", "note": "Cross-listed subject. One subject, two numbers."}],
    "17.045": [{"code": "15.302[J]", "title": "Power: Interpersonal, Organizational, and Global Dimensions", "note": "Cross-listed subject. One subject, two numbers."}],
    "18.06": [{"code": "18.C06", "title": "Linear Algebra and Optimization", "note": "Alternative foundation subject. Take one, not both."}],
}
# Words in prerequisite lines that map to subjects in the same roadmap.
TEXT_PREREQS = {
    "precalculus": None,
    "calculus i": "18.01",
    "calculus ii": "18.02",
    "single variable calculus": "18.01",
    "multivariable calculus": "18.02",
    "differential equations": "18.03",
    "linear algebra": "18.06",
}


def base_code(code: str) -> str:
    return code.strip().upper().replace("[J]", "").replace(" ", "")


def canonical_key(code: str) -> str:
    b = base_code(code)
    return ALIAS_TO_CANONICAL.get(b, b)


def slugify(value: str) -> str:
    value = value.replace("[J]", " j").lower()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def clean(text: str) -> str:
    text = text.replace("\u00a0", " ").strip()
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"^\-\s+", "", text)
    return re.sub(r"\s+", " ", text).strip()


def strip_period(text: str) -> str:
    return text.strip().rstrip(".").strip()


def extract_prereq_codes(text: str) -> list[str]:
    found: list[str] = []
    for m in CODE_RE.findall(text):
        if base_code(m) not in [base_code(x) for x in found]:
            found.append(m.upper() if not m.endswith("[J]") else m.upper())
    low = text.lower()
    for phrase, code in TEXT_PREREQS.items():
        if code and phrase in low and code not in found:
            found.append(code)
    return found


def parse_heading(text: str, default_level: str | None = None) -> dict:
    text = clean(text)
    level = default_level
    m = re.search(r"\[([ECASO])\]\s*$", text)
    if m:
        level = m.group(1)
        text = text[: m.start()].strip()
    parts = re.split(r"\s+—\s+", text, maxsplit=1)
    code = ""
    title = text
    if len(parts) == 2 and CODE_EXACT.match(parts[0].strip()):
        code, title = parts[0].strip(), parts[1].strip()
    return {"code": code, "title": clean(title), "level": level}


def parse_body(lines: list[str], default_level: str = "C") -> dict:
    topics: list[str] = []
    why = ""
    prereq_bits: list[str] = []
    coreq_bits: list[str] = []
    notes: list[str] = []
    mode = None
    why_mode = False
    for raw in lines:
        line = raw.strip()
        if not line or line == "---":
            continue
        if line.strip("* ").lower() in ("topics:", "study:"):
            mode = "topics"
            why_mode = False
            continue
        if mode == "topics":
            if line.startswith("- "):
                t = strip_period(clean(line))
                if t:
                    topics.append(t)
                continue
            mode = None
        if line.startswith("- "):
            # Bullets outside a topics block belong to the previous label.
            if why_mode and why:
                pass
            continue
        m = re.match(r"^\*\*(Prerequisites?|Prerequisite/corequisite|Corequisites?):?\*\*:?\s*(.*)$", line, re.I)
        if not m:
            m = re.match(r"^(Prerequisites?|Prerequisite/corequisite|Corequisites?):\s*(.*)$", line, re.I)
        if m:
            label = m.group(1).lower()
            rest = clean(m.group(2))
            why_mode = False
            if "coreq" in label:
                coreq_bits.append(rest)
                mode = "coreq" if not rest else None
            else:
                prereq_bits.append(rest)
                mode = "prereq" if not rest else None
            continue
        if mode in ("prereq", "coreq"):
            if line.startswith("- "):
                (prereq_bits if mode == "prereq" else coreq_bits).append(strip_period(clean(line)))
                continue
            mode = None
        m = re.match(r"^\*\*(Why it matters|Quant importance|Why):?\*\*:?\s*(.*)$", line, re.I)
        if not m:
            m = re.match(r"^(Why it matters|Quant importance|Why):\s*(.*)$", line, re.I)
        if m:
            why = clean(m.group(2))
            why_mode = True
            continue
        m = re.match(r"^\*\*(Note|Notes|Important|Recommendation):?\*\*:?\s*(.*)$", line, re.I)
        if m:
            notes.append(clean(m.group(2)))
            why_mode = False
            continue
        if line.lower().startswith(("this is cross-listed", "this is a prerequisite for", "this is a corequisite for")):
            notes.append(clean(line))
            why_mode = False
            continue
        if why_mode:
            # Continue a multi-line Why paragraph.
            if line.startswith("#") or line.startswith("**"):
                why_mode = False
            else:
                why = (why + " " + clean(line)).strip()
                continue
        if not why and not prereq_bits and not coreq_bits and not notes:
            why = clean(line)
            why_mode = True
    # Remove duplicates from joined prerequisite text.
    prereq_text = " ".join(x for x in prereq_bits if x)
    coreq_text = " ".join(x for x in coreq_bits if x)
    return {
        "topics": topics,
        "why": why.strip(),
        "prerequisiteText": prereq_text.strip(),
        "corequisiteText": coreq_text.strip(),
        "prerequisites": extract_prereq_codes(prereq_text),
        "notes": " ".join(dict.fromkeys(x for x in notes if x)),
        "level": default_level,
    }


def make_course(number: str, head: dict, body: dict, stage_id: int, kind: str, default_level: str = "C") -> dict:
    code = head.get("code", "")
    title = head["title"]
    level = head.get("level") or body.get("level") or default_level
    return {
        "number": number,
        "code": code,
        "title": title,
        "level": level,
        "kind": kind,
        "stageIds": [stage_id],
        "topics": body["topics"],
        "why": body["why"],
        "prerequisiteText": body["prerequisiteText"],
        "corequisiteText": body["corequisiteText"],
        "prerequisites": body["prerequisites"],
        "notes": body["notes"],
        "sourceOrder": int(number) if str(number).isdigit() else 999,
    }


def stage_summary(lines: list[str]) -> str:
    paras: list[str] = []
    buf: list[str] = []
    for raw in lines:
        line = raw.strip()
        if not line:
            if buf:
                paras.append(" ".join(buf))
                buf = []
                if len(paras) >= 2:
                    break
            continue
        if line.startswith(("#", "-", "**", "|", ">")) or line == "---":
            if buf:
                paras.append(" ".join(buf))
                buf = []
            if paras:
                break
            continue
        buf.append(clean(line))
    if buf and len(paras) < 2:
        paras.append(" ".join(buf))
    text = " ".join(paras).strip()
    if len(text) > 520:
        text = text[:517].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return text


# ---------------------------------------------------------------------------
# Course 6 and Course 18: "###" course headings, plus plain numbered lists.
# ---------------------------------------------------------------------------
def parse_course_6_or_18(kind: str) -> list[dict]:
    path = SRC / f"course-{kind}.md"
    lines = path.read_text(encoding="utf-8").splitlines()
    stages: list[dict] = []
    stage: dict | None = None
    block: list[str] | None = None
    block_meta: dict | None = None

    def flush():
        nonlocal block, block_meta
        if block_meta is not None and block is not None:
            level = block_meta["head"].get("level") or block_meta.get("defaultLevel", "C")
            body = parse_body(block, level)
            body["level"] = level
            c = make_course(
                block_meta["number"], block_meta["head"], body, stage["id"], block_meta["kind"], level
            )
            c["level"] = body["level"]
            stage["courses"].append(c)
        block = None
        block_meta = None

    i = 0
    while i < len(lines):
        line = lines[i]
        m = re.match(r"^# STAGE (\d+)\s+[—-]\s+(.+?)\s*$", line)
        if m:
            flush()
            intro: list[str] = []
            j = i + 1
            while j < len(lines) and not lines[j].startswith("### ") and not re.match(r"^\d+\.\s+", lines[j]):
                if re.match(r"^# (STAGE|FINAL)", lines[j]):
                    break
                intro.append(lines[j])
                j += 1
            stage = {"id": int(m.group(1)), "title": m.group(2).strip(), "summary": stage_summary(intro), "courses": []}
            stages.append(stage)
            i += 1
            continue
        if line.startswith("# FINAL PRIORITY CLASSIFICATION"):
            flush()
            break
        if stage is None:
            i += 1
            continue

        plain_allowed = (kind == 6 and stage["id"] == 11) or (kind == 18 and stage["id"] in (10, 11))
        m = re.match(r"^### (\d+)\.\s+(.+?)\s*$", line)
        if m:
            flush()
            block = []
            block_meta = {"number": m.group(1), "head": parse_heading(m.group(2)), "kind": "course", "defaultLevel": "C"}
            i += 1
            continue
        m = re.match(r"^(\d+)\.\s+(.+?)\s*$", line) if plain_allowed else None
        if m:
            flush()
            head = parse_heading(m.group(2))
            block = []
            block_meta = {
                "number": m.group(1),
                "head": head,
                "kind": "course" if head["code"] else "area",
                "defaultLevel": "C",
            }
            i += 1
            continue
        if kind == 18 and stage["id"] == 0:
            m = re.match(r"^(\d+)\.\s+(.+?)\s+—\s+\[([ECASO])\]\s*$", line)
            if m:
                flush()
                block = []
                block_meta = {
                    "number": m.group(1),
                    "head": {"code": "", "title": clean(m.group(2)), "level": m.group(3)},
                    "kind": "area",
                    "defaultLevel": m.group(3),
                }
                i += 1
                continue
        if block is not None:
            block.append(line)
        i += 1
    flush()
    return stages


# ---------------------------------------------------------------------------
# Course 17: bold numbered subject lines and stage subheadings.
# ---------------------------------------------------------------------------
def parse_course_17() -> list[dict]:
    lines = (SRC / "course-17.md").read_text(encoding="utf-8").splitlines()
    stages: list[dict] = []
    stage: dict | None = None
    current_level = "C"
    block: list[str] | None = None
    block_meta: dict | None = None
    objective: list[str] = []
    in_objective = False

    def flush():
        nonlocal block, block_meta
        if block_meta is not None and block is not None:
            body = parse_body(block, block_meta.get("defaultLevel", "C"))
            c = make_course(
                block_meta["number"], block_meta["head"], body, stage["id"], block_meta["kind"], block_meta.get("defaultLevel", "C")
            )
            c["level"] = block_meta["head"].get("level", block_meta.get("defaultLevel", "C"))
            stage["courses"].append(c)
        block = None
        block_meta = None

    i = 0
    while i < len(lines):
        line = lines[i]
        m = re.match(r"^# SECTION \d+\s+—\s+STAGE (\d+)(?::|\s+—)\s*(.+?)\s*$", line)
        if m:
            flush()
            stage = {"id": int(m.group(1)), "title": m.group(2).strip(), "summary": "", "courses": []}
            stages.append(stage)
            current_level = "C"
            objective = []
            in_objective = False
            i += 1
            continue
        if re.match(r"^# SECTION 14\b", line):
            flush()
            break
        if stage is None:
            i += 1
            continue
        if line.strip() == "## Objective":
            flush()
            in_objective = True
            i += 1
            continue
        if in_objective:
            if line.startswith("#"):
                in_objective = False
            elif line.strip() and not line.startswith("**"):
                objective.append(line.strip())
                i += 1
                continue
            else:
                in_objective = False
                stage["summary"] = stage_summary(objective)
        m = re.match(r"^### (.+?)\s*$", line)
        if m:
            flush()
            h = m.group(1).lower()
            if "advanced" in h:
                current_level = "A"
            elif "essential" in h:
                current_level = "E"
            elif "core" in h:
                current_level = "C"
            elif "formal undergraduate" in h:
                current_level = "E"
            elif "additional" in h or "alongside" in h or "economics subjects" in h or "philosophy and ethics" in h or "communication" in h or "history" in h or "psychology" in h:
                current_level = "C"
            i += 1
            continue
        m = re.match(r"^\*\*(\d+)\.\s+(.+?)\*\*\s*$", line)
        if m:
            flush()
            head = parse_heading(m.group(2), current_level)
            block = []
            block_meta = {"number": m.group(1), "head": head, "kind": "course", "defaultLevel": current_level}
            i += 1
            continue
        # Stage 10 knowledge areas after the formal subjects.
        if stage["id"] == 10 and line.strip() == "Alongside the formal subjects, study:":
            flush()
            j = i + 1
            areas: list[str] = []
            while j < len(lines) and (lines[j].strip() == "" or lines[j].strip().startswith("- ")):
                if lines[j].strip().startswith("- "):
                    areas.append(strip_period(clean(lines[j])))
                j += 1
            why = ""
            if j < len(lines) and lines[j].strip().startswith("Why:"):
                why = clean(lines[j].split(":", 1)[1])
            for k, area in enumerate(areas, start=1):
                c = make_course(
                    f"{129 + k}",
                    {"code": "", "title": area, "level": "C"},
                    {"topics": [], "why": why, "prerequisiteText": "", "corequisiteText": "", "prerequisites": [], "notes": ""},
                    10,
                    "area",
                    "C",
                )
                c["sourceOrder"] = 130 + k
                stage["courses"].append(c)
            i = j + 1
            continue
        if block is not None:
            block.append(line)
        i += 1
    flush()
    for s in stages:
        if not s["summary"]:
            s["summary"] = stage_summary(objective)
    # Fallback summaries if Objective came after a section without a heading break.
    for s in stages:
        if not s["summary"]:
            s["summary"] = f"Stage {s['id']} of the Course 17 sequence: {s['title']}."
    return stages


def parse_tiers(kind: str, lookup: dict[str, dict]) -> dict:
    """Parse the Tier 1/2/3 lists that exist in the Course 6 and 18 roadmaps."""
    path = SRC / f"course-{kind}.md"
    if kind == 17:
        return {}
    lines = path.read_text(encoding="utf-8").splitlines()
    tiers: dict[str, dict] = {}
    current = None
    names = {1: "Must master", 2: "Strongly recommended", 3: "Advanced specialization"}
    for line in lines:
        m = re.match(r"^## TIER (\d)\b", line, re.I)
        if m:
            n = int(m.group(1))
            current = str(n)
            tiers[current] = {"id": n, "title": names[n], "items": []}
            continue
        if current and line.startswith("# "):
            current = None
        if not current:
            continue
        m = re.match(r"^\d+\.\s+(.+?)\s*$", line)
        if not m:
            continue
        text = clean(m.group(1))
        if " — " not in text:
            continue
        code_part, label = text.split(" — ", 1)
        code_part = strip_period(code_part)
        label = strip_period(label)
        key = canonical_key(code_part) if CODE_EXACT.match(code_part) else None
        course = lookup.get(key) if key else None
        tiers[current]["items"].append(
            {
                "code": CANONICAL_DISPLAY.get(key, code_part) if key else code_part,
                "label": label,
                "course": course["id"] if course else None,
                "external": course is None,
            }
        )
    return tiers


# ---------------------------------------------------------------------------
# Track normalization
# ---------------------------------------------------------------------------
def normalize_track(track: str, stages: list[dict], meta: dict, tiers_raw: dict | None = None) -> dict:
    """Deduplicate subjects, assign IDs, merge aliases and rebuild stages."""
    flat: list[dict] = []
    for s in stages:
        for c in s["courses"]:
            c = dict(c)
            c["primaryStage"] = s["id"]
            flat.append(c)

    by_key: "OrderedDict[str, dict]" = OrderedDict()
    area_seq = 0
    for c in flat:
        code = c["code"]
        if c["kind"] == "area" or not code:
            area_seq += 1
            c["kind"] = "area"
            c["code"] = f"AREA-{c['primaryStage']}-{c['number']:0>3}" if str(c["number"]).isdigit() else f"AREA-{c['primaryStage']}-{area_seq:0>3}"
            c["id"] = f"area-{c['sourceOrder']:0>3}-{slugify(c['title'])}"
            c["key"] = c["id"]
            by_key[c["id"]] = c
            continue
        key = canonical_key(code)
        c["key"] = key
        c["code"] = CANONICAL_DISPLAY.get(key, code)
        c["prerequisites"] = [p for p in c["prerequisites"] if canonical_key(p) != key]
        if key in by_key:
            existing = by_key[key]
            if c["primaryStage"] not in existing["stageIds"]:
                existing["stageIds"].append(c["primaryStage"])
                existing["stageIds"].sort()
            for t in c["topics"]:
                if t not in existing["topics"]:
                    existing["topics"].append(t)
            if not existing["why"] and c["why"]:
                existing["why"] = c["why"]
            if not existing["prerequisiteText"] and c["prerequisiteText"]:
                existing["prerequisiteText"] = c["prerequisiteText"]
            if not existing["corequisiteText"] and c["corequisiteText"]:
                existing["corequisiteText"] = c["corequisiteText"]
            for p in c["prerequisites"]:
                if canonical_key(p) != key and p not in existing["prerequisites"]:
                    existing["prerequisites"].append(p)
            if not existing["notes"] and c["notes"]:
                existing["notes"] = c["notes"]
            if c.get("notes") and c["notes"] not in existing.get("notes", ""):
                if existing.get("notes"):
                    existing["notes"] += " " + c["notes"]
                else:
                    existing["notes"] = c["notes"]
            continue
        by_key[key] = c

    # Assign final IDs and aliases.
    used_ids: set[str] = set()
    for key, c in by_key.items():
        if c["kind"] == "area":
            c["id"] = c["id"]
        else:
            base_id = slugify(c["code"].replace("[J]", " j"))
            c["id"] = base_id
        if c["id"] in used_ids:
            c["id"] = f"{c['id']}-{c['sourceOrder']}"
        used_ids.add(c["id"])
        c["aliases"] = KNOWN_ALIASES.get(key, []) if c["kind"] == "course" else []
        c["tier"] = None

    # Attach tiers after IDs exist.
    tiers = tiers_raw or {}
    for tier in tiers.values():
        for item in tier["items"]:
            if item["course"]:
                course = next((c for c in by_key.values() if c["id"] == item["course"]), None)
                if course:
                    if course["tier"] is None or tier["id"] < course["tier"]:
                        course["tier"] = tier["id"]

    # Rebuild stages: each stage holds its primary subjects; review subjects are
    # subjects that the source repeats in another stage.
    all_courses = list(by_key.values())
    out_stages: list[dict] = []
    for s in stages:
        primary = [c for c in all_courses if c["primaryStage"] == s["id"]]
        primary.sort(key=lambda x: x["sourceOrder"])
        review = [
            c["id"]
            for c in all_courses
            if c["primaryStage"] != s["id"] and s["id"] in c["stageIds"]
        ]
        out_stages.append({"id": s["id"], "title": s["title"], "summary": s["summary"], "courses": primary, "reviewCourses": review})

    def course_out(c: dict) -> dict:
        d = {
            "id": c["id"],
            "code": c["code"],
            "title": c["title"],
            "kind": c["kind"],
            "level": c["level"],
            "status": "not-started",
            "startedOn": None,
            "completedOn": None,
            "hoursLogged": 0,
            "tier": c["tier"],
            "stageId": c["primaryStage"],
            "stages": c["stageIds"],
            "prerequisites": c["prerequisites"],
            "prerequisiteText": c["prerequisiteText"],
            "corequisiteText": c["corequisiteText"],
            "aliases": c["aliases"],
            "topics": c["topics"],
            "why": c["why"],
            "notes": c["notes"],
            "resources": (
                [
                    {
                        "type": "ocw-search",
                        "url": "https://ocw.mit.edu/search/?q=" + c["code"].replace("[J]", "J"),
                        "label": "Search MIT OpenCourseWare",
                    }
                ]
                if c["kind"] == "course"
                else []
            ),
            "problemSets": [],
            "reflections": [],
        }
        return d

    # Ensure tiers preserve a lookup by output ID.
    for tier in tiers.values():
        for item in tier["items"]:
            if item["course"]:
                # Course IDs were finalized above; find by key.
                key = next((k for k, c in by_key.items() if c["id"] == item["course"]), None)
                item["course"] = by_key[key]["id"] if key else None

    out = {}
    out["track"] = track
    out["title"] = meta["title"]
    out["shortTitle"] = meta["shortTitle"]
    out["department"] = meta["department"]
    out["summary"] = meta["summary"]
    out["mission"] = meta.get("mission", "")
    out["sourceNote"] = meta["sourceNote"]
    out["stages"] = [
        {"id": s["id"], "title": s["title"], "summary": s["summary"], "reviewCourses": s["reviewCourses"], "courses": [course_out(c) for c in s["courses"]]}
        for s in out_stages
    ]
    out["tiers"] = tiers
    return out


def flatten_courses(track: dict) -> list[dict]:
    return [c for s in track["stages"] for c in s["courses"]]


# Course 6 split rules. The source is one combined 6-3 / 6-5 roadmap.
SOFTWARE_TOPICS_6 = {108, 109, 110, 115, 117, 118}
HARDWARE_TOPICS_6 = {92, 93, 94, 95, 96, 97, 98, 100, 106, 112, 113, 119, 120}
CORE_SHARE_STAGE_2 = {"6.1910", "6.2050", "6.5900", "6.5931"}
EE_STAGE_2 = {"6.1920", "6.2060", "6.5910", "6.5920", "6.5081"}
EE_STAGE_4_6_SHARED = {"6.2000", "6.3000", "6.3010", "6.3100"}


def belongs_to_six(c: dict, target: str) -> bool:
    s = c["primaryStage"]
    n = c["sourceOrder"]
    code = base_code(c["code"]) if c["code"] else ""
    track_id = "6-3" if target == "6-3" else "6-5"
    other = "6-5" if track_id == "6-3" else "6-3"
    if s in (0, 1, 7):
        return True
    if s == 2:
        if code in CORE_SHARE_STAGE_2:
            return True
        if code in EE_STAGE_2:
            return track_id == "6-5"
        return True
    if s == 3:
        if code == "6.1040":
            return track_id == "6-3"
        return True
    if s in (4, 5, 6):
        if code in EE_STAGE_4_6_SHARED:
            return True
        return track_id == "6-5"
    if s == 8:
        if track_id == "6-5":
            return code in {"6.3900", "6.3720", "6.C571", "6.3730"}
        return True
    if s == 9:
        if code in {"6.5940", "6.2400", "6.2410"}:
            return True
        return track_id == "6-5"
    if s == 10:
        return True  # repeated security/systems subjects; merged into earlier stages
    if s == 11:
        if n in SOFTWARE_TOPICS_6:
            return track_id == "6-3"
        if n in HARDWARE_TOPICS_6:
            return track_id == "6-5"
        return True
    return True


def split_six_stages(all_stages: list[dict], target: str) -> list[dict]:
    out = []
    for s in all_stages:
        tagged = [dict(c, primaryStage=s["id"]) for c in s["courses"]]
        courses = [c for c in tagged if belongs_to_six(c, target)]
        out.append({"id": s["id"], "title": s["title"], "summary": s["summary"], "courses": courses})
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    six_all = parse_course_6_or_18(6)
    eighteen = parse_course_6_or_18(18)
    seventeen = parse_course_17()

    # Course 18 final normalization first: build lookup for tiers.
    meta18 = {
        "title": "Mathematics",
        "shortTitle": "Course 18",
        "department": "Mathematics",
        "summary": "A quantitative research curriculum: calculus, probability, statistics, analysis, optimization, stochastic modelling and advanced mathematics.",
        "mission": "Develop the mathematical knowledge required for advanced quantitative research, algorithmic trading, statistical arbitrage, mathematical finance, stochastic modelling and quantitative investment research.",
        "sourceNote": "Built from the supplied MIT Course 18 quantitative research roadmap. Stages 10 and 11 are exploration and additional mathematics, not claims about degree requirements.",
    }
    eighteen_preview = normalize_track("18", eighteen, meta18)
    lookup18 = {c["key"] if "key" in c else canonical_key(c["code"]): {"id": c["id"]} for c in flatten_courses(eighteen_preview) if c["kind"] == "course"}
    tiers18 = parse_tiers(18, lookup18)
    eighteen_final = normalize_track("18", eighteen, meta18, tiers18)

    meta17 = {
        "title": "Political Science",
        "shortTitle": "Course 17",
        "department": "Political Science",
        "summary": "A roadmap for power, leadership, governance and decision-making: political philosophy, institutions, comparative politics, public policy, international relations, methods and leadership.",
        "mission": "Develop the intellectual, analytical, ethical and practical capabilities necessary to lead people and institutions responsibly, understand power, make sound decisions under uncertainty and design effective institutions.",
        "sourceNote": "Built from the supplied MIT Course 17 roadmap. The source has no tier lists. Where it gives no E/C/A/S/O tag, subjects use the source group (Essential → E, Core → C, Advanced → A, otherwise C).",
    }
    seventeen_final = normalize_track("17", seventeen, meta17, {})
    # Public-safe priorities block for the Priorities tab. It restates SECTION 14
    # ("THE FORMAL COURSE 17 DEGREE SELECTION I WOULD PRIORITISE") of
    # scripts/sources/course-17.md. It is a proposed selection, not a requirement.
    id_by_code = {c["code"]: c["id"] for c in flatten_courses(seventeen_final) if c["kind"] == "course"}

    def course_id(code: str) -> str | None:
        return id_by_code.get(code)

    seventeen_final["priorities"] = {
        "note": "Course 17 uses a field-based degree selection instead of tiers. Students pick restricted electives across the department's fields, plus the required research subjects. No tier list exists in the source roadmap, so none was invented.",
        "selectionTitle": "My proposed seven-subject restricted-elective selection (thesis route)",
        "selection": [
            {"field": "Political Philosophy / Social Theory", "code": "17.045[J]", "course": course_id("17.045[J]"), "label": "Power", "reason": "Direct study of power, authority and influence."},
            {"field": "American Politics", "code": "17.263", "course": course_id("17.263"), "label": "Electoral Politics, Public Opinion, and Democracy", "reason": "Political behaviour, elections and public opinion."},
            {"field": "Public Policy", "code": "17.30[J]", "course": course_id("17.30[J]"), "label": "Making Public Policy", "reason": "Understand how government decisions are made."},
            {"field": "International Relations / Comparative Politics", "code": "17.50", "course": course_id("17.50"), "label": "Introduction to Comparative Politics", "reason": "Compare institutions and political systems across countries."},
            {"field": "Additional elective 1", "code": "17.571", "course": course_id("17.571"), "label": "African Democracy and Development", "reason": "Regional governance and state-building."},
            {"field": "Additional elective 2", "code": "17.309[J]", "course": course_id("17.309[J]"), "label": "Science, Technology, and Public Policy", "reason": "Technology, government and national development."},
            {"field": "Additional elective 3", "code": "17.41", "course": course_id("17.41"), "label": "Introduction to International Relations", "reason": "International power, conflict and cooperation."},
        ],
        "required": [
            {"code": "17.801", "label": "Political Science Scope and Methods", "course": course_id("17.801")},
            {"code": "17.803", "label": "Political Science Laboratory", "course": course_id("17.803")},
        ],
        "footnote": "The thesis route also needs 17.THT (Thesis Research Design Seminar) and 17.THU (Undergraduate Political Science Thesis), which are not in the subject list above. The department must confirm that the selected subjects satisfy the relevant field classifications for the student's catalogue year. This selection is a proposal, not a claim about degree requirements.",
    }

    # Course 6 tiers are the same combined list for both tracks; external items
    # are preserved with course: null and are not counted in track progress.
    six_preview = normalize_track("6-5", split_six_stages(six_all, "6-5"), {
        "title": "Electrical Engineering with Computing",
        "shortTitle": "Course 6-5",
        "department": "Electrical Engineering and Computer Science",
        "summary": "A combined computer science, electrical engineering, hardware and security roadmap: circuits, signals, semiconductors, computer architecture, systems and security.",
        "mission": "Develop the theoretical and practical expertise required to design high-performance computers, processors, integrated circuits, secure hardware, advanced software systems and world-class cybersecurity solutions.",
        "sourceNote": "The supplied Course 6 roadmap is one combined document for 6-3 and 6-5. Both tracks keep Stages 0–1 foundations and security; 6-5 keeps the electrical engineering, circuits, signals, semiconductors and hardware sequence. Some pairs (18.06 / 18.C06) are alternatives and are shown once.",
    })
    lookup6 = {canonical_key(c["code"]): {"id": c["id"]} for c in flatten_courses(six_preview) if c["kind"] == "course"}
    tiers6_raw = parse_tiers(6, lookup6)
    # Parse tiers for each track against that track's own courses.
    six_63 = normalize_track("6-3", split_six_stages(six_all, "6-3"), {
        "title": "Computer Science and Engineering",
        "shortTitle": "Course 6-3",
        "department": "Electrical Engineering and Computer Science",
        "summary": "A combined computer science, systems, security and hardware-aware roadmap: programming, algorithms, architecture, operating systems, security and high-performance software.",
        "mission": "Develop the theoretical and practical expertise required to design high-performance computers, advanced software systems, low-latency trading infrastructure and world-class cybersecurity solutions.",
        "sourceNote": "The supplied Course 6 roadmap is one combined document for 6-3 and 6-5. Both tracks keep Stages 0–1 foundations and security; 6-3 keeps the computer science, systems, theory, security and quantitative software sequence, plus shared electrical engineering fundamentals. Some pairs (18.06 / 18.C06) are alternatives and are shown once.",
    })
    lookup63 = {canonical_key(c["code"]): {"id": c["id"]} for c in flatten_courses(six_63) if c["kind"] == "course"}
    tiers63 = parse_tiers(6, lookup63)
    # Apply tiers to the already-normalized 6-3 courses.
    for tier in tiers63.values():
        for item in tier["items"]:
            course = next((c for c in flatten_courses(six_63) if c["id"] == item["course"]), None) if item["course"] else None
            item["external"] = course is None
            if course and (course["tier"] is None or tier["id"] < course["tier"]):
                course["tier"] = tier["id"]
    six_63["tiers"] = tiers63

    six_65 = normalize_track("6-5", split_six_stages(six_all, "6-5"), {
        "title": "Electrical Engineering with Computing",
        "shortTitle": "Course 6-5",
        "department": "Electrical Engineering and Computer Science",
        "summary": "A combined electrical engineering and computing roadmap: circuits, signals, semiconductors, computer architecture, systems and security.",
        "mission": "Develop the theoretical and practical expertise required to design high-performance computers, processors, integrated circuits, secure hardware, advanced software systems and world-class cybersecurity solutions.",
        "sourceNote": "The supplied Course 6 roadmap is one combined document for 6-3 and 6-5. Both tracks keep Stages 0–1 foundations and security; 6-5 keeps the electrical engineering, circuits, signals, semiconductors and hardware sequence, plus shared computing fundamentals. Some pairs (18.06 / 18.C06) are alternatives and are shown once.",
    })
    lookup65 = {canonical_key(c["code"]): {"id": c["id"]} for c in flatten_courses(six_65) if c["kind"] == "course"}
    tiers65 = parse_tiers(6, lookup65)
    for tier in tiers65.values():
        for item in tier["items"]:
            course = next((c for c in flatten_courses(six_65) if c["id"] == item["course"]), None) if item["course"] else None
            item["external"] = course is None
            if course and (course["tier"] is None or tier["id"] < course["tier"]):
                course["tier"] = tier["id"]
    six_65["tiers"] = tiers65

    for track in (six_63, six_65, seventeen_final, eighteen_final):
        name = track["track"]
        path = OUT / f"{name}.yaml"
        path.write_text(yaml.safe_dump(track, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8")
        cs = flatten_courses(track)
        areas = sum(1 for c in cs if c["kind"] == "area")
        tier_count = sum(len(t["items"]) for t in track["tiers"].values())
        print(f"{name}: {len(cs)} unique subjects ({areas} knowledge areas), {len(track['stages'])} stages, {tier_count} tier entries")
        for s in track["stages"]:
            if not s["courses"]:
                print(f"   note: stage {s['id']} has no primary subjects")


if __name__ == "__main__":
    main()
