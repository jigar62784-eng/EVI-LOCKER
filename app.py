"""
InvestiAI - Main Flask Application
Entry point for the Investigation Intelligence Platform.
"""

import os
import json
from datetime import datetime
from flask import (
    Flask, render_template, request, redirect,
    url_for, session, flash, jsonify, send_from_directory
)
from werkzeug.utils import secure_filename

from database import init_db, get_db
from models import (
    get_user_by_username, get_user_by_id, update_last_login,
    get_all_cases, get_case_by_id, get_case_by_fir, create_case, update_case,
    get_case_stats, get_evidence_for_case, add_evidence,
    get_suspects_for_case, add_suspect,
    get_linked_cases, add_audit_log, get_audit_logs,
    add_officer_activity, get_officer_activity,
    save_ai_report, get_ai_reports_for_case, get_all_users
)
from security import (
    verify_password, login_required, role_required,
    get_client_ip, allowed_file, get_file_type,
    secure_filename_custom, compute_sha256
)
from ai_engine import analyze_case, chat_with_copilot, generate_investigation_report
from evidence_linker import find_linked_cases, auto_link_cases
from forensics_routes import forensics_bp

# ── App Configuration ─────────────────────────────────────────────────────

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'investiai-secret-2025-xK9mPqR')

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50 MB

# ── Register Blueprints ───────────────────────────────────────────────────
app.register_blueprint(forensics_bp)

# ── Template context ──────────────────────────────────────────────────────

@app.context_processor
def inject_globals():
    """Inject common variables into every template."""
    user = None
    if 'user_id' in session:
        user = get_user_by_id(session['user_id'])
    return {
        'current_user': user,
        'now': datetime.now(),
    }


# ── Auth Routes ───────────────────────────────────────────────────────────

@app.route('/')
def index():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return redirect(url_for('login'))


@app.route('/login', methods=['GET', 'POST'])
def login():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')

        user = get_user_by_username(username)
        if user and verify_password(password, user['password']):
            session['user_id']   = user['id']
            session['username']  = user['username']
            session['full_name'] = user['full_name']
            session['role']      = user['role']
            session['department']= user['department']

            update_last_login(user['id'])
            add_audit_log({
                'user_id': user['id'], 'action': 'LOGIN',
                'entity_type': 'user', 'entity_id': user['id'],
                'details': f"User {username} logged in.",
                'ip_address': get_client_ip(request)
            })
            add_officer_activity({
                'user_id': user['id'], 'activity': 'Login',
                'description': 'Officer logged into InvestiAI platform.',
                'case_id': None
            })
            return redirect(url_for('dashboard'))
        else:
            flash('Invalid credentials. Please try again.', 'danger')

    return render_template('login.html')


@app.route('/logout')
@login_required
def logout():
    uid = session.get('user_id')
    uname = session.get('username')
    add_audit_log({
        'user_id': uid, 'action': 'LOGOUT',
        'entity_type': 'user', 'entity_id': uid,
        'details': f"User {uname} logged out.",
        'ip_address': get_client_ip(request)
    })
    session.clear()
    flash('You have been logged out securely.', 'info')
    return redirect(url_for('login'))


# ── Dashboard ─────────────────────────────────────────────────────────────

@app.route('/dashboard')
@login_required
def dashboard():
    cases = get_all_cases()
    # Featured case
    featured = get_case_by_fir('FIR-2025-1024')
    stats = {'evidence_count': 24, 'suspect_count': 3, 'linked_count': 2, 'days_active': 7}
    if featured:
        stats = get_case_stats(featured['id'])

    activities = get_officer_activity(session['user_id'], 10)
    audit_logs = get_audit_logs(10)
    return render_template('dashboard.html',
                           cases=cases,
                           featured=featured,
                           stats=stats,
                           activities=activities,
                           audit_logs=audit_logs)


# ── Cases ─────────────────────────────────────────────────────────────────

@app.route('/cases')
@login_required
def cases():
    all_cases = get_all_cases()
    return render_template('cases.html', cases=all_cases)


