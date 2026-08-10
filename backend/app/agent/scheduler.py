from datetime import datetime, timedelta
from typing import List, Dict, Optional
import pytz
from app.config import MOCK_TEAM_MEMBERS, ROLE_WEIGHTS
from app.agent.gemini_assistant import gemini


def get_mock_busy_slots(user_id: str, date_range_start: datetime, date_range_end: datetime) -> List[Dict]:
    """Generate realistic mock busy slots for demo members."""
    slots = []
    tz = pytz.timezone("Asia/Singapore")

    # Normalize to SGT
    if date_range_start.tzinfo is None:
        date_range_start = tz.localize(date_range_start)
    if date_range_end.tzinfo is None:
        date_range_end = tz.localize(date_range_end)

    mock_schedules = {
        "mock-1": [  # Sarah Chen - Manager
            {"title": "Management Sync", "weekday": 0, "start_hour": 9, "start_min": 0, "duration": 60},
            {"title": "Budget Review", "weekday": 0, "start_hour": 14, "start_min": 0, "duration": 120},
            {"title": "1:1 with CEO", "weekday": 2, "start_hour": 10, "start_min": 0, "duration": 60},
            {"title": "Team Standup", "weekday": 1, "start_hour": 9, "start_min": 30, "duration": 30},
            {"title": "Team Standup", "weekday": 3, "start_hour": 9, "start_min": 30, "duration": 30},
        ],
        "mock-2": [  # David Lim - Senior Dev
            {"title": "Sprint Planning", "weekday": 1, "start_hour": 14, "start_min": 0, "duration": 120},
            {"title": "Code Review", "weekday": 3, "start_hour": 10, "start_min": 0, "duration": 60},
            {"title": "Tech Discussion", "weekday": 4, "start_hour": 15, "start_min": 0, "duration": 90},
        ],
        "mock-3": [  # Emily Wong - Designer
            {"title": "Design Review", "weekday": 2, "start_hour": 14, "start_min": 0, "duration": 120},
            {"title": "Client Presentation Prep", "weekday": 4, "start_hour": 10, "start_min": 0, "duration": 60},
        ],
        "mock-4": [  # Michael Tan - Intern
            {"title": "Mentor Session", "weekday": 1, "start_hour": 11, "start_min": 0, "duration": 60},
        ],
        "mock-5": [  # TechCo Client
            {"title": "Internal Meeting", "weekday": 0, "start_hour": 9, "start_min": 0, "duration": 480},
            {"title": "Internal Meeting", "weekday": 1, "start_hour": 9, "start_min": 0, "duration": 480},
            {"title": "Internal Meeting", "weekday": 2, "start_hour": 9, "start_min": 0, "duration": 480},
            {"title": "Internal Meeting", "weekday": 3, "start_hour": 9, "start_min": 0, "duration": 480},
            {"title": "Available Window", "weekday": 4, "start_hour": 9, "start_min": 0, "duration": 180},
        ],
    }

    schedule = mock_schedules.get(user_id, [])
    current = date_range_start

    while current <= date_range_end:
        weekday = current.weekday()
        for item in schedule:
            if item["weekday"] == weekday:
                start = current.replace(hour=item["start_hour"], minute=item["start_min"], second=0, microsecond=0)
                end = start + timedelta(minutes=item["duration"])
                slots.append({
                    "start": start.isoformat(),
                    "end": end.isoformat(),
                    "title": item["title"],
                })
        current += timedelta(days=1)

    return slots


def generate_candidate_slots(
    date_range_start: datetime,
    date_range_end: datetime,
    duration_minutes: int,
    timezone: str = "Asia/Singapore",
    step_minutes: int = 30,
) -> List[Dict]:
    """Generate all possible meeting slots in the date range."""
    tz = pytz.timezone(timezone)
    if date_range_start.tzinfo is None:
        date_range_start = tz.localize(date_range_start)
    if date_range_end.tzinfo is None:
        date_range_end = tz.localize(date_range_end)

    slots = []
    current = date_range_start

    while current + timedelta(minutes=duration_minutes) <= date_range_end:
        # Only business hours: Mon-Fri, 9am-6pm
        weekday = current.weekday()
        hour = current.hour
        if weekday < 5 and 9 <= hour < 18:
            end = current + timedelta(minutes=duration_minutes)
            if end.hour <= 18:
                slots.append({
                    "start": current.isoformat(),
                    "end": end.isoformat(),
                    "start_dt": current,
                    "end_dt": end,
                })
        current += timedelta(minutes=step_minutes)

    return slots


