import json
import os
import re
import time
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import click
from flask import Flask, g, jsonify, request, send_from_directory, session
from flask_cors import CORS
from sqlalchemy import case, func, or_, select
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config
from external_apis import (
    derive_vibe_tags,
    fetch_openlibrary_description,
    fetch_tmdb_director,
    hydrate_book_cover,
    hydrate_movie_poster,
    sanitize_poster_url,
    search_open_library,
    search_tmdb,
)
from models import CustomList, ListItem, MediaItem, ShelfEntry, User, db
from vibe_engine import recommend_by_vibe, recommend_similar_items

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
VALID_STATUSES = {"want", "in_progress", "finished"}
VALID_MEDIA_TYPES = {"book", "movie"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,32}$")


def _parse_rating(raw: Any) -> Tuple[Optional[float], Optional[str]]:
    if raw is None or raw == "":
        return None, None
    try:
        val = float(raw)
    except (ValueError, TypeError):
        return None, "Rating must be a number between 0.5 and 5.0."
    if val < 0.5 or val > 5.0 or abs((val * 2) - round(val * 2)) > 1e-6:
        return None, "Rating must be in 0.5 increments between 0.5 and 5.0."
    return round(val, 1), None


def _get_rating_stats_map(media_ids: Optional[List[int]] = None) -> Dict[int, Dict[str, Any]]:
    stmt = select(
        ShelfEntry.media_id,
        func.avg(ShelfEntry.rating),
        func.count(ShelfEntry.rating),
        func.count(ShelfEntry.id),
        func.sum(case((ShelfEntry.review_text != "", 1), else_=0)),
    ).group_by(ShelfEntry.media_id)
    if media_ids:
        stmt = stmt.where(ShelfEntry.media_id.in_(media_ids))

    stats: Dict[int, Dict[str, Any]] = {}
    for media_id, avg_val, rating_count, entry_count, review_count in db.session.execute(stmt).all():
        stats[media_id] = {
            "avg_rating": round(float(avg_val), 2) if avg_val is not None else None,
            "rating_count": int(rating_count or 0),
            "entry_count": int(entry_count or 0),
            "review_count": int(review_count or 0),
        }
    return stats


def _get_reviews_by_media() -> Dict[int, List[str]]:
    rows = db.session.execute(
        select(ShelfEntry.media_id, ShelfEntry.review_text).where(ShelfEntry.review_text != "")
    ).all()
    grouped: Dict[int, List[str]] = {}
    for media_id, text in rows:
        grouped.setdefault(media_id, []).append(text)
    return grouped


def _serialize_media_enriched(
    item: MediaItem,
    stats_map: Dict[int, Dict[str, Any]],
    user_entries: Dict[int, ShelfEntry],
) -> Dict[str, Any]:
    data = item.to_dict()
    stat = stats_map.get(item.id, {})
    data["avg_rating"] = stat.get("avg_rating")
    data["rating_count"] = stat.get("rating_count", 0)
    data["entry_count"] = stat.get("entry_count", 0)
    data["review_count"] = stat.get("review_count", 0)
    entry = user_entries.get(item.id)
    data["user_entry"] = entry.to_dict() if entry else None
    return data


def _current_user_entries_map(user_id: Optional[int]) -> Dict[int, ShelfEntry]:
    if not user_id:
        return {}
    entries = db.session.scalars(select(ShelfEntry).where(ShelfEntry.user_id == user_id)).all()
    return {e.media_id: e for e in entries}


