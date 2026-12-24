"""Shared JSON parsing and input validation helpers for API routes."""

from flask import request


def get_json_object() -> tuple[dict | None, str | None]:
    """Parse the request body as a JSON object (dict)."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, "Request body must be a valid JSON object."
    return data, None


def parse_non_negative_int(value, field_name: str) -> tuple[int | None, str | None]:
    """Validate that ``value`` is a non-negative integer (rejects booleans)."""
    if isinstance(value, bool) or not isinstance(value, int):
        return None, f"'{field_name}' must be a non-negative integer."
    if value < 0:
        return None, f"'{field_name}' must be a non-negative integer."
    return value, None


def parse_positive_int(value, field_name: str) -> tuple[int | None, str | None]:
    """Validate that ``value`` is a strictly positive integer."""
    parsed, err = parse_non_negative_int(value, field_name)
    if err or parsed is None or parsed == 0:
        return None, f"'{field_name}' must be a positive integer."
    return parsed, None


def parse_float(value, field_name: str) -> tuple[float | None, str | None]:
    """Validate that ``value`` is a finite int or float (rejects booleans)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None, f"'{field_name}' must be a number."
    return float(value), None


def parse_non_empty_string(
    value, field_name: str, max_length: int = 200
) -> tuple[str | None, str | None]:
    """Validate that ``value`` is a non-empty string within ``max_length``."""
    if not isinstance(value, str):
        return None, f"'{field_name}' must be a string."
    cleaned = value.strip()
    if not cleaned:
        return None, f"'{field_name}' cannot be empty."
    if len(cleaned) > max_length:
        return (
            None,
            f"'{field_name}' must be at most {max_length} characters.",
        )
    return cleaned, None


def parse_enum(
    value, field_name: str, allowed: tuple[str, ...]
) -> tuple[str | None, str | None]:
    """Validate that ``value`` is one of the allowed enum strings."""
    if not isinstance(value, str) or value not in allowed:
        joined = ", ".join(allowed)
        return None, f"'{field_name}' must be one of: {joined}."
    return value, None
