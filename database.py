"""
InvestiAI - Database Initialization Module
Handles SQLite database creation and schema setup.
"""

import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), 'database', 'investiai.db')


def get_db():
    """Get a database connection with row factory."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Initialize the database with all required tables and seed data."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = get_db()
    cursor = conn.cursor()

    # ── Users ──────────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            username    TEXT    NOT NULL UNIQUE,
            password    TEXT    NOT NULL,
            full_name   TEXT    NOT NULL,
            rank        TEXT    NOT NULL DEFAULT 'Officer',
            department  TEXT    NOT NULL DEFAULT 'General',
            role        TEXT    NOT NULL DEFAULT 'officer',
            email       TEXT,
            badge_no    TEXT,
            is_active   INTEGER NOT NULL DEFAULT 1,
            created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
            last_login  TEXT
        )
    """)

    # ── Cases ──────────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS cases (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            case_id         TEXT    NOT NULL UNIQUE,
            title           TEXT    NOT NULL,
            crime_type      TEXT    NOT NULL,
            status          TEXT    NOT NULL DEFAULT 'Open',
            priority        TEXT    NOT NULL DEFAULT 'Medium',
            location        TEXT,
            description     TEXT,
            reported_on     TEXT    NOT NULL DEFAULT (datetime('now')),
            assigned_officer_id INTEGER REFERENCES users(id),
            assigned_team   TEXT,
            created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
            updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # ── Evidence ───────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS evidence (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            case_id         INTEGER NOT NULL REFERENCES cases(id),
            filename        TEXT    NOT NULL,
            original_name   TEXT    NOT NULL,
            file_type       TEXT    NOT NULL,
            file_size       INTEGER,
            sha256_hash     TEXT,
            upload_date     TEXT    NOT NULL DEFAULT (datetime('now')),
            uploaded_by     INTEGER REFERENCES users(id),
            is_analyzed     INTEGER NOT NULL DEFAULT 0,
            verification_status TEXT NOT NULL DEFAULT 'Pending',
            chain_of_custody TEXT,
            notes           TEXT
        )
    """)

    # ── Suspects ───────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS suspects (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            case_id     INTEGER NOT NULL REFERENCES cases(id),
            name        TEXT    NOT NULL,
            alias       TEXT,
            phone       TEXT,
            email       TEXT,
            bank_account TEXT,
            address     TEXT,
            notes       TEXT,
            risk_level  TEXT    NOT NULL DEFAULT 'Medium',
            created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # ── Linked Cases ───────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS linked_cases (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            case_id_1       INTEGER NOT NULL REFERENCES cases(id),
            case_id_2       INTEGER NOT NULL REFERENCES cases(id),
            match_score     REAL    NOT NULL DEFAULT 0.0,
            link_reason     TEXT,
            linked_by       INTEGER REFERENCES users(id),
            linked_at       TEXT    NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # ── AI Reports ─────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ai_reports (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            case_id     INTEGER NOT NULL REFERENCES cases(id),
            report_type TEXT    NOT NULL,
            content     TEXT    NOT NULL,
            generated_by INTEGER REFERENCES users(id),
            generated_at TEXT   NOT NULL DEFAULT (datetime('now')),
            model_version TEXT  NOT NULL DEFAULT 'InvestiAI-v1.0'
        )
    """)

    # ── Audit Logs ─────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER REFERENCES users(id),
            action      TEXT    NOT NULL,
            entity_type TEXT,
            entity_id   INTEGER,
            details     TEXT,
            ip_address  TEXT,
            timestamp   TEXT    NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # ── Officer Activity ───────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS officer_activity (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER NOT NULL REFERENCES users(id),
            activity    TEXT    NOT NULL,
            description TEXT,
            case_id     INTEGER REFERENCES cases(id),
            timestamp   TEXT    NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # ── Seed: Default Admin User ───────────────────────────────────────────
    cursor.execute("SELECT id FROM users WHERE username = 'arjun.singh'")
    if not cursor.fetchone():
        from werkzeug.security import generate_password_hash
        cursor.execute("""
            INSERT INTO users (username, password, full_name, rank, department, role, email, badge_no)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            'arjun.singh',
            generate_password_hash('Admin@123'),
            'Inspector Arjun Singh',
            'Inspector',
            'Cyber Crime Unit',
            'admin',
            'arjun.singh@cybercrime.gov.in',
            'CCU-2025-001'
        ))

    # ── Seed: Demo Case ────────────────────────────────────────────────────
    cursor.execute("SELECT id FROM cases WHERE case_id = 'FIR-2025-1024'")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO cases (case_id, title, crime_type, status, priority, location, description, reported_on, assigned_team)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            'FIR-2025-1024',
            'Cyber Fraud & Financial Theft - Lucknow',
            'Cyber Fraud & Financial Theft',
            'Under Investigation',
            'High',
            'Lucknow, Uttar Pradesh',
            'Large-scale cyber fraud involving phishing attacks and unauthorized bank transfers targeting multiple victims across UP.',
            '2025-05-18 20:30:00',
            'Cyber Crime Unit - 2'
        ))

    conn.commit()
    conn.close()
