from googleapiclient.discovery import build
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
import base64
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

from app.config import settings


def build_gmail_service(user):
    if not user.google_access_token:
        return None
    creds = Credentials(
        token=user.google_access_token,
        refresh_token=user.google_refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
    )
    if creds.expired and not creds.valid:
        try:
            creds.refresh(Request())
        except Exception as e:
            print(f"[Gmail] Token refresh failed: {e}")
            return None
    return build("gmail", "v1", credentials=creds)


def _make_raw(sender: str, to: str, subject: str, html: str, text: str = "") -> dict:
    msg = MIMEMultipart("alternative")
    msg["to"] = to
    msg["from"] = sender
    msg["subject"] = subject
    if text:
        msg.attach(MIMEText(text, "plain"))
    msg.attach(MIMEText(html, "html"))
    return {"raw": base64.urlsafe_b64encode(msg.as_bytes()).decode()}


def _wrap_html(content: str) -> str:
    return f"""
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
  <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:20px 24px;">
    <h2 style="color:#fff;margin:0;font-size:18px;">Schedule Planner Agent</h2>
  </div>
  <div style="padding:24px;background:#f8fafc;">{content}</div>
  <div style="padding:12px 24px;background:#f1f5f9;text-align:center;">
    <p style="color:#94a3b8;font-size:11px;margin:0;">Sent by Schedule Planner Agent</p>
  </div>
</div>"""


async def send_email(user, to_email: str, subject: str, body: str, body_html: Optional[str] = None) -> bool:
    service = build_gmail_service(user)
    if not service:
        print(f"[Gmail] No service for {user.email}")
        return False
    try:
        html = body_html or _wrap_html(body.replace("\n", "<br>"))
        raw = _make_raw(user.email, to_email, subject, html, body)
        service.users().messages().send(userId="me", body=raw).execute()
        print(f"[Gmail] Sent to {to_email}: {subject}")
        return True
    except Exception as e:
        print(f"[Gmail] send_email error: {e}")
        return False


async def send_meeting_invite(
    organizer_user,
    recipient_email: str,
    recipient_name: str,
    meeting_title: str,
    meeting_time: str,
    meeting_id: str,
    meet_link: Optional[str] = None,
    description: str = "",
    ai_explanation: str = "",
) -> bool:
    subject = f"[Meeting Invite] {meeting_title} - {meeting_time}"
    meet_html = ""
    if meet_link:
        meet_html = f'<p><a href="{meet_link}" style="background:#6366f1;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Join Google Meet</a></p>'

    ai_html = ""
    if ai_explanation:
        ai_html = f'<div style="background:#ede9fe;border-left:4px solid #8b5cf6;padding:12px;border-radius:4px;margin:16px 0;"><strong>AI Scheduling Note:</strong><br>{ai_explanation}</div>'

    html_content = f"""
<p>Hi {recipient_name},</p>
<p>You have been invited to the following meeting:</p>
<div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
  <h3 style="margin:0 0 8px 0;color:#1e293b;">{meeting_title}</h3>
  <p style="margin:4px 0;color:#64748b;">Time: <strong>{meeting_time}</strong></p>
  {f'<p style="margin:4px 0;color:#64748b;">{description}</p>' if description else ''}
</div>
{ai_html}
{meet_html}
<p>Best regards,<br><strong>{organizer_user.name}</strong></p>"""

    return await send_email(
        organizer_user, recipient_email, subject,
        body=f"You are invited to {meeting_title} at {meeting_time}.",
        body_html=_wrap_html(html_content),
    )


async def send_reschedule_notice(
    organizer_user,
    recipient_email: str,
    recipient_name: str,
    meeting_title: str,
    old_time: str,
    new_time: str,
    reason: str,
) -> bool:
    subject = f"[Meeting Rescheduled] {meeting_title}"
    html_content = f"""
<p>Hi {recipient_name},</p>
<p>The following meeting has been <strong style="color:#f59e0b;">rescheduled</strong> by the AI Scheduling Agent:</p>
<div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
  <h3 style="margin:0 0 8px 0;color:#1e293b;">{meeting_title}</h3>
  <p style="margin:4px 0;color:#ef4444;">Old time: <s>{old_time}</s></p>
  <p style="margin:4px 0;color:#10b981;">New time: <strong>{new_time}</strong></p>
</div>
<div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:12px;border-radius:4px;">
  <strong>Reason:</strong> {reason}
</div>
<p>Please update your calendar accordingly.</p>
<p>Best regards,<br><strong>Schedule Planner Agent</strong></p>"""

    return await send_email(
        organizer_user, recipient_email, subject,
        body=f"Meeting {meeting_title} rescheduled from {old_time} to {new_time}. Reason: {reason}",
        body_html=_wrap_html(html_content),
    )


async def send_absent_notice(
    organizer_user,
    absent_email: str,
    absent_name: str,
    meeting_title: str,
    meeting_time: str,
    reason_for_absence: str,
) -> bool:
    subject = f"[Meeting Proceeds] {meeting_title} will continue as scheduled"
    html_content = f"""
<p>Hi {absent_name},</p>
<p>We received your notification that you are unable to attend:</p>
<div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
  <h3 style="margin:0 0 8px 0;color:#1e293b;">{meeting_title}</h3>
  <p style="margin:4px 0;color:#64748b;">Time: <strong>{meeting_time}</strong></p>
  <p style="margin:4px 0;color:#64748b;">Your reason: {reason_for_absence}</p>
</div>
<div style="background:#dcfce7;border-left:4px solid #16a34a;padding:12px;border-radius:4px;">
  The meeting will <strong>proceed as scheduled</strong>. You will receive the meeting summary and action items afterwards.
</div>
<p>Best regards,<br><strong>Schedule Planner Agent</strong></p>"""

    return await send_email(
        organizer_user, absent_email, subject,
        body=f"The meeting {meeting_title} will proceed without you. You will receive the summary.",
        body_html=_wrap_html(html_content),
    )
