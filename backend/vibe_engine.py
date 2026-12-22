import json
import re
from typing import Any, Dict, List, Optional, Set, Tuple

import requests
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"

MOOD_EXPANSIONS: Dict[str, str] = {
    "2am": "late-night spiral 2am thoughts sleepless city solitude brooding",
    "rain": "rainy melancholy rainy neo-noir rainy cozy night walk",
    "rainy": "rainy melancholy rainy neo-noir rainy cozy night walk",
    "lonely": "solitude soft loneliness alienation quiet ache isolation",
    "loneliness": "solitude soft loneliness alienation quiet ache isolation",
    "cozy": "late-night cozy rainy cozy comfort watch whimsical tender warm nostalgia",
    "comfort": "comfort watch late-night cozy whimsical warm nostalgia uplifting",
    "sad": "heartbreaking quiet ache bittersweet somber slow-burn heartbreak emotional gut punch",
    "heartbreak": "slow-burn heartbreak yearning bittersweet emotional gut punch winter light",
    "breakup": "slow-burn heartbreak yearning bittersweet nostalgic emotional gut punch",
    "dark": "bleak moral decay dread psychological grim paranoid",
    "bleak": "bleak dread solitude quiet despair unflinching moral decay",
    "existential": "existential dread philosophical absurdism alienation solitude meaning",
    "philosophy": "existential dread philosophical absurdism moral weight",
    "spiral": "late-night spiral unreliable narrator obsessive psychological self-destruction",
    "mindfuck": "mind-bending puzzle twist surreal unreliable narrator fever dream",
    "twist": "mind-bending puzzle twist clever rivalry obsessive",
    "puzzle": "mind-bending puzzle twist clever mystery unresolved",
    "neon": "rainy neon melancholy synthwave night sleepless city night drive neon",
    "night": "night walk sleepless city late-night spiral night drive nocturnal dread",
    "nostalgic": "nostalgic warm nostalgia vinyl mood coming of age bittersweet",
    "nostalgia": "nostalgic warm nostalgia vinyl mood coming of age bittersweet",
    "academia": "dark academia autumn snowy mystery obsessive double life",
    "autumn": "autumn dark academia campus melancholy quiet ache",
    "dreamy": "dreamlike surreal liminal wonder winter light",
    "dream": "dreamlike surreal fever dream liminal",
    "absurd": "absurdist dark humor surreal bureaucratic nightmare",
    "weird": "surreal absurdist fever dream liminal quirky",
    "revenge": "dark revenge relentless grim psychological gut punch",
    "space": "cosmic scale hopeful sci-fi wonder epic interstellar",
    "hopeful": "hopeful sci-fi uplifting wonder quiet resilience found friendship",
    "guilt": "guilt moral decay psychological moral weight fever dream",
    "burnout": "burnout alienation quiet despair obsessive high-tension",
    "obsessed": "obsessive rivalry relentless high-tension late-night spiral",
    "obsession": "obsessive rivalry relentless high-tension",
    "detective": "grim detective rainy neo-noir cat and mouse mystery unresolved",
}


def _extract_tokens(text: str) -> Set[str]:
    return set(re.findall(r"[a-z0-9]+", (text or "").lower()))


def expand_mood_query(query: str, extra_keywords: Optional[List[str]] = None) -> str:
    cleaned = (query or "").strip()
    tokens = _extract_tokens(cleaned)
    extras: List[str] = list(extra_keywords or [])
    for tok in tokens:
        if tok in MOOD_EXPANSIONS:
            extras.append(MOOD_EXPANSIONS[tok])
    parts = [cleaned] + extras
    return " ".join(p for p in parts if p).strip()