@app.route('/cases/new', methods=['GET', 'POST'])
@login_required
def new_case():
    if request.method == 'POST':
        import uuid
        fir = f"FIR-{datetime.now().year}-{str(uuid.uuid4().int)[:4]}"
        data = {
            'case_id':            fir,
            'title':              request.form.get('title'),
            'crime_type':         request.form.get('crime_type'),
            'status':             request.form.get('status', 'Open'),
            'priority':           request.form.get('priority', 'Medium'),
            'location':           request.form.get('location'),
            'description':        request.form.get('description'),
            'reported_on':        datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'assigned_officer_id':session['user_id'],
            'assigned_team':      request.form.get('assigned_team'),
        }
        new_id = create_case(data)
        add_audit_log({
            'user_id': session['user_id'], 'action': 'CREATE_CASE',
            'entity_type': 'case', 'entity_id': new_id,
            'details': f"Case {fir} created.",
            'ip_address': get_client_ip(request)
        })
        flash(f'Case {fir} created successfully.', 'success')
        return redirect(url_for('case_detail', case_db_id=new_id))
    return render_template('cases.html', cases=get_all_cases(), show_form=True)


@app.route('/cases/<int:case_db_id>')
@login_required
def case_detail(case_db_id):
    case = get_case_by_id(case_db_id)
    if not case:
        flash('Case not found.', 'danger')
        return redirect(url_for('cases'))
    stats    = get_case_stats(case_db_id)
    evidence = get_evidence_for_case(case_db_id)
    suspects = get_suspects_for_case(case_db_id)
    linked   = get_linked_cases(case_db_id)
    ai_reports = get_ai_reports_for_case(case_db_id)
    return render_template('dashboard.html',
                           featured=case,
                           stats=stats,
                           evidence=evidence,
                           suspects=suspects,
                           linked=linked,
                           ai_reports=ai_reports,
                           cases=get_all_cases())


# ── Evidence Vault ────────────────────────────────────────────────────────

@app.route('/evidence')
@login_required
def evidence_vault():
    # Show evidence for the featured case by default
    featured = get_case_by_fir('FIR-2025-1024')
    evidence = []
    if featured:
        evidence = get_evidence_for_case(featured['id'])
    return render_template('evidence_vault.html', evidence=evidence, featured=featured)


@app.route('/evidence/upload', methods=['POST'])
@login_required
def upload_evidence():
    case_db_id = request.form.get('case_db_id', type=int)
    file = request.files.get('file')

    if not file or file.filename == '':
        flash('No file selected.', 'warning')
        return redirect(request.referrer or url_for('evidence_vault'))

    if not allowed_file(file.filename):
        flash('File type not permitted.', 'danger')
        return redirect(request.referrer or url_for('evidence_vault'))

    original_name = file.filename
    safe_name     = secure_filename_custom(original_name)
    save_path     = os.path.join(app.config['UPLOAD_FOLDER'], safe_name)
    file.save(save_path)

    file_hash = compute_sha256(save_path)
    file_size = os.path.getsize(save_path)

    ev_id = add_evidence({
        'case_id':       case_db_id,
        'filename':      safe_name,
        'original_name': original_name,
        'file_type':     get_file_type(original_name),
        'file_size':     file_size,
        'sha256_hash':   file_hash,
        'uploaded_by':   session['user_id'],
        'notes':         request.form.get('notes', ''),
    })

    add_audit_log({
        'user_id': session['user_id'], 'action': 'UPLOAD_EVIDENCE',
        'entity_type': 'evidence', 'entity_id': ev_id,
        'details': f"Evidence '{original_name}' uploaded. Hash: {file_hash[:16]}...",
        'ip_address': get_client_ip(request)
    })
    add_officer_activity({
        'user_id': session['user_id'], 'activity': 'Evidence Upload',
        'description': f"Uploaded evidence file: {original_name}",
        'case_id': case_db_id
    })
    flash(f"Evidence '{original_name}' uploaded and hashed successfully.", 'success')
    return redirect(request.referrer or url_for('evidence_vault'))


# ── AI Analysis ───────────────────────────────────────────────────────────

@app.route('/ai-analysis')
@login_required
def ai_analysis():
    featured = get_case_by_fir('FIR-2025-1024')
    ai_reports = []
    if featured:
        ai_reports = get_ai_reports_for_case(featured['id'])
    return render_template('ai_analysis.html', featured=featured, ai_reports=ai_reports)


@app.route('/api/ai/analyze', methods=['POST'])
@login_required
def api_ai_analyze():
    data = request.json or {}
    case_db_id = data.get('case_db_id')
    case = get_case_by_id(case_db_id) if case_db_id else get_case_by_fir('FIR-2025-1024')
    if not case:
        return jsonify({'error': 'Case not found'}), 404

    stats = get_case_stats(case['id'])
    case_dict = dict(case)
    case_dict.update(stats)

    result = analyze_case(case_dict)

    report_id = save_ai_report({
        'case_id':      case['id'],
        'report_type':  'AI Analysis',
        'content':      json.dumps(result),
        'generated_by': session['user_id']
    })
    add_audit_log({
        'user_id': session['user_id'], 'action': 'AI_ANALYSIS',
        'entity_type': 'case', 'entity_id': case['id'],
        'details': f"AI analysis generated for case {case['case_id']}",
        'ip_address': get_client_ip(request)
    })
    return jsonify({'success': True, 'result': result, 'report_id': report_id})


