"""
InvestiAI - Security Module
Handles password hashing, evidence integrity, and session helpers.
"""

import hashlib
import os
from functools import wraps
from flask import session, redirect, url_for, flash
from werkzeug.security import generate_password_hash, check_password_hash


# ── Password helpers ──────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    return generate_password_hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return check_password_hash(hashed, plain)


# ── Evidence integrity ────────────────────────────────────────────────────

def compute_sha256(filepath: str) -> str:
    """Compute SHA-256 hash of a file for evidence chain-of-custody."""
    sha256 = hashlib.sha256()
    try:
        with open(filepath, 'rb') as f:
            for chunk in iter(lambda: f.read(65536), b''):
                sha256.update(chunk)
        return sha256.hexdigest()
    except FileNotFoundError:
        return ''


def verify_evidence_hash(filepath: str, stored_hash: str) -> bool:
    """Verify a file's SHA-256 against the stored hash (tamper detection)."""
    return compute_sha256(filepath) == stored_hash


# ── Session / decorator helpers ───────────────────────────────────────────

def login_required(f):
    """Decorator: redirect to login if not authenticated."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            flash('Please log in to access this page.', 'warning')
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated


def role_required(*roles):
    """Decorator: restrict route to specific roles."""
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            if 'user_id' not in session:
                return redirect(url_for('login'))
            if session.get('role') not in roles:
                flash('Access denied: insufficient permissions.', 'danger')
                return redirect(url_for('dashboard'))
            return f(*args, **kwargs)
        return decorated
    return decorator


def get_client_ip(request) -> str:
    """Extract real client IP, accounting for proxy headers."""
    forwarded = request.headers.get('X-Forwarded-For')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.remote_addr or '0.0.0.0'


# ── File upload security ──────────────────────────────────────────────────

ALLOWED_EXTENSIONS = {
    'image': {'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'},
    'document': {'pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'csv'},
    'video': {'mp4', 'avi', 'mov', 'mkv', 'wmv'},
    'audio': {'mp3', 'wav', 'm4a', 'aac', 'ogg'},
}

ALL_ALLOWED = set().union(*ALLOWED_EXTENSIONS.values())


def allowed_file(filename: str) -> bool:
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALL_ALLOWED


def get_file_type(filename: str) -> str:
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''
    for ftype, exts in ALLOWED_EXTENSIONS.items():
        if ext in exts:
            return ftype
    return 'other'


def secure_filename_custom(filename: str) -> str:
    """Generate a unique safe filename."""
    import uuid
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'bin'
    return f"{uuid.uuid4().hex}.{ext}"
