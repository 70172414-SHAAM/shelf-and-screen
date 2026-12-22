import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import requests

USER_AGENT = "ShelfAndScreen/1.0 (full-stack web project)"
OPEN_LIBRARY_SEARCH = "https://openlibrary.org/search.json"
TMDB_BASE = "https://api.themoviedb.org/3"
ALLOWED_POSTER_HOSTS = {"covers.openlibrary.org", "image.tmdb.org"}

TMDB_GENRES: Dict[int, str] = {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Sci-Fi",
    10770: "TV Movie",
    53: "Thriller",
    10752: "War",
    37: "Western",
}

SUBJECT_TO_VIBE: Dict[str, List[str]] = {
    "existential": ["existential dread", "philosophical"],
    "philosophy": ["philosophical", "late-night spiral"],
    "psychological": ["psychological", "unreliable narrator"],
    "dystop": ["dystopian", "paranoia"],
    "noir": ["rainy neo-noir", "bleak"],
    "crime": ["grim detective", "gritty"],
    "mystery": ["mind-bending puzzle", "slow burn"],
    "thriller": ["high-tension", "obsessive"],
    "horror": ["dread", "quiet horror"],
    "gothic": ["gothic", "dark academia"],
    "romance": ["yearning", "slow-burn heartbreak"],
    "love": ["bittersweet", "yearning"],
    "science fiction": ["cosmic scale", "speculative"],
    "sci-fi": ["cosmic scale", "speculative"],
    "fantasy": ["dreamlike", "wonder"],
    "coming of age": ["coming of age", "nostalgic"],
    "absurd": ["absurdist", "dark humor"],
    "comedy": ["sharp wit", "quirky"],
    "dark comedy": ["dark humor", "bleak comedy"],
    "war": ["somber", "unflinching"],
    "historical": ["moral weight", "lush"],
    "music": ["electric", "vinyl mood"],
    "lonel": ["solitude", "soft loneliness"],
    "memoir": ["confessional", "life reflection"],
}


def sanitize_poster_url(url: Optional[str]) -> Optional[str]:
    if not url or not isinstance(url, str):
        return None
    cleaned = url.strip()
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return None
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_POSTER_HOSTS:
        return None
    return cleaned


def _safe_year(raw: Any) -> Optional[int]:
    if raw is None:
        return None
    text = str(raw).strip()
    match = re.search(r"\b(1[4-9]\d{2}|20\d{2})\b", text)
    return int(match.group(1)) if match else None


def derive_vibe_tags(genres: List[str], synopsis: str = "", extra_subjects: Optional[List[str]] = None) -> List[str]:
    haystack = " ".join(genres + (extra_subjects or []) + [synopsis]).lower()
    tags: List[str] = []
    seen = set()
    for needle, mapped in SUBJECT_TO_VIBE.items():
        if needle in haystack:
            for tag in mapped:
                if tag not in seen:
                    seen.add(tag)
                    tags.append(tag)
    if not tags:
        for genre in genres[:3]:
            cleaned = genre.strip().lower()
            if cleaned and cleaned not in seen:
                seen.add(cleaned)
                tags.append(cleaned)
    return tags[:7]


