import google.generativeai as genai
from app.config import settings
import json
import re

genai.configure(api_key=settings.GEMINI_API_KEY)


class GeminiAssistant:
    def __init__(self):
        self.model = genai.GenerativeModel(settings.GEMINI_MODEL)

    def _safe_json(self, text: str) -> dict | list | None:
        """Extract JSON from Gemini response, handling markdown code blocks."""
        text = text.strip()
        # strip ```json ... ``` or ``` ... ```
        match = re.search(r"```(?:json)?\s*([\s\S]+?)\s*```", text)
        if match:
            text = match.group(1)
        try:
            return json.loads(text)
        except Exception:
            return None

    # ── 1. Find best meeting time ────────────────────────────────────────────

    async def analyze_best_meeting_time(
        self,
        meeting_title: str,
        duration_minutes: int,
        candidate_slots: list[dict],
        participants_info: list[dict],
        preferences: str = "",
    ) -> dict:
        """Ask Gemini to pick the best slot and explain why."""

        slots_text = "\n".join(
            f"- Slot {i+1}: {s['start']} → {s['end']}  (available: {', '.join(s['available_participants'])}; busy: {', '.join(s.get('busy_participants', []))})"
            for i, s in enumerate(candidate_slots[:6])
        )

        participants_text = "\n".join(
            f"- {p['name']} ({p['role']}, weight={p['weight']})"
            for p in participants_info
        )

        prompt = f"""You are an AI scheduling assistant. Analyze these candidate meeting slots and pick the best one.

Meeting: "{meeting_title}" ({duration_minutes} minutes)
{f'Preferences: {preferences}' if preferences else ''}

Participants:
{participants_text}

Candidate slots (all required participants are available unless noted):
{slots_text}

Rules:
1. Prioritize slots where ALL required/high-weight participants (weight >= 70) are available.
2. Prefer morning slots (9-11am) over afternoon unless preferences say otherwise.
3. Avoid back-to-back meetings (flag if slot is adjacent to another meeting).
4. Give a clear, friendly explanation a human can read.

Respond ONLY with valid JSON (no markdown), like:
{{
  "best_slot_index": 0,
  "score": 95,
  "explanation": "...",
  "alternatives": [1, 2],
  "warnings": []
}}"""

        try:
            response = self.model.generate_content(prompt)
            result = self._safe_json(response.text)
            if result:
                return result
        except Exception as e:
            print(f"[Gemini] analyze_best_meeting_time error: {e}")

        # Fallback: return first slot
        return {
            "best_slot_index": 0,
            "score": 70,
            "explanation": f"Scheduled '{meeting_title}' at the earliest available slot where all participants are free.",
            "alternatives": list(range(1, min(3, len(candidate_slots)))),
            "warnings": [],
        }

    # ── 2. Decide whether to reschedule ──────────────────────────────────────

    async def decide_reschedule(
        self,
        meeting_title: str,
        absent_name: str,
        absent_role: str,
        absent_weight: int,
        threshold: int,
        reason: str,
        meeting_description: str = "",
    ) -> dict:
        """Ask Gemini to decide if the meeting needs rescheduling."""

        prompt = f"""You are an AI meeting coordinator. Decide if a meeting needs rescheduling.

Meeting: "{meeting_title}"
{f'Description: {meeting_description}' if meeting_description else ''}

Absent participant: {absent_name} ({absent_role}, priority weight={absent_weight}/100)
Reason for absence: {reason}
Reschedule threshold: weight >= {threshold}

Decision rules:
- If weight >= {threshold}: strongly consider rescheduling (especially for decision/approval meetings).
- If weight < {threshold}: meeting proceeds, send summary to absent person.
- Also consider: Is this a decision-making meeting that requires this person's approval?

Respond ONLY with valid JSON:
{{
  "should_reschedule": true/false,
  "confidence": 0-100,
  "reasoning": "...",
  "meeting_type": "decision/informational/brainstorm/review",
  "message_to_team": "Short message explaining the decision (1-2 sentences, professional tone)"
}}"""

        try:
            response = self.model.generate_content(prompt)
            result = self._safe_json(response.text)
            if result:
                return result
        except Exception as e:
            print(f"[Gemini] decide_reschedule error: {e}")

        # Fallback: rule-based
        should = absent_weight >= threshold
        return {
            "should_reschedule": should,
            "confidence": 80,
            "reasoning": f"{absent_name} has priority weight {absent_weight}. {'Rescheduling required.' if should else 'Meeting proceeds as planned.'}",
            "meeting_type": "unknown",
            "message_to_team": (
                f"Due to {absent_name}'s unavailability, the meeting will be rescheduled."
                if should
                else f"The meeting will proceed as planned. {absent_name} will receive the meeting summary."
            ),
        }

    # ── 3. Parse natural language scheduling request ──────────────────────────

    async def parse_natural_language_request(
        self, user_input: str, available_members: list[dict]
    ) -> dict:
        """Parse a natural language scheduling request into structured data."""

        members_text = "\n".join(
            f"- id={m['id']}, name={m['name']}, email={m['email']}, role={m['role']}"
            for m in available_members
        )

        prompt = f"""Parse this scheduling request into structured data.

User request: "{user_input}"

Available team members:
{members_text}

Extract:
- meeting title
- participant IDs (match names/roles from the list above)
- duration in minutes (default 60)
- date preferences (e.g., "next week", "this Friday", relative descriptions)
- any special preferences (avoid lunch, morning only, etc.)

Today is Sunday 2026-08-09.

Respond ONLY with valid JSON:
{{
  "title": "...",
  "participant_ids": ["id1", "id2"],
  "duration_minutes": 60,
  "date_preference": "next_week",
  "date_range_start": "2026-08-10T09:00:00",
  "date_range_end": "2026-08-14T18:00:00",
  "preferences": "...",
  "confidence": 0-100
}}"""

        try:
            response = self.model.generate_content(prompt)
            result = self._safe_json(response.text)
            if result:
                return result
        except Exception as e:
            print(f"[Gemini] parse_natural_language_request error: {e}")

        return {
            "title": "Team Meeting",
            "participant_ids": [],
            "duration_minutes": 60,
            "date_preference": "next_week",
            "date_range_start": "2026-08-10T09:00:00",
            "date_range_end": "2026-08-14T18:00:00",
            "preferences": "",
            "confidence": 50,
        }

    # ── 4. Generate email content ─────────────────────────────────────────────

    async def generate_meeting_email(
        self,
        email_type: str,  # invite / reschedule / summary / absent_notice
        meeting_title: str,
        meeting_time: str,
        organizer_name: str,
        recipient_name: str,
        extra_info: str = "",
    ) -> dict:
        """Generate professional email content for meeting notifications."""

        type_descriptions = {
            "invite": "a meeting invitation",
            "reschedule": "a meeting rescheduled notice",
            "summary": "a post-meeting summary",
            "absent_notice": "a notice that the meeting will proceed despite their absence",
        }

        prompt = f"""Write {type_descriptions.get(email_type, 'a meeting email')} in a professional yet friendly tone.

Meeting: "{meeting_title}"
Time: {meeting_time}
Organizer: {organizer_name}
Recipient: {recipient_name}
{f'Additional context: {extra_info}' if extra_info else ''}

Keep it concise (3-5 sentences for body). Include a clear subject line.

Respond ONLY with valid JSON:
{{
  "subject": "...",
  "body": "...",
  "cta": "Accept / Decline"
}}"""

        try:
            response = self.model.generate_content(prompt)
            result = self._safe_json(response.text)
            if result:
                return result
        except Exception as e:
            print(f"[Gemini] generate_meeting_email error: {e}")

        return {
            "subject": f"[Meeting] {meeting_title} - {meeting_time}",
            "body": f"Hi {recipient_name},\n\nYou have been invited to '{meeting_title}' scheduled for {meeting_time}.\n\nPlease confirm your attendance.\n\nBest regards,\n{organizer_name}",
            "cta": "Accept / Decline",
        }

    # ── 5. Generate meeting summary ───────────────────────────────────────────

    async def generate_meeting_summary(
        self, meeting_title: str, notes: str, participants: list[str]
    ) -> dict:
        """Generate AI meeting summary with action items."""

        prompt = f"""Summarize this meeting and extract action items.

Meeting: "{meeting_title}"
Participants: {', '.join(participants)}
Notes/Transcript:
{notes}

Respond ONLY with valid JSON:
{{
  "summary": "2-3 sentence overview",
  "key_decisions": ["decision 1", "decision 2"],
  "action_items": [
    {{"owner": "name", "task": "...", "due": "timeframe"}}
  ],
  "next_meeting_suggested": true/false
}}"""

        try:
            response = self.model.generate_content(prompt)
            result = self._safe_json(response.text)
            if result:
                return result
        except Exception as e:
            print(f"[Gemini] generate_meeting_summary error: {e}")

        return {
            "summary": f"Meeting '{meeting_title}' completed.",
            "key_decisions": [],
            "action_items": [],
            "next_meeting_suggested": False,
        }


gemini = GeminiAssistant()
