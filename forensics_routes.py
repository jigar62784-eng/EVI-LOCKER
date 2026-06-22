"""
InvestiAI — Digital Forensics Lab Routes
Drop-in blueprint that plugs into the existing app.py.
Register with: app.register_blueprint(forensics_bp)
"""

from flask import Blueprint, render_template, request, jsonify, session
from models import get_case_by_fir, get_case_by_id, get_case_stats, get_evidence_for_case, get_suspects_for_case
from ai_engine import analyze_case, generate_investigation_report
from security import login_required, get_client_ip
from models import add_audit_log, add_officer_activity

forensics_bp = Blueprint('forensics', __name__)


# ── Main Forensics Lab page ───────────────────────────────────────────────

@forensics_bp.route('/forensics')
@login_required
def forensics_lab():
    """Digital Forensics Lab — main entry point."""
    featured = get_case_by_fir('FIR-2025-1024')
    cases    = []  # sidebar needs this
    try:
        from models import get_all_cases
        cases = get_all_cases()
    except Exception:
        pass

    add_audit_log({
        'user_id':     session.get('user_id'),
        'action':      'FORENSICS_LAB_ACCESS',
        'entity_type': 'module',
        'entity_id':   None,
        'details':     'Officer accessed Digital Forensics Lab.',
        'ip_address':  get_client_ip(request),
    })
    return render_template('forensics.html',
                           featured=featured,
                           cases=cases)


# ── API: AI Analysis (reuse existing engine) ──────────────────────────────

@forensics_bp.route('/api/forensics/analyze', methods=['POST'])
@login_required
def forensics_analyze():
    """Run AI analysis for the forensics lab panel."""
    data       = request.json or {}
    case_db_id = data.get('case_db_id')

    case = get_case_by_id(case_db_id) if case_db_id else get_case_by_fir('FIR-2025-1024')
    if not case:
        return jsonify({'error': 'Case not found'}), 404

    stats    = get_case_stats(case['id'])
    case_dict = dict(case)
    case_dict.update(stats)

    result = analyze_case(case_dict)

    add_audit_log({
        'user_id':     session.get('user_id'),
        'action':      'FORENSICS_AI_ANALYSIS',
        'entity_type': 'case',
        'entity_id':   case['id'],
        'details':     f"Forensics AI analysis run on {case['case_id']}",
        'ip_address':  get_client_ip(request),
    })
    return jsonify({'success': True, 'result': result})


# ── API: Generate forensic report ─────────────────────────────────────────

@forensics_bp.route('/api/forensics/report', methods=['POST'])
@login_required
def forensics_report():
    """Generate a full forensic investigation report via AI."""
    data       = request.json or {}
    case_db_id = data.get('case_db_id')

    case = get_case_by_id(case_db_id) if case_db_id else get_case_by_fir('FIR-2025-1024')
    if not case:
        return jsonify({'error': 'Case not found'}), 404

    evidence_list = [dict(e) for e in get_evidence_for_case(case['id'])]
    suspect_list  = [dict(s) for s in get_suspects_for_case(case['id'])]

    report = generate_investigation_report(dict(case), evidence_list, suspect_list)

    add_officer_activity({
        'user_id':     session.get('user_id'),
        'activity':    'Forensic Report Generated',
        'description': f"Forensic report generated for {case['case_id']}",
        'case_id':     case['id'],
    })
    return jsonify({'success': True, 'report': report})


# ── API: Evidence metadata stub ───────────────────────────────────────────

@forensics_bp.route('/api/forensics/metadata', methods=['POST'])
@login_required
def forensics_metadata():
    """Return simulated metadata for a given evidence type."""
    data    = request.json or {}
    ev_type = data.get('type', 'Image')

    metadata_map = {
        'Image': {
            'Device Name':    'Xiaomi Redmi Note 12',
            'Camera Model':   'IMX766 64MP',
            'Capture Date':   '2025-05-19 14:32:07',
            'GPS Coordinates':'26.8467°N 80.9462°E (Lucknow, UP)',
            'Resolution':     '4000 × 3000 px',
            'Software':       'MIUI Camera 4.1',
            'ISO':            '200',
            'Shutter Speed':  '1/120s',
        },
        'Video': {
            'Duration':    '02:14:38',
            'Frame Rate':  '30 fps',
            'Codec':       'H.264 / AVC',
            'Resolution':  '1920 × 1080',
            'Bitrate':     '8.5 Mbps',
            'Timestamp':   '2025-05-20 09:15:00',
            'Camera':      'Hikvision DS-2CD2385G1-I',
            'File Size':   '1.1 GB',
        },
        'Audio': {
            'Duration':     '00:07:42',
            'Sample Rate':  '44100 Hz',
            'Bit Depth':    '16-bit',
            'Channels':     'Stereo',
            'Codec':        'AAC-LC',
            'Recorded':     '2025-05-19 21:05:33',
            'Device':       'Samsung Galaxy S23',
            'App Source':   'Phone Call Recorder Pro',
        },
        'Document': {
            'Author':        'Rajesh Kumar Sharma',
            'Created':       '2025-05-15 10:22:00',
            'Modified':      '2025-05-18 16:45:00',
            'Software':      'Microsoft Word 365',
            'Pages':         '12',
            'Company':       'IndusInd Bank Ltd.',
            'Revision':      '4',
            'File Size':     '284 KB',
        },
    }
    return jsonify({'success': True, 'metadata': metadata_map.get(ev_type, {})})
