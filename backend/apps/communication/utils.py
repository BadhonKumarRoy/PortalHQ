# ===== FILE EXPLANATION =====
# Utility functions for dispatching in-app system notifications.
# Called across apps (tickets, approvals, projects, etc.) to keep users updated in real time.

def notify_user(recipient, title, message):
    """
    Safely creates a Notification record for a single user.
    Fails silently so notification errors never crash the main transaction.
    """
    if not recipient:
        return None
    try:
        from apps.communication.models import Notification
        return Notification.objects.create(
            recipient=recipient,
            title=title.strip(),
            message=message.strip(),
            is_read=False
        )
    except Exception as e:
        print(f"[Notification Error] Failed to notify {recipient}: {e}")
        return None


def notify_multiple_users(recipients, title, message):
    """
    Dispatches notifications to multiple users at once (e.g. all admins or team members).
    """
    created = []
    for user in recipients:
        if user:
            n = notify_user(user, title, message)
            if n:
                created.append(n)
    return created
