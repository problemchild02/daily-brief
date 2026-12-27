"""
walk_brief.py — the audio "walk brief": the day's top regulator / legal / AI / tech stories
distilled into short spoken sentences, written to src/data/walk-brief.json.

Zero tokens, stdlib only. Built from what stories.json already holds (headline + the native
extractive summary), so it never invents a figure. Text-to-speech reads `script`, or the
reader can step through `items`.
"""

import json, re
from datetime import datetime, timezone

MAX_ITEMS     = 8
MAX_PER_SOURCE = 3
SPOKEN_WORDS_PER_MIN = 150
OUT_FILE = "src/data/walk-brief.json"

_REGULATOR = re.compile(
    r"\b(rbi|reserve bank|sebi|mca|meity|dpdp|dpbi|cert-in|cbic|cbdt|gst|income tax|ccpa|cci|"
    r"competition commission|ibbi|nclt|nclat|epfo|labou?r codes?|trai|irdai|ifsca|supreme court|"
    r"high court|tribunal|ai (governance|regulation)|synthetic media|deepfakes?|it rules)\b", re.I)
_AI_TECH = re.compile(r"\b(ai|artificial intelligence|data protection|cyber ?security|privacy|deepfakes?)\b", re.I)

_SPEECH = [
    (re.compile(r"(?:₹|\bRs\.?)\s?([\d,]+(?:\.\d+)?)(\s(?:crore|lakh|million|billion|thousand))?", re.I),
     lambda m: f"{m.group(1)}{m.group(2) or ''} rupees"),
    (re.compile(r"(\d)\s?%"), r"\1 percent"),
    (re.compile(r"\s*&\s*"), " and "),
    (re.compile(r"\s*[—–]\s*"), ", "),
    (re.compile(r"https?://\S+"), ""),
    (re.compile(r"[\"“”*_#|]"), ""),
    (re.compile(r"\s*…|\.{3}"), "."),
    (re.compile(r"\.{2,}"), "."),
    (re.compile(r"\s+"), " "),
]


def spoken(text):
    """Make a line comfortable for a text-to-speech voice."""
    for rx, rep in _SPEECH:
        text = rx.sub(rep, text)
    return text.strip(" ,;:-")


def _first_sentence(text, limit=220):
    text = re.sub(r"\s+", " ", text or "").strip()
    if not text:
        return ""
    sent = text
    for m in re.finditer(r"[.!?](?=\s+[A-Z0-9\"“]|$)", text):
        head = text[:m.end()]
        last = re.search(r"(\w+)\.$", head)
        if last and len(last.group(1)) == 1 and last.group(1).isupper() or re.search(r"\b(?:No|Mr|Mrs|Dr|Smt|Sh|vs|Ltd|Pvt|Co|Inc)\.$", head):
            continue
        sent = head
        break
    # A sentence that was cut off (feed excerpt ending in "…") or is too long to speak is better
    # left out than read half-finished.
    if sent is text and re.search(r"(…|\.\.\.)\s*$", text):
        return ""
    return sent if len(sent) <= limit else ""


def _norm(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def score(story, now):
    text = f"{story.get('headline', '')} {story.get('summary', '')}"
    tags = [t.lower() for t in story.get("tags", [])]
    s = 0.0
    if story.get("section") == "legal":
        s += 1.0
    elif story.get("section") == "tech":
        s += 0.6
    if "official" in tags:
        s += 3.0
    elif "regulatory" in tags:
        s += 1.5
    if _REGULATOR.search(text):
        s += 1.5
    if _AI_TECH.search(text):
        s += 0.7
    if story.get("priority") == "high":
        s += 0.4
    try:
        age_h = (now - datetime.fromisoformat(story["publishedAt"])).total_seconds() / 3600
        s += max(0.0, 1.5 - age_h / 48)
    except (KeyError, ValueError, TypeError):
        pass
    return s


def spoken_item(story):
    """One story as a couple of plain spoken sentences: who, what, then one line of detail."""
    headline = spoken(story.get("headline", "")).rstrip(".")
    detail = spoken(_first_sentence(story.get("summary") or story.get("hook") or ""))
    if detail and (_norm(detail) in _norm(headline) or _norm(headline) in _norm(detail)):
        detail = ""
    source = story.get("source", "")
    lead = f"{spoken(source)}: " if source and source != "Google News" else ""
    return f"{lead}{headline}." + (f" {detail}" if detail else "")


def build(stories, now=None, max_items=MAX_ITEMS):
    """Pick the top regulator / legal / AI / tech stories and phrase them for listening."""
    now = now or datetime.now(timezone.utc)
    def relevant(s):
        if s.get("section") == "legal":
            return True
        text = f"{s.get('headline', '')} {s.get('summary', '')}"
        return "regulatory" in [t.lower() for t in s.get("tags", [])] or bool(_REGULATOR.search(text) or _AI_TECH.search(text))

    pool = [s for s in stories if s.get("section") in ("legal", "tech", "business") and s.get("headline") and relevant(s)]
    pool.sort(key=lambda s: score(s, now), reverse=True)

    picked, seen, per_source = [], set(), {}
    for s in pool:
        key = _norm(s["headline"])[:60]
        src = s.get("source", "")
        if key in seen or per_source.get(src, 0) >= MAX_PER_SOURCE:
            continue
        seen.add(key)
        per_source[src] = per_source.get(src, 0) + 1
        picked.append({"id": s["id"], "source": src, "section": s["section"],
                       "spoken": spoken_item(s), "url": s.get("sourceUrl", "")})
        if len(picked) >= max_items:
            break

    n = len(picked)
    intro = f"Your walk brief. {n} {'story' if n == 1 else 'stories'} from the regulators, courts and technology desk." if n else "No new regulatory stories this morning."
    parts = [intro] + [f"{i}. {it['spoken']}" for i, it in enumerate(picked, 1)] + ([ "That is the brief."] if n else [])
    script = " ".join(parts)
    return {
        "generatedAt": now.isoformat(),
        "count": n,
        "estimatedMinutes": round(len(script.split()) / SPOKEN_WORDS_PER_MIN, 1),
        "items": picked,
        "script": script,
    }


def write(stories, path=OUT_FILE, now=None):
    data = build(stories, now)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return data
