"""
InvestiAI - Data Models
Thin wrappers around raw SQL queries for each table.
"""

from database import get_db
from datetime import datetime


# ── User ──────────────────────────────────────────────────────────────────

def get_user_by_username(username: str):
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    db.close()
    return user


def get_user_by_id(user_id: int):
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    db.close()
    return user


def update_last_login(user_id: int):
    db = get_db()
    db.execute("UPDATE users SET last_login = ? WHERE id = ?",
               (datetime.now().strftime('%Y-%m-%d %H:%M:%S'), user_id))
    db.commit()
    db.close()


def get_all_users():
    db = get_db()
    users = db.execute("SELECT * FROM users ORDER BY created_at DESC").fetchall()
    db.close()
    return users


# ── Cases ─────────────────────────────────────────────────────────────────

def get_all_cases():
    db = get_db()
    rows = db.execute("""
        SELECT c.*, u.full_name as officer_name
        FROM cases c
        LEFT JOIN users u ON c.assigned_officer_id = u.id
        ORDER BY c.reported_on DESC
    """).fetchall()
    db.close()
    return rows


def get_case_by_id(case_id: int):
    db = get_db()
    row = db.execute("""
        SELECT c.*, u.full_name as officer_name, u.rank as officer_rank
        FROM cases c
        LEFT JOIN users u ON c.assigned_officer_id = u.id
        WHERE c.id = ?
    """, (case_id,)).fetchone()
    db.close()
    return row


def get_case_by_fir(fir: str):
    db = get_db()
    row = db.execute("SELECT * FROM cases WHERE case_id = ?", (fir,)).fetchone()
    db.close()
    return row


def create_case(data: dict) -> int:
    db = get_db()
    cursor = db.execute("""
        INSERT INTO cases (case_id, title, crime_type, status, priority, location, description,
                           reported_on, assigned_officer_id, assigned_team)
        VALUES (:case_id, :title, :crime_type, :status, :priority, :location, :description,
                :reported_on, :assigned_officer_id, :assigned_team)
    """, data)
    new_id = cursor.lastrowid
    db.commit()
    db.close()
    return new_id


