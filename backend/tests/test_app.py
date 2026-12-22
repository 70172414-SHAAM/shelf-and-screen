import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app
from models import MediaItem, db
from seed import SEED_ITEMS


@pytest.fixture
def client():
    flask_app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            "SQLALCHEMY_ENGINE_OPTIONS": {},
            "SECRET_KEY": "test-secret-key",
            "TMDB_API_KEY": "",
            "GROQ_API_KEY": "",
            "SESSION_COOKIE_SECURE": False,
        }
    )
    with flask_app.app_context():
        db.drop_all()
        db.create_all()
        for row in SEED_ITEMS:
            db.session.add(
                MediaItem(
                    media_type=row["media_type"],
                    external_source="seed",
                    external_id=row["external_id"],
                    title=row["title"],
                    creator=row["creator"],
                    release_year=row["release_year"],
                    poster_url=None,
                    synopsis=row["synopsis"],
                    genres_json=json.dumps(row["genres"]),
                    vibe_tags_json=json.dumps(row["vibe_tags"]),
                )
            )
        db.session.commit()

    with flask_app.test_client() as test_client:
        yield test_client


def _register(client, username="nuvair_test", email="nuvair@example.com", password="password123"):
    return client.post(
        "/api/auth/register",
        json={"username": username, "email": email, "password": password},
    )


def test_health_and_spa_fallback(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["items"] == len(SEED_ITEMS)

    spa = client.get("/vibe")
    assert spa.status_code == 200
    assert b"Shelf &amp; Screen" in spa.data or b"Shelf & Screen" in spa.data


def test_unauthenticated_guards(client):
    assert client.get("/api/shelf").status_code == 401
    assert client.get("/api/lists").status_code == 401
    assert client.get("/api/profile/stats").status_code == 401
    assert client.post("/api/media/custom", json={"media_type": "book", "title": "Test"}).status_code == 401


def test_auth_flow(client):
    assert client.get("/api/auth/me").get_json()["user"] is None

    reg = _register(client)
    assert reg.status_code == 201
    assert reg.get_json()["user"]["username"] == "nuvair_test"

    dup = _register(client)
    assert dup.status_code == 409

    assert client.get("/api/auth/me").get_json()["user"]["username"] == "nuvair_test"
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").get_json()["user"] is None

    bad = client.post("/api/auth/login", json={"identifier": "nuvair_test", "password": "wrong"})
    assert bad.status_code == 401

    good = client.post("/api/auth/login", json={"identifier": "nuvair_test", "password": "password123"})
    assert good.status_code == 200


def test_catalog_and_cross_medium_detail(client):
    books = client.get("/api/media?type=book").get_json()["items"]
    movies = client.get("/api/media?type=movie").get_json()["items"]
    assert len(books) == 18
    assert len(movies) == 23

    target_id = books[0]["id"]
    detail = client.get(f"/api/media/{target_id}").get_json()
    assert detail["item"]["media_type"] == "book"
    cross = detail["same_vibe_other_medium"]
    assert len(cross) > 0
    assert all(item["media_type"] == "movie" for item in cross)


def test_vibe_matcher_ranking_and_filter(client):
    res = client.post(
        "/api/vibe/match",
        json={"query": "2am rainy window bleak psychological spiral unreliable narrator", "limit": 6},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["results"]) == 6
    assert data["results"][0]["match_score"] >= data["results"][-1]["match_score"]

    books_only = client.post(
        "/api/vibe/match",
        json={"query": "rainy neon melancholy", "media_type": "book", "limit": 5},
    ).get_json()
    assert len(books_only["results"]) > 0
    assert all(r["media_type"] == "book" for r in books_only["results"])


def test_shelf_lists_stats_and_reviews(client):
    _register(client)
    first_movie = client.get("/api/media?type=movie&q=oldboy").get_json()["items"][0]

    bad_rating = client.post("/api/shelf", json={"media_id": first_movie["id"], "rating": 4.3})
    assert bad_rating.status_code == 400

    saved = client.post(
        "/api/shelf",
        json={
            "media_id": first_movie["id"],
            "rating": 4.5,
            "review_text": "Relentless corridor tension and a gut-punch ending.",
            "is_favorite": True,
        },
    )
    assert saved.status_code == 201
    entry_id = saved.get_json()["entry"]["id"]
    assert saved.get_json()["entry"]["status"] == "finished"

    detail = client.get(f"/api/media/{first_movie['id']}").get_json()
    assert len(detail["reviews"]) == 1
    assert detail["reviews"][0]["username"] == "nuvair_test"

    patched = client.patch(f"/api/shelf/{entry_id}", json={"rating": 5.0})
    assert patched.status_code == 200
    assert patched.get_json()["entry"]["rating"] == 5.0

    created_list = client.post(
        "/api/lists",
        json={"name": "Late-Night Spiral", "vibe_description": "Dark psychological picks", "is_public": True},
    )
    assert created_list.status_code == 201
    list_id = created_list.get_json()["list"]["id"]

    add_item = client.post(f"/api/lists/{list_id}/items", json={"media_id": first_movie["id"]})
    assert add_item.status_code == 201
    assert add_item.get_json()["list"]["item_count"] == 1

    stats = client.get("/api/profile/stats").get_json()
    assert stats["total_logged"] == 1
    assert stats["type_counts"]["movie"] == 1
    assert stats["favorites_count"] == 1
    assert stats["reviews_count"] == 1
    assert stats["avg_rating"] == 5.0

    rem = client.delete(f"/api/lists/{list_id}/items/{first_movie['id']}")
    assert rem.status_code == 200
    assert rem.get_json()["list"]["item_count"] == 0

    assert client.delete(f"/api/shelf/{entry_id}").status_code == 200
    assert client.delete(f"/api/lists/{list_id}").status_code == 200


def test_custom_media_and_exclude_finished(client):
    _register(client)
    custom = client.post(
        "/api/media/custom",
        json={
            "media_type": "book",
            "title": "Midnight Rain Notes",
            "creator": "Test Author",
            "release_year": 2024,
            "synopsis": "Bleak midnight confession in a rain-soaked basement apartment.",
            "genres": ["Psychological"],
            "vibe_tags": ["unique_smoke_vibe", "bleak"],
        },
    )
    assert custom.status_code == 201
    custom_id = custom.get_json()["item"]["id"]

    assert client.post("/api/shelf", json={"media_id": custom_id, "status": "finished"}).status_code == 201

    included = client.post(
        "/api/vibe/match",
        json={"query": "unique_smoke_vibe", "exclude_finished": False},
    ).get_json()["results"]
    assert any(r["id"] == custom_id for r in included)

    excluded = client.post(
        "/api/vibe/match",
        json={"query": "unique_smoke_vibe", "exclude_finished": True},
    ).get_json()["results"]
    assert all(r["id"] != custom_id for r in excluded)
