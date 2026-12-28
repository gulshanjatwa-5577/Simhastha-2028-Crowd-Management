"""Unit tests for crowd threshold and parking status business logic."""

import pytest

from backend.models import (
    ParkingSlot,
    Zone,
    calculate_parking_status,
    calculate_zone_status,
)


@pytest.mark.parametrize(
    "current_crowd, max_capacity, expected",
    [
        (0, 1000, "Green"),
        (699, 1000, "Green"),        # 69.9% -> Green
        (700, 1000, "Yellow"),       # 70.0% -> Yellow (inclusive lower edge)
        (800, 1000, "Yellow"),       # 80.0% -> Yellow
        (900, 1000, "Yellow"),       # 90.0% -> Yellow (inclusive upper edge)
        (901, 1000, "Red"),          # 90.1% -> Red
        (1000, 1000, "Red"),         # 100.0% -> Red (full capacity)
        (1200, 1000, "Red"),         # >100% overcrowding -> Red
        (50, 0, "Green"),            # zero capacity guarded against division by zero
        (0, 0, "Green"),
        (50, -10, "Green"),          # negative capacity guarded safely
    ],
)
def test_calculate_zone_status_thresholds(current_crowd, max_capacity, expected):
    """Verify Green (<70%), Yellow (70-90%), Red (>90%), and edge values."""
    assert calculate_zone_status(current_crowd, max_capacity) == expected


def test_zone_model_crowd_percentage_and_recalculate():
    """Zone.crowd_percentage rounds to 1 decimal and handles zero capacity."""
    zone = Zone(
        name="Edge Ghat",
        category="Ghat",
        lat=23.18,
        lng=75.76,
        current_crowd=699,
        max_capacity=1000,
    )
    assert zone.crowd_percentage == 69.9
    assert zone.recalculate_status() == "Green"

    zone.current_crowd = 700
    assert zone.crowd_percentage == 70.0
    assert zone.recalculate_status() == "Yellow"

    zone.current_crowd = 901
    assert zone.crowd_percentage == 90.1
    assert zone.recalculate_status() == "Red"

    zero_cap = Zone(
        name="Zero Cap",
        category="Ghat",
        lat=23.18,
        lng=75.76,
        current_crowd=10,
        max_capacity=0,
    )
    assert zero_cap.crowd_percentage == 0.0
    assert zero_cap.recalculate_status() == "Green"


@pytest.mark.parametrize(
    "available_slots, total_capacity, expected",
    [
        (0, 100, "Full"),            # 0% free -> Full
        (-5, 100, "Full"),           # negative slots -> Full
        (1, 100, "Limited"),         # 1% free -> Limited
        (20, 100, "Limited"),        # 20% free (boundary) -> Limited
        (21, 100, "Available"),      # 21% free -> Available
        (100, 100, "Available"),     # 100% free -> Available
        (10, 0, "Full"),             # zero capacity -> Full
    ],
)
def test_calculate_parking_status(available_slots, total_capacity, expected):
    """Verify Available (>20%), Limited (<=20%), and Full (0 or zero cap)."""
    assert calculate_parking_status(available_slots, total_capacity) == expected


def test_parking_slot_recalculate_status():
    """ParkingSlot.recalculate_status updates the model field in place."""
    slot = ParkingSlot(
        name="Test Lot",
        lat=23.18,
        lng=75.77,
        total_capacity=200,
        available_slots=40,
    )
    assert slot.recalculate_status() == "Limited"
    assert slot.status == "Limited"

    slot.available_slots = 41
    assert slot.recalculate_status() == "Available"

    slot.available_slots = 0
    assert slot.recalculate_status() == "Full"
