from typing import Dict, Optional
from app.config import ROLE_WEIGHTS, RESCHEDULE_THRESHOLD
from app.agent.gemini_assistant import gemini
from app.agent.scheduler import ai_schedule_meeting
from datetime import datetime, timedelta


async def resolve_conflict(
    meeting: Dict,
    absent_participant: Dict,
    reason: str,
    all_participants: list[Dict],
) -> Dict:
    """
    Main conflict resolution pipeline.
    Decides whether to reschedule based on role weight.
    """
    absent_weight = absent_participant.get("weight", ROLE_WEIGHTS.get(absent_participant.get("role", "employee"), 20))

    # Ask Gemini for intelligent decision
    gemini_decision = await gemini.decide_reschedule(
        meeting_title=meeting.get("title", "Meeting"),
        absent_name=absent_participant.get("name", "Unknown"),
        absent_role=absent_participant.get("role", "employee"),
        absent_weight=absent_weight,
        threshold=RESCHEDULE_THRESHOLD,
        reason=reason,
        meeting_description=meeting.get("description", ""),
    )

    should_reschedule = gemini_decision.get("should_reschedule", absent_weight >= RESCHEDULE_THRESHOLD)

    result = {
        "should_reschedule": should_reschedule,
        "absent_weight": absent_weight,
        "threshold": RESCHEDULE_THRESHOLD,
        "reasoning": gemini_decision.get("reasoning", ""),
        "message_to_team": gemini_decision.get("message_to_team", ""),
        "meeting_type": gemini_decision.get("meeting_type", "unknown"),
        "new_suggested_slot": None,
        "email_subject": "",
        "email_body": "",
    }

    # If reschedule needed, find new time
    if should_reschedule:
        # Look for slots in the next 2 weeks
        date_start = datetime.utcnow() + timedelta(hours=24)
        date_end = date_start + timedelta(days=14)

        new_schedule = await ai_schedule_meeting(
            meeting_title=meeting.get("title", "Rescheduled Meeting"),
            duration_minutes=meeting.get("duration_minutes", 60),
            participants=all_participants,
            date_range_start=date_start,
            date_range_end=date_end,
            timezone=meeting.get("timezone", "Asia/Singapore"),
            preferences="Reschedule - find earliest suitable slot",
        )

        if new_schedule.get("success") and new_schedule.get("recommended_slot"):
            result["new_suggested_slot"] = new_schedule["recommended_slot"]

        # Generate email
        new_time = result["new_suggested_slot"]["start"] if result["new_suggested_slot"] else "TBD"
        email = await gemini.generate_meeting_email(
            email_type="reschedule",
            meeting_title=meeting.get("title", "Meeting"),
            meeting_time=new_time,
            organizer_name=meeting.get("organizer_name", "Organizer"),
            recipient_name="Team",
            extra_info=f"Rescheduled because {absent_participant.get('name')} ({absent_participant.get('role')}) is unavailable: {reason}",
        )
        result["email_subject"] = email.get("subject", "")
        result["email_body"] = email.get("body", "")

    else:
        # Generate absent notice email
        meeting_time = meeting.get("start_time", "scheduled time")
        if isinstance(meeting_time, datetime):
            meeting_time = meeting_time.strftime("%A, %B %d at %I:%M %p")

        email = await gemini.generate_meeting_email(
            email_type="absent_notice",
            meeting_title=meeting.get("title", "Meeting"),
            meeting_time=str(meeting_time),
            organizer_name=meeting.get("organizer_name", "Organizer"),
            recipient_name=absent_participant.get("name", "Team Member"),
            extra_info=f"The meeting will proceed as planned. You will receive the meeting summary afterwards.",
        )
        result["email_subject"] = email.get("subject", "")
        result["email_body"] = email.get("body", "")

    return result
