"""Run idempotent PostgreSQL migrations and generate today's AI daily summary."""
from app import create_app
from app.services.ai.daily_summary import generate_daily_summary

if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        ds = generate_daily_summary(persist=True)
        print("MIGRATIONS_OK:", ds["summary_date"], "net_profit:", ds["net_profit"])