def update_case(case_id: int, data: dict):
    data['id'] = case_id
    data['updated_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    db = get_db()
    db.execute("""
        UPDATE cases SET title=:title, crime_type=:crime_type, status=:status,
        priority=:priority, location=:location, description=:description,
        assigned_team=:assigned_team, updated_at=:updated_at
        WHERE id=:id
    """, data)
    db.commit()
    db.close()


def get_case_stats(case_db_id: int) -> dict:
    db = get_db()
    evidence_count = db.execute(
        "SELECT COUNT(*) FROM evidence WHERE case_id = ?", (case_db_id,)).fetchone()[0]
    suspect_count  = db.execute(
        "SELECT COUNT(*) FROM suspects WHERE case_id = ?", (case_db_id,)).fetchone()[0]
    linked_count   = db.execute(
        "SELECT COUNT(*) FROM linked_cases WHERE case_id_1 = ? OR case_id_2 = ?",
        (case_db_id, case_db_id)).fetchone()[0]
    case_row = db.execute(
        "SELECT reported_on FROM cases WHERE id = ?", (case_db_id,)).fetchone()
    db.close()

    days_active = 0
    if case_row:
        try:
            reported = datetime.strptime(case_row['reported_on'], '%Y-%m-%d %H:%M:%S')
            days_active = (datetime.now() - reported).days
        except Exception:
            days_active = 7

    return {
        'evidence_count': evidence_count,
        'suspect_count':  suspect_count,
        'linked_count':   linked_count,
        'days_active':    days_active
    }


# ── Evidence ──────────────────────────────────────────────────────────────

def get_evidence_for_case(case_id: int):
    db = get_db()
    rows = db.execute("""
        SELECT e.*, u.full_name as uploader_name
        FROM evidence e
        LEFT JOIN users u ON e.uploaded_by = u.id
        WHERE e.case_id = ?
        ORDER BY e.upload_date DESC
    """, (case_id,)).fetchall()
    db.close()
    return rows


def add_evidence(data: dict) -> int:
    db = get_db()
    cursor = db.execute("""
        INSERT INTO evidence (case_id, filename, original_name, file_type, file_size,
                              sha256_hash, uploaded_by, notes)
        VALUES (:case_id, :filename, :original_name, :file_type, :file_size,
                :sha256_hash, :uploaded_by, :notes)
    """, data)
    new_id = cursor.lastrowid
    db.commit()
    db.close()
    return new_id


# ── Suspects ──────────────────────────────────────────────────────────────

def get_suspects_for_case(case_id: int):
    db = get_db()
    rows = db.execute(
        "SELECT * FROM suspects WHERE case_id = ? ORDER BY created_at DESC", (case_id,)
    ).fetchall()
    db.close()
    return rows


def add_suspect(data: dict) -> int:
    db = get_db()
    cursor = db.execute("""
        INSERT INTO suspects (case_id, name, alias, phone, email, bank_account, address, notes, risk_level)
        VALUES (:case_id, :name, :alias, :phone, :email, :bank_account, :address, :notes, :risk_level)
    """, data)
    new_id = cursor.lastrowid
    db.commit()
    db.close()
    return new_id


# ── Linked Cases ──────────────────────────────────────────────────────────

def get_linked_cases(case_db_id: int):
    db = get_db()
    rows = db.execute("""
        SELECT lc.*, 
               c1.case_id as fir_1, c1.title as title_1, c1.status as status_1,
               c2.case_id as fir_2, c2.title as title_2, c2.status as status_2,
               u.full_name as linked_by_name
        FROM linked_cases lc
        JOIN cases c1 ON lc.case_id_1 = c1.id
        JOIN cases c2 ON lc.case_id_2 = c2.id
        LEFT JOIN users u ON lc.linked_by = u.id
        WHERE lc.case_id_1 = ? OR lc.case_id_2 = ?
    """, (case_db_id, case_db_id)).fetchall()
    db.close()
    return rows


# ── Audit Logs ────────────────────────────────────────────────────────────

def add_audit_log(data: dict):
    db = get_db()
    db.execute("""
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
        VALUES (:user_id, :action, :entity_type, :entity_id, :details, :ip_address)
    """, data)
    db.commit()
    db.close()


def get_audit_logs(limit: int = 100):
    db = get_db()
    rows = db.execute("""
        SELECT al.*, u.full_name, u.username
        FROM audit_logs al
        LEFT JOIN users u ON al.user_id = u.id
        ORDER BY al.timestamp DESC
        LIMIT ?
    """, (limit,)).fetchall()
    db.close()
    return rows


# ── Officer Activity ──────────────────────────────────────────────────────

def add_officer_activity(data: dict):
    db = get_db()
    db.execute("""
        INSERT INTO officer_activity (user_id, activity, description, case_id)
        VALUES (:user_id, :activity, :description, :case_id)
    """, data)
    db.commit()
    db.close()


def get_officer_activity(user_id: int, limit: int = 20):
    db = get_db()
    rows = db.execute("""
        SELECT oa.*, c.case_id as fir_no
        FROM officer_activity oa
        LEFT JOIN cases c ON oa.case_id = c.id
        WHERE oa.user_id = ?
        ORDER BY oa.timestamp DESC
        LIMIT ?
    """, (user_id, limit)).fetchall()
    db.close()
    return rows


# ── AI Reports ────────────────────────────────────────────────────────────

def save_ai_report(data: dict) -> int:
    db = get_db()
    cursor = db.execute("""
        INSERT INTO ai_reports (case_id, report_type, content, generated_by)
        VALUES (:case_id, :report_type, :content, :generated_by)
    """, data)
    new_id = cursor.lastrowid
    db.commit()
    db.close()
    return new_id


def get_ai_reports_for_case(case_id: int):
    db = get_db()
    rows = db.execute("""
        SELECT ar.*, u.full_name as officer_name
        FROM ai_reports ar
        LEFT JOIN users u ON ar.generated_by = u.id
        WHERE ar.case_id = ?
        ORDER BY ar.generated_at DESC
    """, (case_id,)).fetchall()
    db.close()
    return rows
