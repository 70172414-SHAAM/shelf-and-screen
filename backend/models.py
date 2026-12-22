import json
from datetime import datetime, timezone
from typing import List, Optional

from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


db = SQLAlchemy(model_class=Base)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _load_json_list(raw: Optional[str]) -> List[str]:
    if not raw:
        return []
    try:
        data = json.loads(raw)
        return [str(x) for x in data] if isinstance(data, list) else []
    except (ValueError, TypeError):
        return []


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(180), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    bio: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    shelf_entries: Mapped[List["ShelfEntry"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    custom_lists: Mapped[List["CustomList"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    def to_public_dict(self) -> dict:
        return {
            "id": self.id,
            "username": self.username,
            "bio": self.bio,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class MediaItem(db.Model):
    __tablename__ = "media_items"
    __table_args__ = (
        UniqueConstraint("media_type", "external_source", "external_id", name="uq_media_source"),
        CheckConstraint("media_type IN ('book', 'movie')", name="ck_media_type"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    media_type: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    external_source: Mapped[str] = mapped_column(String(32), nullable=False, default="seed")
    external_id: Mapped[str] = mapped_column(String(120), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    creator: Mapped[str] = mapped_column(String(255), nullable=False, default="Unknown")
    release_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    poster_url: Mapped[Optional[str]] = mapped_column(String(600), nullable=True)
    synopsis: Mapped[str] = mapped_column(Text, nullable=False, default="")
    genres_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    vibe_tags_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    shelf_entries: Mapped[List["ShelfEntry"]] = relationship(
        back_populates="media", cascade="all, delete-orphan"
    )

    @property
    def genres(self) -> List[str]:
        return _load_json_list(self.genres_json)

    @property
    def vibe_tags(self) -> List[str]:
        return _load_json_list(self.vibe_tags_json)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "media_type": self.media_type,
            "external_source": self.external_source,
            "external_id": self.external_id,
            "title": self.title,
            "creator": self.creator,
            "release_year": self.release_year,
            "poster_url": self.poster_url,
            "synopsis": self.synopsis,
            "genres": self.genres,
            "vibe_tags": self.vibe_tags,
        }


class ShelfEntry(db.Model):
    __tablename__ = "shelf_entries"
    __table_args__ = (
        UniqueConstraint("user_id", "media_id", name="uq_user_media_entry"),
        CheckConstraint("status IN ('want', 'in_progress', 'finished')", name="ck_entry_status"),
        CheckConstraint("rating IS NULL OR (rating >= 0.5 AND rating <= 5.0)", name="ck_entry_rating_range"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    media_id: Mapped[int] = mapped_column(ForeignKey("media_items.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="want", index=True)
    rating: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    review_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_favorite: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="shelf_entries")
    media: Mapped["MediaItem"] = relationship(back_populates="shelf_entries")

    def to_dict(self, include_media: bool = False, include_user: bool = False) -> dict:
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "media_id": self.media_id,
            "status": self.status,
            "rating": self.rating,
            "review_text": self.review_text,
            "is_favorite": self.is_favorite,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_media and self.media:
            data["media"] = self.media.to_dict()
        if include_user and self.user:
            data["username"] = self.user.username
        return data


class CustomList(db.Model):
    __tablename__ = "custom_lists"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    vibe_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["User"] = relationship(back_populates="custom_lists")
    items: Mapped[List["ListItem"]] = relationship(
        back_populates="custom_list", cascade="all, delete-orphan", order_by="ListItem.position"
    )

    def to_dict(self, include_items: bool = False) -> dict:
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "vibe_description": self.vibe_description,
            "is_public": self.is_public,
            "item_count": len(self.items),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_items:
            data["items"] = [item.to_dict() for item in self.items]
        return data


class ListItem(db.Model):
    __tablename__ = "list_items"
    __table_args__ = (
        UniqueConstraint("list_id", "media_id", name="uq_list_media_item"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    list_id: Mapped[int] = mapped_column(ForeignKey("custom_lists.id", ondelete="CASCADE"), nullable=False, index=True)
    media_id: Mapped[int] = mapped_column(ForeignKey("media_items.id", ondelete="CASCADE"), nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    custom_list: Mapped["CustomList"] = relationship(back_populates="items")
    media: Mapped["MediaItem"] = relationship()

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "list_id": self.list_id,
            "media_id": self.media_id,
            "position": self.position,
            "media": self.media.to_dict() if self.media else None,
        }
