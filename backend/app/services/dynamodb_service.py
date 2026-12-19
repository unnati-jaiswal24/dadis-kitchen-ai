"""Amazon DynamoDB service for persisting family recipes, stories & media references."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from ..config import Settings


def _get_table(settings: Settings):
    import boto3

    if not settings.dynamodb_table_name:
        raise RuntimeError("DYNAMODB_TABLE_NAME is not configured.")
    session = boto3.Session(
        profile_name=settings.aws_profile,
        region_name=settings.aws_region,
    )
    return session.resource("dynamodb").Table(settings.dynamodb_table_name)


def create_recipe_item(settings: Settings, recipe_data: dict[str, Any], table=None) -> dict[str, Any]:
    tbl = table or _get_table(settings)
    now = datetime.now(timezone.utc).isoformat()
    recipe_id = recipe_data.get("id") or f"recipe-{uuid.uuid4().hex[:12]}"
    item = {
        **recipe_data,
        "id": recipe_id,
        "created_at": recipe_data.get("created_at") or now,
        "updated_at": now,
    }
    tbl.put_item(Item=item)
    return item


def get_recipe_item(settings: Settings, recipe_id: str, table=None) -> dict[str, Any] | None:
    tbl = table or _get_table(settings)
    resp = tbl.get_item(Key={"id": recipe_id})
    return resp.get("Item")


def list_recipe_items(settings: Settings, limit: int = 100, table=None) -> list[dict[str, Any]]:
    tbl = table or _get_table(settings)
    resp = tbl.scan(Limit=limit)
    items = resp.get("Items", [])
    return sorted(items, key=lambda r: r.get("updated_at", ""), reverse=True)


def update_recipe_item(
    settings: Settings,
    recipe_id: str,
    updates: dict[str, Any],
    table=None,
) -> dict[str, Any] | None:
    tbl = table or _get_table(settings)
    existing = get_recipe_item(settings, recipe_id, table=tbl)
    if not existing:
        return None

    merged = {
        **existing,
        **updates,
        "id": recipe_id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    tbl.put_item(Item=merged)
    return merged


def delete_recipe_item(settings: Settings, recipe_id: str, table=None) -> bool:
    tbl = table or _get_table(settings)
    existing = get_recipe_item(settings, recipe_id, table=tbl)
    if not existing:
        return False
    tbl.delete_item(Key={"id": recipe_id})
    return True
