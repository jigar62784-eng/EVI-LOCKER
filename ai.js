/**
 * InvestiAI — AI Copilot & Analysis Module
 * Handles the AI Copilot chat, on-demand case analysis, and report generation.
 */

'use strict';

/* ── State ───────────────────────────────────────────────────── */
const CopilotState = {
  history:    [],     // [{role, content}]
  caseDbId:   null,
  isLoading:  false,
};

/* ── DOM Ready ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Pull case ID from page data attribute
  const pageEl = document.getElementById('pageData');
  if (pageEl) {
    CopilotState.caseDbId = parseInt(pageEl.dataset.caseDbId, 10) || null;
  }

  initCopilot();
  initAnalysisBtn();
  initReportBtn();
});

/* ── AI Copilot Chat ─────────────────────────────────────────── */
function initCopilot() {
  const form       = document.getElementById('copilotForm');
  const input      = document.getElementById('copilotInput');
  const quickBtns  = document.querySelectorAll('.quick-btn');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = input ? input.value.trim() : '';
      if (msg) sendCopilotMessage(msg);
    });
  }

  // Keyboard: Ctrl+Enter submits
  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const msg = input.value.trim();
        if (msg) sendCopilotMessage(msg);
      }
    });
  }

  // Quick-action buttons
  quickBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.prompt || btn.textContent.trim();
      sendCopilotMessage(prompt);
    });
  });
}

async function sendCopilotMessage(message) {
  if (CopilotState.isLoading) return;

  const input    = document.getElementById('copilotInput');
  const messages = document.getElementById('copilotMessages');
  if (!messages) return;

  // Render user message
  appendChatMessage('user', message);
  if (input) input.value = '';

  // Show typing indicator
  const typingId = showTypingIndicator();
  CopilotState.isLoading = true;

  // Add to history
  CopilotState.history.push({ role: 'user', content: message });

  try {
    const resp = await fetch('/api/ai/copilot', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        case_db_id: CopilotState.caseDbId,
        history:    CopilotState.history.slice(-10), // last 10 turns
        message,
      }),
    });

    const data = await resp.json();
    removeTypingIndicator(typingId);

    if (data.success) {
      const reply = data.response;
      CopilotState.history.push({ role: 'assistant', content: reply });
      appendChatMessage('ai', reply);
    } else {
      appendChatMessage('ai', '⚠ Copilot encountered an error. Please try again.');
    }
  } catch (err) {
    removeTypingIndicator(typingId);
    appendChatMessage('ai', `⚠ Network error: ${err.message}`);
  } finally {
    CopilotState.isLoading = false;
  }
}

