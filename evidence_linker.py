"""
InvestiAI - Evidence Linker
Finds similarities between cases based on crime type, location, suspects, and evidence patterns.
"""

from database import get_db


def compute_match_score(case_a: dict, case_b: dict) -> float:
    """
    Compute a similarity score (0–1) between two cases based on heuristics.
    """
    score = 0.0

    # Crime type match
    if case_a.get('crime_type') == case_b.get('crime_type'):
        score += 0.40

    # Location proximity (state-level match)
    loc_a = (case_a.get('location') or '').split(',')[-1].strip().lower()
    loc_b = (case_b.get('location') or '').split(',')[-1].strip().lower()
    if loc_a and loc_b and loc_a == loc_b:
        score += 0.25

    # Description keyword overlap
    desc_a = set((case_a.get('description') or '').lower().split())
    desc_b = set((case_b.get('description') or '').lower().split())
    if desc_a and desc_b:
        overlap = len(desc_a & desc_b) / max(len(desc_a | desc_b), 1)
        score += overlap * 0.35

    return round(min(score, 1.0), 2)


def find_linked_cases(target_case_id: int, threshold: float = 0.40) -> list:
    """
    Compare a case against all other cases and return those above the threshold.
    Returns list of dicts: {case_id, case_fir, title, score, status}
    """
    db = get_db()
    target = db.execute("SELECT * FROM cases WHERE id = ?", (target_case_id,)).fetchone()
    if not target:
        db.close()
        return []

    all_cases = db.execute(
        "SELECT * FROM cases WHERE id != ?", (target_case_id,)
    ).fetchall()
    db.close()

    results = []
    for case in all_cases:
        score = compute_match_score(dict(target), dict(case))
        if score >= threshold:
            results.append({
                'case_db_id': case['id'],
                'case_fir':   case['case_id'],
                'title':      case['title'],
                'score':      score,
                'status':     case['status'],
                'crime_type': case['crime_type'],
                'location':   case['location'],
            })

    results.sort(key=lambda x: x['score'], reverse=True)
    return results


def auto_link_cases(target_case_id: int, linked_by_user_id: int, threshold: float = 0.50):
    """
    Automatically create linked_cases entries for high-confidence matches.
    """
    from models import get_linked_cases, add_audit_log
    candidates = find_linked_cases(target_case_id, threshold)

    db = get_db()
    existing = db.execute("""
        SELECT case_id_1, case_id_2 FROM linked_cases
        WHERE case_id_1 = ? OR case_id_2 = ?
    """, (target_case_id, target_case_id)).fetchall()
    db.close()

    linked_ids = set()
    for row in existing:
        linked_ids.add(row['case_id_1'])
        linked_ids.add(row['case_id_2'])

    newly_linked = []
    db = get_db()
    for candidate in candidates:
        other_id = candidate['case_db_id']
        if other_id not in linked_ids:
            db.execute("""
                INSERT INTO linked_cases (case_id_1, case_id_2, match_score, link_reason, linked_by)
                VALUES (?, ?, ?, ?, ?)
            """, (
                target_case_id,
                other_id,
                candidate['score'],
                f"Auto-linked: {int(candidate['score'] * 100)}% similarity",
                linked_by_user_id
            ))
            newly_linked.append(candidate)

    db.commit()
    db.close()
    return newly_linked