def build_item_document(item: Any, review_texts: Optional[List[str]] = None) -> str:
    vibe_str = " ".join(item.vibe_tags)
    genre_str = " ".join(item.genres)
    reviews_str = " ".join((review_texts or [])[:8])[:1200]
    parts = [
        vibe_str,
        vibe_str,
        vibe_str,
        vibe_str,
        genre_str,
        genre_str,
        item.title or "",
        item.creator or "",
        item.synopsis or "",
        reviews_str,
    ]
    return " ".join(parts).strip()


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def enhance_query_with_groq(query: str, api_key: str, model: str) -> Tuple[List[str], Optional[str], bool]:
    if not api_key or not query.strip():
        return [], None, False
    system_prompt = (
        "Convert a user's mood/vibe prompt for books and movies into concise search tags. "
        "Reply with STRICT JSON only: {\"keywords\": [6 to 10 short lowercase vibe phrases], "
        "\"vibe_summary\": \"one evocative 8-to-14 word summary of the mood\"}."
    )
    try:
        resp = requests.post(
            GROQ_CHAT_URL,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "temperature": 0.4,
                "max_tokens": 180,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": query[:400]},
                ],
            },
            timeout=8,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(_strip_json_fences(content))
        keywords = [str(k).strip().lower() for k in (parsed.get("keywords") or []) if str(k).strip()][:12]
        summary = str(parsed.get("vibe_summary") or "").strip()[:180] or None
        return keywords, summary, bool(keywords or summary)
    except (requests.RequestException, KeyError, ValueError, TypeError):
        return [], None, False


def write_vibe_notes_with_groq(
    query: str,
    picks: List[Dict[str, Any]],
    api_key: str,
    model: str,
) -> Dict[int, str]:
    if not api_key or not picks:
        return {}
    brief_items = [
        {
            "id": p["id"],
            "type": p["media_type"],
            "title": p["title"],
            "vibe_tags": p["vibe_tags"][:4],
        }
        for p in picks[:6]
    ]
    system_prompt = (
        "Write one crisp sentence (max 18 words) explaining why each book or movie fits the user's vibe. "
        "Reply STRICT JSON only mapping string item id to explanation string."
    )
    try:
        resp = requests.post(
            GROQ_CHAT_URL,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "temperature": 0.5,
                "max_tokens": 360,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": json.dumps({"vibe": query[:300], "items": brief_items})},
                ],
            },
            timeout=8,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(_strip_json_fences(content))
        out: Dict[int, str] = {}
        for k, v in parsed.items():
            if str(k).isdigit() and isinstance(v, str) and v.strip():
                out[int(k)] = v.strip()[:220]
        return out
    except (requests.RequestException, KeyError, ValueError, TypeError):
        return {}


def _find_matched_tags(item: Any, expanded_query: str) -> List[str]:
    q_low = expanded_query.lower()
    q_tokens = _extract_tokens(expanded_query)
    hits: List[str] = []
    seen = set()
    for tag in list(item.vibe_tags) + list(item.genres):
        t_low = tag.lower()
        t_tokens = _extract_tokens(tag)
        if t_low in q_low or (t_tokens and t_tokens.issubset(q_tokens)) or len(t_tokens & q_tokens) >= 1:
            if t_low not in seen:
                seen.add(t_low)
                hits.append(tag)
    return hits[:4]


def _default_reason(item: Any, matched_tags: List[str]) -> str:
    label = "Book" if item.media_type == "book" else "Film"
    if matched_tags:
        return f"{label} hits {', '.join(matched_tags[:3])}."
    if item.vibe_tags:
        return f"{label} leans into {', '.join(item.vibe_tags[:2])}."
    return f"{label} echoes the tone of your prompt."