def create_app(config_override: Optional[Dict[str, Any]] = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if config_override:
        app.config.update(config_override)

    if os.getenv("RENDER", "").lower() == "true":
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    CORS(
        app,
        resources={r"/api/*": {"origins": ["http://localhost:5173", "http://127.0.0.1:5173"]}},
        supports_credentials=True,
    )
    db.init_app(app)

    with app.app_context():
        db.create_all()

    @app.before_request
    def load_current_user() -> None:
        user_id = session.get("user_id")
        g.current_user = db.session.get(User, user_id) if user_id else None

    def require_auth() -> Tuple[Optional[User], Optional[Tuple[Any, int]]]:
        if g.current_user is None:
            return None, (jsonify({"error": "Authentication required."}), 401)
        return g.current_user, None

    # --- Error handlers ---
    @app.errorhandler(404)
    def handle_404(err: Any) -> Any:
        if request.path.startswith("/api/"):
            return jsonify({"error": "Resource not found."}), 404
        return err

    @app.errorhandler(405)
    def handle_405(err: Any) -> Any:
        if request.path.startswith("/api/"):
            return jsonify({"error": "Method not allowed."}), 405
        return err

    @app.errorhandler(500)
    def handle_500(err: Any) -> Any:
        db.session.rollback()
        if request.path.startswith("/api/"):
            return jsonify({"error": "Internal server error."}), 500
        return err

    # --- Health ---
    @app.get("/api/health")
    def health() -> Any:
        total = db.session.scalar(select(func.count(MediaItem.id))) or 0
        return jsonify(
            {
                "status": "ok",
                "db": "ok",
                "items": int(total),
                "tmdb_configured": bool(app.config.get("TMDB_API_KEY")),
                "groq_configured": bool(app.config.get("GROQ_API_KEY")),
            }
        )

    # --- Auth ---
    @app.post("/api/auth/register")
    def register() -> Any:
        body = request.get_json(silent=True) or {}
        username = str(body.get("username") or "").strip()
        email = str(body.get("email") or "").strip().lower()
        password = str(body.get("password") or "")
        bio = str(body.get("bio") or "").strip()[:300]

        if not USERNAME_RE.match(username):
            return jsonify({"error": "Username must be 3-32 characters (letters, numbers, _ . -)."}), 400
        if not EMAIL_RE.match(email):
            return jsonify({"error": "Please enter a valid email address."}), 400
        if len(password) < 6:
            return jsonify({"error": "Password must be at least 6 characters."}), 400

        existing_user = db.session.scalar(
            select(User).where(or_(func.lower(User.username) == username.lower(), func.lower(User.email) == email))
        )
        if existing_user:
            return jsonify({"error": "An account with that username or email already exists."}), 409

        user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password, method="pbkdf2:sha256"),
            bio=bio,
        )
        db.session.add(user)
        db.session.commit()
        session.clear()
        session["user_id"] = user.id
        return jsonify({"user": user.to_public_dict()}), 201

    @app.post("/api/auth/login")
    def login() -> Any:
        body = request.get_json(silent=True) or {}
        identifier = str(body.get("identifier") or body.get("email") or body.get("username") or "").strip().lower()
        password = str(body.get("password") or "")
        if not identifier or not password:
            return jsonify({"error": "Username/email and password are required."}), 400

        user = db.session.scalar(
            select(User).where(or_(func.lower(User.email) == identifier, func.lower(User.username) == identifier))
        )
        if user is None or not check_password_hash(user.password_hash, password):
            return jsonify({"error": "Invalid credentials."}), 401

        session.clear()
        session["user_id"] = user.id
        return jsonify({"user": user.to_public_dict()})

    @app.post("/api/auth/logout")
    def logout() -> Any:
        session.clear()
        return jsonify({"ok": True})

    @app.get("/api/auth/me")
    def me() -> Any:
        return jsonify({"user": g.current_user.to_public_dict() if g.current_user else None})

    # --- Catalog & Discovery ---
    @app.get("/api/tags")
    def list_tags() -> Any:
        items = db.session.scalars(select(MediaItem)).all()
        vibe_counts: Counter = Counter()
        genre_counts: Counter = Counter()
        for item in items:
            for t in item.vibe_tags:
                vibe_counts[t] += 1
            for gr in item.genres:
                genre_counts[gr] += 1
        return jsonify(
            {
                "vibe_tags": [{"tag": k, "count": v} for k, v in vibe_counts.most_common(30)],
                "genres": [{"genre": k, "count": v} for k, v in genre_counts.most_common(25)],
            }
        )

    @app.get("/api/media")
    def list_media() -> Any:
        media_type = request.args.get("type", "all").strip().lower()
        q = request.args.get("q", "").strip().lower()
        tag = request.args.get("tag", "").strip().lower()
        genre = request.args.get("genre", "").strip().lower()
        sort = request.args.get("sort", "title").strip().lower()
        try:
            limit = max(1, min(100, int(request.args.get("limit", 60))))
        except ValueError:
            limit = 60

        stmt = select(MediaItem)
        if media_type in VALID_MEDIA_TYPES:
            stmt = stmt.where(MediaItem.media_type == media_type)

        items = list(db.session.scalars(stmt).all())
        if q:
            items = [
                it
                for it in items
                if q in it.title.lower()
                or q in it.creator.lower()
                or q in it.synopsis.lower()
                or any(q in t.lower() for t in it.vibe_tags)
                or any(q in gr.lower() for gr in it.genres)
            ]
        if tag:
            items = [it for it in items if any(tag == t.lower() for t in it.vibe_tags)]
        if genre:
            items = [it for it in items if any(genre == gr.lower() for gr in it.genres)]

        stats_map = _get_rating_stats_map([it.id for it in items])
        user_entries = _current_user_entries_map(g.current_user.id if g.current_user else None)

        if sort == "year_desc":
            items.sort(key=lambda it: (it.release_year or 0, it.title.lower()), reverse=True)
        elif sort == "year_asc":
            items.sort(key=lambda it: (it.release_year or 9999, it.title.lower()))
        elif sort == "recent":
            items.sort(key=lambda it: it.id, reverse=True)
        elif sort == "rating":
            items.sort(
                key=lambda it: (stats_map.get(it.id, {}).get("avg_rating") or 0, stats_map.get(it.id, {}).get("entry_count") or 0),
                reverse=True,
            )
        else:
            items.sort(key=lambda it: it.title.lower())

        serialized = [_serialize_media_enriched(it, stats_map, user_entries) for it in items[:limit]]
        return jsonify({"items": serialized, "total": len(items)})

    @app.get("/api/media/<int:media_id>")
    def get_media(media_id: int) -> Any:
        item = db.session.get(MediaItem, media_id)
        if item is None:
            return jsonify({"error": "Media item not found."}), 404

        all_items = list(db.session.scalars(select(MediaItem)).all())
        stats_map = _get_rating_stats_map()
        user_entries = _current_user_entries_map(g.current_user.id if g.current_user else None)
        reviews_by_media = _get_reviews_by_media()

        reviews_rows = db.session.scalars(
            select(ShelfEntry)
            .where(ShelfEntry.media_id == media_id, ShelfEntry.review_text != "")
            .order_by(ShelfEntry.updated_at.desc())
            .limit(40)
        ).all()

        cross_recs = recommend_similar_items(item, all_items, other_medium_only=True, limit=4, reviews_by_media=reviews_by_media)
        same_recs = recommend_similar_items(item, all_items, other_medium_only=False, limit=4, reviews_by_media=reviews_by_media)

        for bucket in (cross_recs, same_recs):
            for row in bucket:
                stat = stats_map.get(row["id"], {})
                row["avg_rating"] = stat.get("avg_rating")
                row["rating_count"] = stat.get("rating_count", 0)

        return jsonify(
            {
                "item": _serialize_media_enriched(item, stats_map, user_entries),
                "reviews": [e.to_dict(include_user=True) for e in reviews_rows],
                "same_vibe_other_medium": cross_recs,
                "same_vibe_same_medium": same_recs,
            }
        )

    @app.get("/api/search/external")
    def external_search() -> Any:
        q = request.args.get("q", "").strip()
        media_type = request.args.get("type", "all").strip().lower()
        if len(q) < 2:
            return jsonify({"error": "Search query must be at least 2 characters."}), 400

        results: List[Dict[str, Any]] = []
        warnings: List[str] = []
        tmdb_key = app.config.get("TMDB_API_KEY", "")

        if media_type in ("all", "book"):
            books, err = search_open_library(q, limit=8)
            results.extend(books)
            if err:
                warnings.append(err)

        if media_type in ("all", "movie"):
            if tmdb_key:
                movies, err = search_tmdb(q, tmdb_key, limit=8)
                results.extend(movies)
                if err:
                    warnings.append(err)
            else:
                warnings.append("Live movie search requires TMDB_API_KEY; showing local catalog movies for now.")

        existing_map: Dict[Tuple[str, str, str], int] = {
            (it.media_type, it.external_source, it.external_id): it.id
            for it in db.session.scalars(select(MediaItem)).all()
        }
        for row in results:
            key = (row["media_type"], row["external_source"], row["external_id"])
            row["local_media_id"] = existing_map.get(key)

        return jsonify(
            {
                "query": q,
                "tmdb_configured": bool(tmdb_key),
                "warnings": warnings,
                "results": results,
            }
        )

    @app.post("/api/media/import")
    def import_media() -> Any:
        body = request.get_json(silent=True) or {}
        media_type = str(body.get("media_type") or "").strip().lower()
        external_source = str(body.get("external_source") or "").strip().lower()
        external_id = str(body.get("external_id") or "").strip()
        title = str(body.get("title") or "").strip()[:255]

        if media_type not in VALID_MEDIA_TYPES:
            return jsonify({"error": "media_type must be 'book' or 'movie'."}), 400
        if external_source not in {"openlibrary", "tmdb"}:
            return jsonify({"error": "Unsupported external_source."}), 400
        if not external_id or not title:
            return jsonify({"error": "external_id and title are required."}), 400

        existing = db.session.scalar(
            select(MediaItem).where(
                MediaItem.media_type == media_type,
                MediaItem.external_source == external_source,
                MediaItem.external_id == external_id,
            )
        )
        if existing:
            return jsonify({"item": existing.to_dict(), "created": False}), 200

        creator = str(body.get("creator") or "Unknown").strip()[:255]
        synopsis = str(body.get("synopsis") or "").strip()[:1500]
        raw_year = body.get("release_year")
        try:
            release_year = int(raw_year) if raw_year not in (None, "") else None
        except (ValueError, TypeError):
            release_year = None

        poster_url = sanitize_poster_url(body.get("poster_url"))
        raw_genres = body.get("genres") or []
        genres = [str(gr).strip()[:40] for gr in raw_genres if str(gr).strip()][:6] if isinstance(raw_genres, list) else []
        raw_tags = body.get("vibe_tags") or []
        vibe_tags = [str(t).strip().lower()[:40] for t in raw_tags if str(t).strip()][:8] if isinstance(raw_tags, list) else []

        if external_source == "openlibrary" and len(synopsis) < 60:
            full_desc = fetch_openlibrary_description(external_id)
            if full_desc:
                synopsis = full_desc
        if external_source == "tmdb" and creator in ("", "Unknown", "Director pending"):
            director = fetch_tmdb_director(external_id, app.config.get("TMDB_API_KEY", ""))
            if director:
                creator = director[:255]
        if not vibe_tags:
            vibe_tags = derive_vibe_tags(genres, synopsis)

        item = MediaItem(
            media_type=media_type,
            external_source=external_source,
            external_id=external_id[:120],
            title=title,
            creator=creator,
            release_year=release_year,
            poster_url=poster_url,
            synopsis=synopsis,
            genres_json=json.dumps(genres),
            vibe_tags_json=json.dumps(vibe_tags),
        )
        db.session.add(item)
        db.session.commit()
        return jsonify({"item": item.to_dict(), "created": True}), 201

    @app.post("/api/media/custom")
    def create_custom_media() -> Any:
        user, err = require_auth()
        if err:
            return err
        body = request.get_json(silent=True) or {}
        media_type = str(body.get("media_type") or "").strip().lower()
        title = str(body.get("title") or "").strip()[:255]
        creator = str(body.get("creator") or "Unknown").strip()[:255]
        synopsis = str(body.get("synopsis") or "").strip()[:1500]
        if media_type not in VALID_MEDIA_TYPES or not title:
            return jsonify({"error": "Valid media_type ('book' or 'movie') and title are required."}), 400

        raw_year = body.get("release_year")
        try:
            release_year = int(raw_year) if raw_year not in (None, "") else None
        except (ValueError, TypeError):
            release_year = None

        genres = [str(x).strip()[:40] for x in (body.get("genres") or []) if str(x).strip()][:6]
        vibe_tags = [str(x).strip().lower()[:40] for x in (body.get("vibe_tags") or []) if str(x).strip()][:8]
        if not vibe_tags:
            vibe_tags = derive_vibe_tags(genres, synopsis)

        slug = re.sub(r"[^a-z0-9]+", "-", f"{title}-{release_year or 'x'}-{user.id}-{int(time.time())}").strip("-")[:110]
        item = MediaItem(
            media_type=media_type,
            external_source="user",
            external_id=slug,
            title=title,
            creator=creator,
            release_year=release_year,
            poster_url=None,
            synopsis=synopsis,
            genres_json=json.dumps(genres),
            vibe_tags_json=json.dumps(vibe_tags),
        )
        db.session.add(item)
        db.session.commit()
        return jsonify({"item": item.to_dict()}), 201

    # --- Vibe Matcher ---
    @app.post("/api/vibe/match")
    def vibe_match() -> Any:
        body = request.get_json(silent=True) or {}
        query = str(body.get("query") or "").strip()
        if len(query) < 2:
            return jsonify({"error": "Describe a vibe or mood (at least 2 characters)."}), 400

        media_type = str(body.get("media_type") or "all").strip().lower()
        if media_type not in ("all", "book", "movie"):
            media_type = "all"
        exclude_finished = bool(body.get("exclude_finished", False))
        use_ai = bool(body.get("use_ai", True))
        try:
            limit = max(1, min(20, int(body.get("limit", 8))))
        except (ValueError, TypeError):
            limit = 8

        all_items = list(db.session.scalars(select(MediaItem)).all())
        reviews_by_media = _get_reviews_by_media()
        user_entries = _current_user_entries_map(g.current_user.id if g.current_user else None)

        exclude_ids = set()
        if exclude_finished and user_entries:
            exclude_ids = {mid for mid, e in user_entries.items() if e.status == "finished"}

        payload = recommend_by_vibe(
            items=all_items,
            query=query,
            media_type=media_type,
            limit=limit,
            exclude_ids=exclude_ids,
            reviews_by_media=reviews_by_media,
            groq_api_key=app.config.get("GROQ_API_KEY", ""),
            groq_model=app.config.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
            use_ai=use_ai,
        )

        stats_map = _get_rating_stats_map([row["id"] for row in payload["results"]])
        for row in payload["results"]:
            stat = stats_map.get(row["id"], {})
            row["avg_rating"] = stat.get("avg_rating")
            row["rating_count"] = stat.get("rating_count", 0)
            ue = user_entries.get(row["id"])
            row["user_entry"] = ue.to_dict() if ue else None

        return jsonify(payload)

    # --- Shelf & Reviews ---
    @app.get("/api/shelf")
    def get_shelf() -> Any:
        user, err = require_auth()
        if err:
            return err

        media_type = request.args.get("type", "all").strip().lower()
        status = request.args.get("status", "all").strip().lower()
        favorites_only = request.args.get("favorites", "").strip() in ("1", "true", "yes")
        sort = request.args.get("sort", "updated").strip().lower()

        entries = list(
            db.session.scalars(select(ShelfEntry).where(ShelfEntry.user_id == user.id)).all()
        )
        if media_type in VALID_MEDIA_TYPES:
            entries = [e for e in entries if e.media and e.media.media_type == media_type]
        if status in VALID_STATUSES:
            entries = [e for e in entries if e.status == status]
        if favorites_only:
            entries = [e for e in entries if e.is_favorite]

        if sort == "rating_desc":
            entries.sort(key=lambda e: (e.rating or 0, e.updated_at.timestamp() if e.updated_at else 0), reverse=True)
        elif sort == "rating_asc":
            entries.sort(key=lambda e: (e.rating is None, e.rating or 99))
        elif sort == "title":
            entries.sort(key=lambda e: e.media.title.lower() if e.media else "")
        else:
            entries.sort(key=lambda e: e.updated_at.timestamp() if e.updated_at else 0, reverse=True)

        return jsonify({"entries": [e.to_dict(include_media=True) for e in entries], "total": len(entries)})

    @app.post("/api/shelf")
    def upsert_shelf_entry() -> Any:
        user, err = require_auth()
        if err:
            return err

        body = request.get_json(silent=True) or {}
        try:
            media_id = int(body.get("media_id"))
        except (ValueError, TypeError):
            return jsonify({"error": "Valid media_id is required."}), 400

        media = db.session.get(MediaItem, media_id)
        if media is None:
            return jsonify({"error": "Media item not found."}), 404

        entry = db.session.scalar(
            select(ShelfEntry).where(ShelfEntry.user_id == user.id, ShelfEntry.media_id == media_id)
        )
        created = entry is None
        if created:
            entry = ShelfEntry(user_id=user.id, media_id=media_id, status="want")
            db.session.add(entry)

        if "status" in body and body["status"] is not None:
            st = str(body["status"]).strip().lower()
            if st not in VALID_STATUSES:
                return jsonify({"error": "status must be 'want', 'in_progress', or 'finished'."}), 400
            entry.status = st

        if "rating" in body:
            rating, r_err = _parse_rating(body.get("rating"))
            if r_err:
                return jsonify({"error": r_err}), 400
            entry.rating = rating
            if rating is not None and created and "status" not in body:
                entry.status = "finished"

        if "review_text" in body:
            entry.review_text = str(body.get("review_text") or "").strip()[:3000]

        if "is_favorite" in body:
            entry.is_favorite = bool(body.get("is_favorite"))

        db.session.commit()
        return jsonify({"entry": entry.to_dict(include_media=True)}), (201 if created else 200)

    @app.patch("/api/shelf/<int:entry_id>")
    def update_shelf_entry(entry_id: int) -> Any:
        user, err = require_auth()
        if err:
            return err
        entry = db.session.get(ShelfEntry, entry_id)
        if entry is None or entry.user_id != user.id:
            return jsonify({"error": "Shelf entry not found."}), 404

        body = request.get_json(silent=True) or {}
        if "status" in body:
            st = str(body.get("status") or "").strip().lower()
            if st not in VALID_STATUSES:
                return jsonify({"error": "status must be 'want', 'in_progress', or 'finished'."}), 400
            entry.status = st
        if "rating" in body:
            rating, r_err = _parse_rating(body.get("rating"))
            if r_err:
                return jsonify({"error": r_err}), 400
            entry.rating = rating
        if "review_text" in body:
            entry.review_text = str(body.get("review_text") or "").strip()[:3000]
        if "is_favorite" in body:
            entry.is_favorite = bool(body.get("is_favorite"))

        db.session.commit()
        return jsonify({"entry": entry.to_dict(include_media=True)})

    @app.delete("/api/shelf/<int:entry_id>")
    def delete_shelf_entry(entry_id: int) -> Any:
        user, err = require_auth()
        if err:
            return err
        entry = db.session.get(ShelfEntry, entry_id)
        if entry is None or entry.user_id != user.id:
            return jsonify({"error": "Shelf entry not found."}), 404
        db.session.delete(entry)
        db.session.commit()
        return jsonify({"ok": True})

    # --- Custom Lists ---
    @app.get("/api/lists")
    def get_lists() -> Any:
        user, err = require_auth()
        if err:
            return err
        lists = db.session.scalars(
            select(CustomList).where(CustomList.user_id == user.id).order_by(CustomList.created_at.desc())
        ).all()
        return jsonify({"lists": [lst.to_dict(include_items=True) for lst in lists]})

    @app.post("/api/lists")
    def create_list() -> Any:
        user, err = require_auth()
        if err:
            return err
        body = request.get_json(silent=True) or {}
        name = str(body.get("name") or "").strip()[:120]
        if not name:
            return jsonify({"error": "List name is required."}), 400
        lst = CustomList(
            user_id=user.id,
            name=name,
            vibe_description=str(body.get("vibe_description") or "").strip()[:400],
            is_public=bool(body.get("is_public", True)),
        )
        db.session.add(lst)
        db.session.commit()
        return jsonify({"list": lst.to_dict(include_items=True)}), 201

    @app.get("/api/lists/<int:list_id>")
    def get_list_detail(list_id: int) -> Any:
        lst = db.session.get(CustomList, list_id)
        if lst is None:
            return jsonify({"error": "List not found."}), 404
        if not lst.is_public and (g.current_user is None or g.current_user.id != lst.user_id):
            return jsonify({"error": "List not found."}), 404
        data = lst.to_dict(include_items=True)
        data["owner_username"] = lst.user.username if lst.user else ""
        return jsonify({"list": data})

    @app.delete("/api/lists/<int:list_id>")
    def delete_list(list_id: int) -> Any:
        user, err = require_auth()
        if err:
            return err
        lst = db.session.get(CustomList, list_id)
        if lst is None or lst.user_id != user.id:
            return jsonify({"error": "List not found."}), 404
        db.session.delete(lst)
        db.session.commit()
        return jsonify({"ok": True})

    @app.post("/api/lists/<int:list_id>/items")
    def add_item_to_list(list_id: int) -> Any:
        user, err = require_auth()
        if err:
            return err
        lst = db.session.get(CustomList, list_id)
        if lst is None or lst.user_id != user.id:
            return jsonify({"error": "List not found."}), 404
        body = request.get_json(silent=True) or {}
        try:
            media_id = int(body.get("media_id"))
        except (ValueError, TypeError):
            return jsonify({"error": "Valid media_id is required."}), 400
        if db.session.get(MediaItem, media_id) is None:
            return jsonify({"error": "Media item not found."}), 404
        existing = db.session.scalar(
            select(ListItem).where(ListItem.list_id == list_id, ListItem.media_id == media_id)
        )
        if existing:
            return jsonify({"list": lst.to_dict(include_items=True)}), 200
        next_pos = len(lst.items)
        db.session.add(ListItem(list_id=list_id, media_id=media_id, position=next_pos))
        db.session.commit()
        return jsonify({"list": lst.to_dict(include_items=True)}), 201

    @app.delete("/api/lists/<int:list_id>/items/<int:media_id>")
    def remove_item_from_list(list_id: int, media_id: int) -> Any:
        user, err = require_auth()
        if err:
            return err
        lst = db.session.get(CustomList, list_id)
        if lst is None or lst.user_id != user.id:
            return jsonify({"error": "List not found."}), 404
        item = db.session.scalar(
            select(ListItem).where(ListItem.list_id == list_id, ListItem.media_id == media_id)
        )
        if item:
            db.session.delete(item)
            db.session.commit()
        return jsonify({"list": lst.to_dict(include_items=True)})

    # --- Profile & Stats ---
    @app.get("/api/profile/stats")
    def profile_stats() -> Any:
        user, err = require_auth()
        if err:
            return err
        entries = list(db.session.scalars(select(ShelfEntry).where(ShelfEntry.user_id == user.id)).all())

        status_counts = {"want": 0, "in_progress": 0, "finished": 0}
        type_counts = {"book": 0, "movie": 0}
        rating_buckets = {f"{x / 2:.1f}": 0 for x in range(1, 11)}
        ratings_list: List[float] = []
        vibe_counter: Counter = Counter()
        genre_counter: Counter = Counter()
        favorites_count = 0
        reviews_count = 0

        for e in entries:
            status_counts[e.status] = status_counts.get(e.status, 0) + 1
            if e.media:
                type_counts[e.media.media_type] = type_counts.get(e.media.media_type, 0) + 1
                weight = 2 if (e.rating and e.rating >= 4.0) or e.is_favorite else 1
                for t in e.media.vibe_tags:
                    vibe_counter[t] += weight
                for gr in e.media.genres:
                    genre_counter[gr] += weight
            if e.rating is not None:
                key = f"{e.rating:.1f}"
                if key in rating_buckets:
                    rating_buckets[key] += 1
                ratings_list.append(e.rating)
            if e.is_favorite:
                favorites_count += 1
            if e.review_text:
                reviews_count += 1

        avg_rating = round(sum(ratings_list) / len(ratings_list), 2) if ratings_list else None
        recent_reviews = sorted(
            [e for e in entries if e.review_text],
            key=lambda e: e.updated_at.timestamp() if e.updated_at else 0,
            reverse=True,
        )[:6]

        return jsonify(
            {
                "user": user.to_public_dict(),
                "total_logged": len(entries),
                "type_counts": type_counts,
                "status_counts": status_counts,
                "favorites_count": favorites_count,
                "reviews_count": reviews_count,
                "avg_rating": avg_rating,
                "rating_distribution": [{"rating": k, "count": v} for k, v in rating_buckets.items()],
                "top_vibes": [{"tag": k, "score": v} for k, v in vibe_counter.most_common(8)],
                "top_genres": [{"genre": k, "score": v} for k, v in genre_counter.most_common(6)],
                "recent_reviews": [e.to_dict(include_media=True) for e in recent_reviews],
            }
        )

    @app.patch("/api/profile")
    def update_profile() -> Any:
        user, err = require_auth()
        if err:
            return err
        body = request.get_json(silent=True) or {}
        if "bio" in body:
            user.bio = str(body.get("bio") or "").strip()[:300]
            db.session.commit()
        return jsonify({"user": user.to_public_dict()})

    # --- CLI helper to backfill real covers/posters ---
    @app.cli.command("hydrate-covers")
    @click.option("--force", is_flag=True, help="Re-fetch posters even if already set.")
    def hydrate_covers_cmd(force: bool) -> None:
        tmdb_key = app.config.get("TMDB_API_KEY", "")
        items = list(db.session.scalars(select(MediaItem).order_by(MediaItem.id)).all())
        updated_books = 0
        updated_movies = 0
        skipped_movies = 0

        for item in items:
            if item.poster_url and not force:
                continue
            if item.media_type == "book":
                url = hydrate_book_cover(item.title, item.creator)
                if url:
                    item.poster_url = url
                    updated_books += 1
                    click.echo(f"[book]  + {item.title}")
                else:
                    click.echo(f"[book]  - {item.title} (no cover found)")
                time.sleep(0.15)
            elif item.media_type == "movie":
                if not tmdb_key:
                    skipped_movies += 1
                    continue
                url = hydrate_movie_poster(item.title, item.release_year, tmdb_key)
                if url:
                    item.poster_url = url
                    updated_movies += 1
                    click.echo(f"[movie] + {item.title}")
                else:
                    click.echo(f"[movie] - {item.title} (no poster found)")
                time.sleep(0.12)

        db.session.commit()
        click.echo(
            f"Done: +{updated_books} book covers, +{updated_movies} movie posters"
            + (f" ({skipped_movies} movies skipped — add TMDB_API_KEY in .env to fetch)" if skipped_movies else "")
        )

    # --- Production SPA serving (frontend/dist) ---
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_spa(path: str) -> Any:
        if path.startswith("api/"):
            return jsonify({"error": "Endpoint not found."}), 404
        if FRONTEND_DIST.exists():
            dist_root = FRONTEND_DIST.resolve()
            if path:
                candidate = (FRONTEND_DIST / path).resolve()
                if candidate.is_file() and str(candidate).startswith(str(dist_root) + os.sep):
                    return send_from_directory(FRONTEND_DIST, path)
            index_file = FRONTEND_DIST / "index.html"
            if index_file.is_file():
                return send_from_directory(FRONTEND_DIST, "index.html")
        return jsonify({"service": "Shelf & Screen API", "status": "ok"}), 200

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
