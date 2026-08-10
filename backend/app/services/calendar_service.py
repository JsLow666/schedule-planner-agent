from googleapiclient.discovery import build
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from datetime import datetime, timedelta
from typing import Optional, List, Dict
import pytz

from app.config import settings


def build_calendar_service(user):
    """Build Google Calendar service from stored user tokens."""
    if not user.google_access_token:
        return None

    creds = Credentials(
        token=user.google_access_token,
        refresh_token=user.google_refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
    )

    # Refresh if expired
    if creds.expired and creds.valid is False:
        try:
            creds.refresh(Request())
        except Exception as e:
            print(f"[Calendar] Token refresh failed: {e}")
            return None

    return build("calendar", "v3", credentials=creds)


async def get_user_busy_slots(
    user,
    date_range_start: datetime,
    date_range_end: datetime,
    timezone: str = "Asia/Singapore",
) -> List[Dict]:
    """Fetch busy time slots from Google Calendar FreeBusy API."""
    service = build_calendar_service(user)
    if not service:
        return []

    try:
        tz = pytz.timezone(timezone)
        if date_range_start.tzinfo is None:
            date_range_start = tz.localize(date_range_start)
        if date_range_end.tzinfo is None:
            date_range_end = tz.localize(date_range_end)

        body = {
            "timeMin": date_range_start.isoformat(),
            "timeMax": date_range_end.isoformat(),
            "timeZone": timezone,
            "items": [{"id": user.google_calendar_id or "primary"}],
        }

        result = service.freebusy().query(body=body).execute()
        calendars = result.get("calendars", {})
        calendar_id = user.google_calendar_id or "primary"
        busy_periods = calendars.get(calendar_id, {}).get("busy", [])

        return [{"start": b["start"], "end": b["end"]} for b in busy_periods]

    except Exception as e:
        print(f"[Calendar] get_user_busy_slots error: {e}")
        return []


async def create_calendar_event(
    user,
    title: str,
    start_time: datetime,
    end_time: datetime,
    description: str = "",
    attendee_emails: List[str] = [],
    timezone: str = "Asia/Singapore",
) -> Optional[Dict]:
    """Create a Google Calendar event and return event details."""
    service = build_calendar_service(user)
    if not service:
        return None

    try:
        if start_time.tzinfo is None:
            tz = pytz.timezone(timezone)
            start_time = tz.localize(start_time)
            end_time = tz.localize(end_time)

        event_body = {
            "summary": title,
            "description": description,
            "start": {
                "dateTime": start_time.isoformat(),
                "timeZone": timezone,
            },
            "end": {
                "dateTime": end_time.isoformat(),
                "timeZone": timezone,
            },
            "attendees": [{"email": e} for e in attendee_emails if e],
            "conferenceData": {
                "createRequest": {
                    "requestId": f"meet-{start_time.timestamp()}",
                    "conferenceSolutionKey": {"type": "hangoutsMeet"},
                }
            },
            "reminders": {
                "useDefault": False,
                "overrides": [
                    {"method": "email", "minutes": 24 * 60},
                    {"method": "popup", "minutes": 30},
                ],
            },
        }

        created_event = service.events().insert(
            calendarId="primary",
            body=event_body,
            conferenceDataVersion=1,
            sendUpdates="all",
        ).execute()

        return {
            "event_id": created_event.get("id"),
            "html_link": created_event.get("htmlLink"),
            "meet_link": created_event.get("conferenceData", {})
                         .get("entryPoints", [{}])[0].get("uri"),
        }

    except Exception as e:
        print(f"[Calendar] create_calendar_event error: {e}")
        return None


async def update_calendar_event(
    user,
    event_id: str,
    start_time: datetime,
    end_time: datetime,
    timezone: str = "Asia/Singapore",
) -> bool:
    """Update an existing calendar event's time."""
    service = build_calendar_service(user)
    if not service:
        return False

    try:
        event = service.events().get(calendarId="primary", eventId=event_id).execute()
        tz = pytz.timezone(timezone)
        if start_time.tzinfo is None:
            start_time = tz.localize(start_time)
            end_time = tz.localize(end_time)

        event["start"]["dateTime"] = start_time.isoformat()
        event["end"]["dateTime"] = end_time.isoformat()

        service.events().update(
            calendarId="primary",
            eventId=event_id,
            body=event,
            sendUpdates="all",
        ).execute()
        return True

    except Exception as e:
        print(f"[Calendar] update_calendar_event error: {e}")
        return False


async def delete_calendar_event(user, event_id: str) -> bool:
    """Delete a calendar event."""
    service = build_calendar_service(user)
    if not service:
        return False

    try:
        service.events().delete(
            calendarId="primary",
            eventId=event_id,
            sendUpdates="all",
        ).execute()
        return True
    except Exception as e:
        print(f"[Calendar] delete_calendar_event error: {e}")
        return False
