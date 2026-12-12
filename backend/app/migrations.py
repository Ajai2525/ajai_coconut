"""Idempotent schema migrations for CocoSmart PostgreSQL and SQLite databases."""
from sqlalchemy import inspect, text
from .extensions import db


def _add_column_if_missing(table_name: str, column_name: str, column_ddl: str):
    conn = db.session.connection()
    inspector = inspect(conn)
    if not inspector.has_table(table_name):
        return
        
    cols = {c["name"] for c in inspector.get_columns(table_name)}
    if column_name not in cols:
        db.session.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_ddl}"))
        db.session.commit()


def run_migrations():
    """Ensure new columns and tables exist without destroying existing business records."""
    db.create_all()

    # Batch traceability links on stock_movements and trips
    _add_column_if_missing("stock_movements", "batch_id", "INTEGER REFERENCES batches(id)")
    _add_column_if_missing("trips", "batch_id", "INTEGER REFERENCES batches(id)")

    # Stage 2 columns: supplier lead times, credit terms, due dates, fuel liters
    _add_column_if_missing("parties", "credit_days", "INTEGER NOT NULL DEFAULT 15")
    _add_column_if_missing("product_stocks", "lead_time_days", "INTEGER NOT NULL DEFAULT 3")
    _add_column_if_missing("product_stocks", "preferred_supplier_id", "INTEGER REFERENCES parties(id)")
    _add_column_if_missing("coconut_transactions", "due_date", "DATE")
    _add_column_if_missing("copra_transactions", "due_date", "DATE")
    _add_column_if_missing("trips", "fuel_liters", "NUMERIC(10, 2)")

    # Stage 3 columns: visible-defect image classification on quality_analyses
    _add_column_if_missing("quality_analyses", "defect_class", "VARCHAR(48) NOT NULL DEFAULT 'healthy_intact'")
    _add_column_if_missing("quality_analyses", "defect_confidence_percent", "DOUBLE PRECISION NOT NULL DEFAULT 0.0")
    _add_column_if_missing("quality_analyses", "class_probabilities_json", "TEXT")

    # Backfill stock_movements.batch_id from linked purchase/sale transactions when missing
    db.session.execute(text("""
        UPDATE stock_movements sm
        SET batch_id = ct.batch_id
        FROM coconut_transactions ct
        WHERE sm.batch_id IS NULL
          AND sm.reference_type IN ('coconut_purchase', 'coconut_sale')
          AND sm.reference_id = ct.id
          AND ct.batch_id IS NOT NULL
    """)) if db.engine.dialect.name == "postgresql" else None

    db.session.execute(text("""
        UPDATE stock_movements sm
        SET batch_id = cp.batch_id
        FROM copra_transactions cp
        WHERE sm.batch_id IS NULL
          AND sm.reference_type IN ('copra_purchase', 'copra_sale')
          AND sm.reference_id = cp.id
          AND cp.batch_id IS NOT NULL
    """)) if db.engine.dialect.name == "postgresql" else None

    db.session.commit()