@app.route('/api/ai/copilot', methods=['POST'])
@login_required
def api_ai_copilot():
    data = request.json or {}
    case_db_id = data.get('case_db_id')
    history    = data.get('history', [])
    message    = data.get('message', '')

    case = get_case_by_id(case_db_id) if case_db_id else get_case_by_fir('FIR-2025-1024')
    if not case:
        return jsonify({'error': 'Case not found'}), 404

    stats = get_case_stats(case['id'])
    case_dict = dict(case)
    case_dict.update(stats)

    response = chat_with_copilot(case_dict, history, message)
    return jsonify({'success': True, 'response': response})


@app.route('/api/ai/report', methods=['POST'])
@login_required
def api_ai_report():
    data = request.json or {}
    case_db_id = data.get('case_db_id')
    case = get_case_by_id(case_db_id) if case_db_id else get_case_by_fir('FIR-2025-1024')
    if not case:
        return jsonify({'error': 'Case not found'}), 404

    evidence_list = [dict(e) for e in get_evidence_for_case(case['id'])]
    suspect_list  = [dict(s) for s in get_suspects_for_case(case['id'])]

    report_text = generate_investigation_report(dict(case), evidence_list, suspect_list)

    report_id = save_ai_report({
        'case_id':      case['id'],
        'report_type':  'Full Investigation Report',
        'content':      report_text,
        'generated_by': session['user_id']
    })
    add_officer_activity({
        'user_id': session['user_id'], 'activity': 'Report Generation',
        'description': f"Full investigation report generated for {case['case_id']}",
        'case_id': case['id']
    })
    return jsonify({'success': True, 'report': report_text, 'report_id': report_id})


# ── Linked Cases ──────────────────────────────────────────────────────────

@app.route('/linked-cases')
@login_required
def linked_cases():
    featured = get_case_by_fir('FIR-2025-1024')
    linked = []
    candidates = []
    if featured:
        linked = get_linked_cases(featured['id'])
        candidates = find_linked_cases(featured['id'], threshold=0.30)
    return render_template('linked_cases.html',
                           featured=featured,
                           linked=linked,
                           candidates=candidates)


@app.route('/api/cases/link', methods=['POST'])
@login_required
def api_link_cases():
    data = request.json or {}
    case_db_id = data.get('case_db_id')
    if not case_db_id:
        return jsonify({'error': 'case_db_id required'}), 400
    newly = auto_link_cases(case_db_id, session['user_id'])
    return jsonify({'success': True, 'newly_linked': newly})


# ── Reports ───────────────────────────────────────────────────────────────

@app.route('/reports')
@login_required
def reports():
    featured = get_case_by_fir('FIR-2025-1024')
    ai_reports = []
    if featured:
        ai_reports = get_ai_reports_for_case(featured['id'])
    return render_template('reports.html', featured=featured, ai_reports=ai_reports)


# ── Audit Logs ────────────────────────────────────────────────────────────

@app.route('/audit-logs')
@login_required
def audit_logs_view():
    logs = get_audit_logs(200)
    return render_template('dashboard.html',
                           audit_logs=logs,
                           show_audit=True,
                           cases=get_all_cases(),
                           featured=get_case_by_fir('FIR-2025-1024'),
                           stats={'evidence_count': 24, 'suspect_count': 3,
                                  'linked_count': 2, 'days_active': 7})


# ── API: Case list (JSON) ─────────────────────────────────────────────────

@app.route('/api/cases')
@login_required
def api_cases():
    cases = get_all_cases()
    return jsonify([dict(c) for c in cases])


@app.route('/api/cases/<int:case_db_id>/evidence')
@login_required
def api_evidence(case_db_id):
    ev = get_evidence_for_case(case_db_id)
    return jsonify([dict(e) for e in ev])


@app.route('/api/audit-logs')
@login_required
def api_audit_logs():
    logs = get_audit_logs(50)
    return jsonify([dict(l) for l in logs])


# ── Static Uploads ────────────────────────────────────────────────────────

@app.route('/uploads/<path:filename>')
@login_required
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


# ── Bootstrap ─────────────────────────────────────────────────────────────

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
