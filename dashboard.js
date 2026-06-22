/**
 * InvestiAI — Dashboard JavaScript
 * Handles sidebar, topbar, flash messages, and general UI interactions.
 */

'use strict';

/* ── DOM Ready ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  initFlashMessages();
  initTopbar();
  animateStatNumbers();
  initProgressBars();
  highlightActiveNav();
});

/* ── Sidebar ─────────────────────────────────────────────────── */
function initSidebar() {
  // Mobile toggle
  const toggleBtn = document.getElementById('sidebarToggle');
  const sidebar   = document.getElementById('sidebar');
  const overlay   = document.getElementById('sidebarOverlay');

  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('active');
    });
  }

  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }
}

/* ── Highlight active nav item ───────────────────────────────── */
function highlightActiveNav() {
  const current = window.location.pathname;
  document.querySelectorAll('.nav-item').forEach(link => {
    const href = link.getAttribute('href');
    if (href && current.startsWith(href) && href !== '/') {
      link.classList.add('active');
    } else if (href === '/dashboard' && current === '/dashboard') {
      link.classList.add('active');
    }
  });
}

/* ── Flash messages auto-dismiss ─────────────────────────────── */
function initFlashMessages() {
  const flashes = document.querySelectorAll('.flash-msg');
  flashes.forEach(msg => {
    setTimeout(() => {
      msg.style.transition = 'opacity 0.4s, transform 0.4s';
      msg.style.opacity = '0';
      msg.style.transform = 'translateX(20px)';
      setTimeout(() => msg.remove(), 400);
    }, 4500);
  });
}

/* ── Topbar search ───────────────────────────────────────────── */
function initTopbar() {
  const searchInput = document.getElementById('globalSearch');
  if (!searchInput) return;

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim();
      if (q) {
        // Simple redirect to cases page with search query
        window.location.href = `/cases?q=${encodeURIComponent(q)}`;
      }
    }
  });
}

/* ── Animate stat card numbers ───────────────────────────────── */
function animateStatNumbers() {
  const counters = document.querySelectorAll('.stat-number[data-target]');
  counters.forEach(el => {
    const target = parseInt(el.dataset.target, 10);
    let current  = 0;
    const step   = Math.max(1, Math.ceil(target / 30));
    const timer  = setInterval(() => {
      current = Math.min(current + step, target);
      el.textContent = current;
      if (current >= target) clearInterval(timer);
    }, 40);
  });
}

/* ── Animate progress bars ───────────────────────────────────── */
function initProgressBars() {
  document.querySelectorAll('.progress-bar-fill[data-width]').forEach(bar => {
    const w = bar.dataset.width;
    setTimeout(() => { bar.style.width = w; }, 300);
  });
}

/* ── User profile dropdown ───────────────────────────────────── */
function toggleProfileDropdown() {
  const dropdown = document.getElementById('profileDropdown');
  if (!dropdown) return;
  dropdown.classList.toggle('open');
  // Close on outside click
  const closeHandler = (e) => {
    if (!dropdown.contains(e.target)) {
      dropdown.classList.remove('open');
      document.removeEventListener('click', closeHandler);
    }
  };
  if (dropdown.classList.contains('open')) {
    setTimeout(() => document.addEventListener('click', closeHandler), 0);
  }
}

/* ── Generic modal helpers (used by cases page) ─────────────── */
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

/* Close modal on backdrop click */
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('case-form-overlay')) {
    e.target.classList.remove('open');
  }
});

/* Keyboard: Escape closes modals */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.case-form-overlay.open').forEach(el => {
      el.classList.remove('open');
    });
  }
});

/* ── Utility: format timestamp ───────────────────────────────── */
function formatTimestamp(ts) {
  if (!ts) return '—';
  const d = new Date(ts.replace(' ', 'T'));
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

/* ── Utility: show inline notification ──────────────────────── */
function showNotification(message, type = 'info') {
  const container = document.getElementById('flashContainer');
  if (!container) return;
  const div = document.createElement('div');
  div.className = `flash-msg ${type}`;
  const icons = { success: '✓', danger: '✕', warning: '⚠', info: 'ℹ' };
  div.innerHTML = `<span>${icons[type] || '•'}</span> ${message}`;
  container.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transform = 'translateX(20px)';
    div.style.transition = 'opacity 0.4s, transform 0.4s';
    setTimeout(() => div.remove(), 400);
  }, 4000);
}