function appendChatMessage(role, text) {
  const container = document.getElementById('copilotMessages');
  if (!container) return;

  const isAI     = role === 'ai';
  const initials = isAI ? '🤖' : '👮';
  const cls      = isAI ? 'ai' : 'user';

  // Format text: newlines to <br>, **bold** support
  const formatted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');

  const div = document.createElement('div');
  div.className = `chat-msg ${cls}`;
  div.innerHTML = `
    <div class="chat-avatar">${initials}</div>
    <div class="chat-bubble">${formatted}</div>
  `;

  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function showTypingIndicator() {
  const container = document.getElementById('copilotMessages');
  if (!container) return null;
  const id = `typing-${Date.now()}`;
  const div = document.createElement('div');
  div.id = id;
  div.className = 'chat-msg ai';
  div.innerHTML = `
    <div class="chat-avatar">🤖</div>
    <div class="chat-bubble">
      <div class="typing-dots">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeTypingIndicator(id) {
  if (!id) return;
  const el = document.getElementById(id);
  if (el) el.remove();
}

/* ── AI Case Analysis ────────────────────────────────────────── */
function initAnalysisBtn() {
  const btn = document.getElementById('btnRunAnalysis');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const resultsEl = document.getElementById('analysisResults');
    if (!resultsEl) return;

    btn.disabled    = true;
    btn.textContent = '⟳ Analyzing…';
    resultsEl.innerHTML = renderAnalysisSkeleton();

    try {
      const resp = await fetch('/api/ai/analyze', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_db_id: CopilotState.caseDbId }),
      });
      const data = await resp.json();

      if (data.success) {
        resultsEl.innerHTML = renderAnalysisResult(data.result);
        if (typeof showNotification === 'function') {
          showNotification('AI analysis complete.', 'success');
        }
      } else {
        resultsEl.innerHTML = `<p class="text-red">Analysis failed: ${data.error || 'Unknown error'}</p>`;
      }
    } catch (err) {
      resultsEl.innerHTML = `<p class="text-red">Network error: ${err.message}</p>`;
    } finally {
      btn.disabled    = false;
      btn.textContent = '⚡ Run Analysis';
    }
  });
}

function renderAnalysisSkeleton() {
  return `
    <div class="skeleton" style="height:14px;width:60%;margin-bottom:12px;"></div>
    <div class="skeleton" style="height:10px;width:90%;margin-bottom:8px;"></div>
    <div class="skeleton" style="height:10px;width:75%;margin-bottom:8px;"></div>
    <div class="skeleton" style="height:10px;width:80%;"></div>
  `;
}

function renderAnalysisResult(result) {
  const entities = (result.entities || []).map(e =>
    `<span class="ai-tag">${e.type}: ${e.value}</span>`
  ).join('');

  const missing = (result.missing_evidence || []).map(m =>
    `<li style="margin-bottom:4px;color:#8ba8c8;">• ${m}</li>`
  ).join('');

  const recs = (result.recommendations || []).map(r =>
    `<li style="margin-bottom:4px;color:#8ba8c8;">• ${r}</li>`
  ).join('');

  const riskColor = { High: '#ff4466', Medium: '#f59e0b', Low: '#00ff88' }[result.risk_level] || '#6b8aad';

  return `
    <div class="ai-insight" style="margin-bottom:0.75rem;">
      <div class="ai-insight-header">
        <span class="ai-insight-icon">📋</span>
        <span class="ai-insight-title">Case Summary</span>
        <span style="margin-left:auto;font-size:0.72rem;font-weight:700;color:${riskColor};
          background:${riskColor}22;border:1px solid ${riskColor}44;padding:2px 8px;border-radius:4px;">
          ${result.risk_level || 'N/A'} RISK
        </span>
      </div>
      <p class="ai-insight-body">${result.summary || 'No summary available.'}</p>
    </div>
    ${entities ? `
    <div class="ai-insight" style="margin-bottom:0.75rem;">
      <div class="ai-insight-header">
        <span class="ai-insight-icon">🔍</span>
        <span class="ai-insight-title">Detected Entities</span>
      </div>
      <div class="ai-insight-tags">${entities}</div>
    </div>` : ''}
    ${missing ? `
    <div class="ai-insight" style="margin-bottom:0.75rem;">
      <div class="ai-insight-header">
        <span class="ai-insight-icon">⚠</span>
        <span class="ai-insight-title">Missing Evidence</span>
      </div>
      <ul style="list-style:none;padding:0;margin:4px 0 0;">${missing}</ul>
    </div>` : ''}
    ${recs ? `
    <div class="ai-insight">
      <div class="ai-insight-header">
        <span class="ai-insight-icon">💡</span>
        <span class="ai-insight-title">Recommendations</span>
      </div>
      <ul style="list-style:none;padding:0;margin:4px 0 0;">${recs}</ul>
    </div>` : ''}
  `;
}

/* ── Generate Full Report ────────────────────────────────────── */
function initReportBtn() {
  const btn = document.getElementById('btnGenerateReport');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const reportEl = document.getElementById('reportOutput');
    if (!reportEl) return;

    btn.disabled    = true;
    btn.textContent = '⟳ Generating…';

    if (reportEl) {
      reportEl.style.display = 'block';
      reportEl.innerHTML     = renderAnalysisSkeleton();
    }

    try {
      const resp = await fetch('/api/ai/report', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_db_id: CopilotState.caseDbId }),
      });
      const data = await resp.json();

      if (data.success && reportEl) {
        const formatted = data.report
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/#{1,3} (.*)/g, '<h4 style="color:#00c8ff;margin:1rem 0 0.3rem;font-size:0.88rem;text-transform:uppercase;letter-spacing:0.06em;">$1</h4>')
          .replace(/\n/g, '<br>');

        reportEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
            <span class="section-title">📄 Investigation Report</span>
            <button onclick="copyReport()" style="padding:0.4rem 0.8rem;background:rgba(0,200,255,0.08);
              border:1px solid var(--border-subtle);border-radius:6px;color:var(--neon-blue);
              font-size:0.74rem;cursor:pointer;">📋 Copy</button>
          </div>
          <div id="reportText" style="font-size:0.82rem;line-height:1.7;color:#8ba8c8;">${formatted}</div>
        `;
        if (typeof showNotification === 'function') {
          showNotification('Full investigation report generated.', 'success');
        }
      }
    } catch (err) {
      if (reportEl) reportEl.innerHTML = `<p class="text-red">Error: ${err.message}</p>`;
    } finally {
      btn.disabled    = false;
      btn.textContent = '📄 Generate Full Report';
    }
  });
}

function copyReport() {
  const el = document.getElementById('reportText');
  if (!el) return;
  const text = el.innerText;
  navigator.clipboard.writeText(text).then(() => {
    if (typeof showNotification === 'function') showNotification('Report copied to clipboard.', 'success');
  });
}