def _tmdb_request(path: str, api_key: str, params: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
    if not api_key:
        return None
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    query_params: Dict[str, Any] = dict(params or {})
    if api_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {api_key}"
    else:
        query_params["api_key"] = api_key
    try:
        resp = requests.get(f"{TMDB_BASE}{path}", headers=headers, params=query_params, timeout=6)
        resp.raise_for_status()
        return resp.json()
    except (requests.RequestException, ValueError):
        return None


def _clean_genres(subjects: List[str], limit: int = 4) -> List[str]:
    cleaned: List[str] = []
    seen = set()
    skip_words = ("accessible book", "protected daisy", "in library", "new york times", "bestseller", "lending library")
    for raw in subjects:
        text = str(raw).strip()
        if not text or len(text) > 30:
            continue
        low = text.lower()
        if any(s in low for s in skip_words):
            continue
        if re.search(r"\d{4}", text):
            continue
        key = re.sub(r"\s+", " ", low)
        if key in seen:
            continue
        seen.add(key)
        cleaned.append(text.title() if text.islower() else text)
        if len(cleaned) >= limit:
            break
    return cleaned


def search_open_library(query: str, limit: int = 8) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params = {
        "q": query,
        "limit": limit,
        "fields": "key,title,author_name,first_publish_year,cover_i,subject,first_sentence",
    }
    try:
        resp = requests.get(
            OPEN_LIBRARY_SEARCH,
            headers={"User-Agent": USER_AGENT},
            params=params,
            timeout=6,
        )
        resp.raise_for_status()
        payload = resp.json()
    except (requests.RequestException, ValueError) as exc:
        return [], f"Open Library search unavailable: {exc.__class__.__name__}"

    results: List[Dict[str, Any]] = []
    for doc in payload.get("docs", [])[:limit]:
        key = str(doc.get("key") or "").strip()
        title = str(doc.get("title") or "").strip()
        if not key or not title:
            continue
        work_id = key.split("/")[-1]
        authors = doc.get("author_name") or []
        creator = ", ".join(str(a) for a in authors[:2]).strip() or "Unknown Author"
        cover_id = doc.get("cover_i")
        poster_url = f"https://covers.openlibrary.org/b/id/{cover_id}-L.jpg" if cover_id else None

        raw_sentence = doc.get("first_sentence")
        if isinstance(raw_sentence, list) and raw_sentence:
            synopsis = str(raw_sentence[0]).strip()
        elif isinstance(raw_sentence, str):
            synopsis = raw_sentence.strip()
        else:
            synopsis = ""

        raw_subjects = [str(s) for s in (doc.get("subject") or [])[:16]]
        genres = _clean_genres(raw_subjects, limit=4)
        vibe_tags = derive_vibe_tags(genres, synopsis, raw_subjects)

        results.append(
            {
                "media_type": "book",
                "external_source": "openlibrary",
                "external_id": work_id,
                "title": title[:255],
                "creator": creator[:255],
                "release_year": _safe_year(doc.get("first_publish_year")),
                "poster_url": sanitize_poster_url(poster_url),
                "synopsis": synopsis[:1200],
                "genres": genres,
                "vibe_tags": vibe_tags,
            }
        )
    return results, None


def search_tmdb(query: str, api_key: str, limit: int = 8) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    if not api_key:
        return [], None
    payload = _tmdb_request(
        "/search/movie",
        api_key,
        params={"query": query, "include_adult": "false", "language": "en-US", "page": 1},
    )
    if payload is None:
        return [], "TMDB search unavailable right now."

    results: List[Dict[str, Any]] = []
    for item in (payload.get("results") or [])[:limit]:
        movie_id = item.get("id")
        title = str(item.get("title") or "").strip()
        if not movie_id or not title:
            continue
        poster_path = item.get("poster_path")
        poster_url = f"https://image.tmdb.org/t/p/w500{poster_path}" if poster_path else None
        genres = [TMDB_GENRES[gid] for gid in (item.get("genre_ids") or []) if gid in TMDB_GENRES][:4]
        synopsis = str(item.get("overview") or "").strip()
        vibe_tags = derive_vibe_tags(genres, synopsis)

        results.append(
            {
                "media_type": "movie",
                "external_source": "tmdb",
                "external_id": str(movie_id),
                "title": title[:255],
                "creator": "Director pending",
                "release_year": _safe_year(item.get("release_date")),
                "poster_url": sanitize_poster_url(poster_url),
                "synopsis": synopsis[:1200],
                "genres": genres,
                "vibe_tags": vibe_tags,
            }
        )
    return results, None


def fetch_tmdb_director(movie_id: str, api_key: str) -> Optional[str]:
    if not api_key or not str(movie_id).isdigit():
        return None
    payload = _tmdb_request(f"/movie/{movie_id}/credits", api_key)
    if not payload:
        return None
    directors = [
        str(member.get("name")).strip()
        for member in (payload.get("crew") or [])
        if member.get("job") == "Director" and member.get("name")
    ]
    return ", ".join(directors[:2]) if directors else None


def fetch_openlibrary_description(work_id: str) -> Optional[str]:
    if not re.match(r"^OL\d+W$", work_id or ""):
        return None
    try:
        resp = requests.get(
            f"https://openlibrary.org/works/{work_id}.json",
            headers={"User-Agent": USER_AGENT},
            timeout=5,
        )
        resp.raise_for_status()
        data = resp.json()
    except (requests.RequestException, ValueError):
        return None
    desc = data.get("description")
    if isinstance(desc, dict):
        text = str(desc.get("value") or "").strip()
    elif isinstance(desc, str):
        text = desc.strip()
    else:
        return None
    return text[:1200] if text else None


def hydrate_book_cover(title: str, creator: Optional[str] = None) -> Optional[str]:
    params: Dict[str, Any] = {"title": title, "limit": 5, "fields": "title,author_name,cover_i"}
    if creator:
        params["author"] = creator.split(",")[0].strip()
    try:
        resp = requests.get(OPEN_LIBRARY_SEARCH, headers={"User-Agent": USER_AGENT}, params=params, timeout=6)
        resp.raise_for_status()
        docs = resp.json().get("docs", [])
    except (requests.RequestException, ValueError):
        return None

    low_title = title.strip().lower()
    for doc in docs:
        cover_id = doc.get("cover_i")
        doc_title = str(doc.get("title") or "").strip().lower()
        if cover_id and (doc_title == low_title or low_title in doc_title):
            return sanitize_poster_url(f"https://covers.openlibrary.org/b/id/{cover_id}-L.jpg")
    for doc in docs:
        if doc.get("cover_i"):
            return sanitize_poster_url(f"https://covers.openlibrary.org/b/id/{doc['cover_i']}-L.jpg")
    return None


def hydrate_movie_poster(title: str, release_year: Optional[int], api_key: str) -> Optional[str]:
    if not api_key:
        return None
    params: Dict[str, Any] = {"query": title, "include_adult": "false", "language": "en-US"}
    if release_year:
        params["year"] = release_year
    payload = _tmdb_request("/search/movie", api_key, params=params)
    if not payload:
        return None
    results = payload.get("results") or []
    low_title = title.strip().lower()
    for item in results:
        if item.get("poster_path") and str(item.get("title") or "").strip().lower() == low_title:
            return sanitize_poster_url(f"https://image.tmdb.org/t/p/w500{item['poster_path']}")
    for item in results:
        if item.get("poster_path"):
            return sanitize_poster_url(f"https://image.tmdb.org/t/p/w500{item['poster_path']}")
    return None