def recommend_by_vibe(
    items: List[Any],
    query: str,
    media_type: str = "all",
    limit: int = 8,
    exclude_ids: Optional[Set[int]] = None,
    reviews_by_media: Optional[Dict[int, List[str]]] = None,
    extra_keywords: Optional[List[str]] = None,
    groq_api_key: str = "",
    groq_model: str = "llama-3.3-70b-versatile",
    use_ai: bool = True,
) -> Dict[str, Any]:
    excluded = set(exclude_ids or set())
    filtered_query = (query or "").strip()
    if not items or not filtered_query:
        return {
            "query": filtered_query,
            "media_type": media_type,
            "ai_powered": False,
            "vibe_summary": None,
            "expanded_keywords": [],
            "results": [],
        }

    ai_keywords: List[str] = []
    vibe_summary: Optional[str] = None
    ai_powered = False
    if use_ai and groq_api_key:
        ai_keywords, vibe_summary, ai_powered = enhance_query_with_groq(filtered_query, groq_api_key, groq_model)

    combined_extras = list(extra_keywords or []) + ai_keywords
    expanded_query = expand_mood_query(filtered_query, combined_extras)

    review_map = reviews_by_media or {}
    docs = [build_item_document(item, review_map.get(item.id)) for item in items]

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True, min_df=1)
    matrix = vectorizer.fit_transform(docs + [expanded_query])
    scores = cosine_similarity(matrix[-1], matrix[:-1]).ravel()

    ranked_indices = scores.argsort()[::-1]
    best_raw = float(scores[ranked_indices[0]]) if len(ranked_indices) else 0.0
    if best_raw <= 1e-6:
        return {
            "query": filtered_query,
            "media_type": media_type,
            "ai_powered": ai_powered,
            "vibe_summary": vibe_summary,
            "expanded_keywords": ai_keywords,
            "results": [],
        }

    strength = min(1.0, best_raw / 0.28)
    clamped_limit = max(1, min(30, int(limit)))
    results: List[Dict[str, Any]] = []

    for idx in ranked_indices:
        raw = float(scores[idx])
        if raw <= 0.005:
            continue
        item = items[idx]
        if item.id in excluded:
            continue
        if media_type in ("book", "movie") and item.media_type != media_type:
            continue

        match_score = int(min(97, max(12, round((raw / best_raw) * (58 + 38 * strength)))))
        matched_tags = _find_matched_tags(item, expanded_query)
        entry = item.to_dict()
        entry.update(
            {
                "raw_score": round(raw, 4),
                "match_score": match_score,
                "matched_tags": matched_tags,
                "why_it_fits": _default_reason(item, matched_tags),
            }
        )
        results.append(entry)
        if len(results) >= clamped_limit:
            break

    if ai_powered and groq_api_key and results:
        notes = write_vibe_notes_with_groq(filtered_query, results, groq_api_key, groq_model)
        for row in results:
            if row["id"] in notes:
                row["why_it_fits"] = notes[row["id"]]

    return {
        "query": filtered_query,
        "media_type": media_type,
        "ai_powered": ai_powered,
        "vibe_summary": vibe_summary,
        "expanded_keywords": ai_keywords,
        "results": results,
    }


def recommend_similar_items(
    target: Any,
    items: List[Any],
    other_medium_only: bool = True,
    limit: int = 4,
    reviews_by_media: Optional[Dict[int, List[str]]] = None,
) -> List[Dict[str, Any]]:
    query_parts = list(target.vibe_tags) * 3 + list(target.genres) + [target.synopsis or ""]
    query = " ".join(p for p in query_parts if p).strip()
    target_medium = "movie" if target.media_type == "book" else "book"
    if not other_medium_only:
        target_medium = target.media_type

    payload = recommend_by_vibe(
        items=items,
        query=query,
        media_type=target_medium,
        limit=limit,
        exclude_ids={target.id},
        reviews_by_media=reviews_by_media,
        use_ai=False,
    )
    return payload["results"]


if __name__ == "__main__":
    from flask import Flask
    from sqlalchemy import select

    from config import Config
    from models import MediaItem, db

    cli_app = Flask(__name__)
    cli_app.config.from_object(Config)
    db.init_app(cli_app)

    test_queries = [
        "2am rainy window, bleak psychological spiral, unreliable narrator",
        "neon Tokyo loneliness, yearning, quiet night walk",
        "cozy whimsical comfort watch for a rainy afternoon",
    ]
    with cli_app.app_context():
        all_items = list(db.session.scalars(select(MediaItem)).all())
        print(f"Loaded {len(all_items)} items for vibe test.\n")
        for q in test_queries:
            res = recommend_by_vibe(all_items, q, limit=5, use_ai=False)
            print(f"PROMPT: {q}")
            for row in res["results"]:
                print(
                    f"  [{row['match_score']:2d}%] ({row['media_type']:5s}) "
                    f"{row['title']} — {row['creator']} | tags: {', '.join(row['matched_tags'][:3])}"
                )
            print()
