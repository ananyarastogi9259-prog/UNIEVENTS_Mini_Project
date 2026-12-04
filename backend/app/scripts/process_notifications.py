"""Run due preference-aware in-app notifications from a scheduler."""
from app.db import get_system_session
from app.ml.notifications.service import queue_due_reminders

def main():
    with get_system_session() as db:
        print(f"Created {queue_due_reminders(db)} in-app notifications")

if __name__ == "__main__":
    main()
