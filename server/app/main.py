"""
Radio Agent FastAPI server.

Endpoints:
  POST /api/generate-show   → generates a radio show script
  POST /api/find-youtube    → finds YouTube video ID for a song
  GET  /api/health          → health check

Cost optimizations applied:
  - Static instructions moved to a cached system prompt (ephemeral cache).
  - max_tokens reduced to 2000 (scripts rarely need more than ~900 tokens).
  - /api/find-youtube uses claude-haiku-4-5 — ~10× cheaper than Sonnet.
  - news_sources silently capped at 2 to limit web_search calls per request.
"""
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import anthropic
import json
import re

from .config import get_settings

settings = get_settings()

app = FastAPI(title="Radio Agent API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = anthropic.Anthropic(api_key=settings.anthropic_api_key)


# ---------- Schemas ----------
class GenerateShowRequest(BaseModel):
    news_sources: list[str] = Field(default_factory=list)
    songs: list[str] = Field(default_factory=list)
    style: Literal["energetic", "calm", "humorous", "serious"] = "energetic"
    language: Literal["hebrew", "english", "arabic"] = "hebrew"
    segment_count: int = Field(default=5, ge=2, le=12)
    current_datetime: str = ""
    interview_person: str = ""


class QA(BaseModel):
    q: str
    a: str


class Segment(BaseModel):
    type: Literal["talk", "music", "interview"]
    text: str | None = None
    song: str | None = None
    intro: str | None = None
    person: str | None = None
    qa: list[QA] | None = None


class GenerateShowResponse(BaseModel):
    segments: list[Segment]


class FindYouTubeRequest(BaseModel):
    query: str


class FindYouTubeResponse(BaseModel):
    video_id: str | None


# ---------- Prompts ----------
STYLE_MAP = {
    "energetic": "אנרגטי ומרתק",
    "calm": "רגוע ועמוק",
    "humorous": "הומוריסטי",
    "serious": "רציני ועיתונאי",
}
LANG_MAP = {
    "hebrew": "עברית",
    "english": "אנגלית",
    "arabic": "ערבית",
}

# Stable instructions — placed in the system prompt so they are prompt-cached
# across repeated requests and not re-tokenised every call.
_SHOW_SYSTEM = """אתה מנחה תוכנית רדיו מקצועי. כשתקבל בקשה, צור תסריט לתוכנית רדיו לפי ההנחיות הבאות.

כללי בניית התוכנית:
- לסירוגין בין פלחי דיבור ("talk") לפלחי מוזיקה ("music") — תמיד מתחיל בדיבור
- פלח הדיבור הראשון חייב לברך את המאזינים ולציין את היום ואת השעה המקומית
- פלחי דיבור: 2-4 משפטים מעניינים; סקור חדשות אמיתיות שאחזרת בעזרת web_search; הגב אישית
- פלחי מוזיקה: השתמש תמיד בשיר מהרשימה שסופקה; כתוב intro קצר של 1-2 משפטים
- ראיון (כשנדרש): השאלות מותאמות לתחום המומחיות של האדם; הדמות עונה בסגנונה האישי
- כמות הפלחים חייבת להיות בדיוק כמו שביקשו

פורמט פלט — החזר JSON טהור בלבד (ללא markdown, ללא backticks):
{
  "segments": [
    {"type": "talk", "text": "..."},
    {"type": "music", "song": "שם שיר - אמן", "intro": "..."},
    {"type": "interview", "person": "NAME", "qa": [{"q": "...", "a": "..."}, {"q": "...", "a": "..."}, {"q": "...", "a": "..."}]}
  ]
}"""


def build_show_user_message(req: GenerateShowRequest) -> str:
    style = STYLE_MAP[req.style]
    lang = LANG_MAP[req.language]
    datetime_line = f"תאריך ושעה: {req.current_datetime}\n" if req.current_datetime else ""

    interview_line = ""
    if req.interview_person:
        p = req.interview_person
        interview_line = (
            f"\nראיון: אם אתה מכיר את {p} ויש לך מידע אמיתי עליו/ה, "
            f"כלול פלח ראיון אחד באמצע. אם לא — דלג לחלוטין."
        )

    # Cap at 2 sources to limit the number of web_search calls per request.
    sources = req.news_sources[:2]

    return (
        f"סגנון: {style} | שפה: {lang} | {req.segment_count} פלחים\n"
        f"{datetime_line}"
        f"אתרי חדשות (השתמש ב-web_search לאחזר כותרות עדכניות): "
        f"{', '.join(sources) or 'אין'}\n"
        f"שירים זמינים: {', '.join(req.songs) or 'אין'}"
        f"{interview_line}"
    )


def extract_text(response) -> str:
    parts = []
    for block in response.content:
        if getattr(block, "type", None) == "text":
            parts.append(block.text)
    return "".join(parts)


def parse_json_loose(text: str) -> dict:
    cleaned = re.sub(r"```json|```", "", text).strip()
    match = re.search(r"\{[\s\S]*\}", cleaned)
    if not match:
        raise ValueError(f"No JSON object found in model output: {text[:200]}")
    return json.loads(match.group(0))


# ---------- Endpoints ----------
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/generate-show", response_model=GenerateShowResponse)
def generate_show(req: GenerateShowRequest):
    if not req.news_sources and not req.songs:
        raise HTTPException(400, "Provide at least one news source or song")

    try:
        response = client.messages.create(
            model=settings.claude_model,
            max_tokens=2000,
            system=[{
                "type": "text",
                "text": _SHOW_SYSTEM,
                "cache_control": {"type": "ephemeral"},
            }],
            tools=[{"type": "web_search_20250305", "name": "web_search"}],
            messages=[{"role": "user", "content": build_show_user_message(req)}],
        )
        text = extract_text(response)
        data = parse_json_loose(text)
        return GenerateShowResponse(**data)
    except json.JSONDecodeError as e:
        raise HTTPException(502, f"Model returned invalid JSON: {e}")
    except anthropic.APIError as e:
        raise HTTPException(502, f"Anthropic API error: {e}")


@app.post("/api/find-youtube", response_model=FindYouTubeResponse)
def find_youtube(req: FindYouTubeRequest):
    prompt = (
        f'Search YouTube for: "{req.query}". Find the most popular/official music video. '
        "Return ONLY the 11-character YouTube video ID (the part after v= in the URL), "
        "nothing else. No explanation. Example format: dQw4w9WgXcQ"
    )
    try:
        response = client.messages.create(
            model="claude-haiku-4-5",
            max_tokens=200,
            tools=[{"type": "web_search_20250305", "name": "web_search"}],
            messages=[{"role": "user", "content": prompt}],
        )
        text = extract_text(response)
        match = re.search(r"[a-zA-Z0-9_-]{11}", text)
        return FindYouTubeResponse(video_id=match.group(0) if match else None)
    except anthropic.APIError as e:
        raise HTTPException(502, f"Anthropic API error: {e}")
