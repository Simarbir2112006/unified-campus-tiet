import logging

from sqlmodel import Session

from app.models.booking import Appointment, Notification
from app.models.user import User

logger = logging.getLogger("app.notifications")


class EmailNotifier:
    def send(self, to: str, subject: str, body: str) -> None:
        raise NotImplementedError


class LoggingEmailNotifier(EmailNotifier):
    """Stub: logs the would-be email instead of sending one. Swap the
    instance below for a real implementation when email sending lands."""

    def send(self, to: str, subject: str, body: str) -> None:
        # Never the body: set-password emails carry a live token.
        logger.info("EMAIL STUB to=%s subject=%r body_chars=%d", to, subject, len(body))


email_notifier: EmailNotifier = LoggingEmailNotifier()


def notify(session: Session, user: User, appointment: Appointment, message: str) -> None:
    """In-app notification (drives the navbar badge) plus a stubbed email."""
    notification = Notification(user_id=user.id, appointment_id=appointment.id, message=message)
    session.add(notification)
    session.commit()
    email_notifier.send(user.email, "Appointment update", message)