def is_slot_busy(slot: Dict, busy_slots: List[Dict]) -> bool:
    """Check if a slot overlaps with any busy period."""
    slot_start = slot["start_dt"]
    slot_end = slot["end_dt"]

    for busy in busy_slots:
        busy_start = datetime.fromisoformat(busy["start"])
        busy_end = datetime.fromisoformat(busy["end"])

        # Make aware if naive
        if slot_start.tzinfo and busy_start.tzinfo is None:
            import pytz as _pytz
            busy_start = _pytz.utc.localize(busy_start)
            busy_end = _pytz.utc.localize(busy_end)

        if slot_start < busy_end and slot_end > busy_start:
            return True
    return False


async def find_available_slots(
    participants: List[Dict],
    date_range_start: datetime,
    date_range_end: datetime,
    duration_minutes: int,
    timezone: str = "Asia/Singapore",
    google_busy_slots: Optional[Dict[str, List[Dict]]] = None,
) -> List[Dict]:
    """
    Core scheduling algorithm.
    Returns candidate slots with participant availability info.
    """
    # Collect all busy slots per participant
    all_busy: Dict[str, List[Dict]] = {}

    for participant in participants:
        pid = participant["user_id"]
        busy = []

        # Google Calendar busy slots (real user)
        if google_busy_slots and pid in google_busy_slots:
            busy.extend(google_busy_slots[pid])

        # Mock busy slots
        if participant.get("is_mock"):
            busy.extend(get_mock_busy_slots(pid, date_range_start, date_range_end))

        all_busy[pid] = busy

    # Generate all candidate slots
    candidates = generate_candidate_slots(date_range_start, date_range_end, duration_minutes, timezone)

    # Score each slot
    scored_slots = []
    for slot in candidates:
        available = []
        busy_people = []

        for participant in participants:
            pid = participant["user_id"]
            if is_slot_busy(slot, all_busy.get(pid, [])):
                busy_people.append(participant["name"])
            else:
                available.append(participant["name"])

        # Calculate score: weight of available participants
        total_weight = sum(p.get("weight", 20) for p in participants)
        available_weight = sum(
            p.get("weight", 20)
            for p in participants
            if p["name"] in available
        )
        score = (available_weight / total_weight * 100) if total_weight > 0 else 0

        # Bonus: morning slots
        hour = slot["start_dt"].hour
        if 9 <= hour <= 11:
            score += 5
        elif 14 <= hour <= 16:
            score += 2

        scored_slots.append({
            "start": slot["start"],
            "end": slot["end"],
            "available_participants": available,
            "busy_participants": busy_people,
            "score": round(score, 1),
        })

    # Sort by score desc, filter score >= 60
    scored_slots.sort(key=lambda x: x["score"], reverse=True)
    good_slots = [s for s in scored_slots if s["score"] >= 60][:10]

    # Deduplicate: keep slots at least 1h apart from each other
    deduplicated = []
    last_start = None
    for slot in good_slots:
        s = datetime.fromisoformat(slot["start"])
        if last_start is None or abs((s - last_start).total_seconds()) >= 3600:
            deduplicated.append(slot)
            last_start = s
        if len(deduplicated) >= 6:
            break

    return deduplicated


async def ai_schedule_meeting(
    meeting_title: str,
    duration_minutes: int,
    participants: List[Dict],
    date_range_start: datetime,
    date_range_end: datetime,
    timezone: str = "Asia/Singapore",
    google_busy_slots: Optional[Dict] = None,
    preferences: str = "",
) -> Dict:
    """
    Full AI scheduling pipeline:
    1. Find available slots
    2. Ask Gemini to pick the best one
    3. Return recommendation
    """
    candidate_slots = await find_available_slots(
        participants, date_range_start, date_range_end,
        duration_minutes, timezone, google_busy_slots
    )

    if not candidate_slots:
        return {
            "success": False,
            "error": "No suitable time slots found in the given date range.",
            "recommended_slot": None,
            "alternatives": [],
            "explanation": "Could not find a time when enough participants are available. Try expanding the date range or reducing required participants.",
        }

    # Ask Gemini to pick best slot
    gemini_result = await gemini.analyze_best_meeting_time(
        meeting_title=meeting_title,
        duration_minutes=duration_minutes,
        candidate_slots=candidate_slots,
        participants_info=participants,
        preferences=preferences,
    )

    best_idx = gemini_result.get("best_slot_index", 0)
    alt_indices = gemini_result.get("alternatives", [])

    best_slot = candidate_slots[min(best_idx, len(candidate_slots) - 1)]
    alt_slots = [candidate_slots[i] for i in alt_indices if i < len(candidate_slots)]

    return {
        "success": True,
        "recommended_slot": best_slot,
        "alternatives": alt_slots[:2],
        "explanation": gemini_result.get("explanation", "AI selected the optimal time based on participant availability."),
        "score": best_slot.get("score", 0),
        "warnings": gemini_result.get("warnings", []),
    }
