/**
 * InvestiAI — Digital Forensics Lab
 * JavaScript: tab switching, upload, AI analysis, charts, knowledge graph
 */

'use strict';

/* ── State ───────────────────────────────────────────────────── */
const FL = {
  activeTab:   'intake',
  uploadedFiles: [],    // {id, name, type, size, status}
  caseDbId:    null,
  reportHistory: [],
};

/* ── Init ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const pd = document.getElementById('flPageData');
  if (pd) FL.caseDbId = parseInt(pd.dataset.caseDbId, 10) || null;

  initTabs();
  initUploadZone();
  initProgressBars();
  animateCounters();
  renderKnowledgeGraph();
  renderRiskGauge();
  initAnalyzeBtn();
  initReportBtn();
  initCopyBtns();
  initKeywordToggle();
});

/* ── Tab Navigation ──────────────────────────────────────────── */
function initTabs() {
  document.querySelectorAll('.fl-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      switchTab(target);
    });
  });
}

function switchTab(tabId) {
  // Update tabs
  document.querySelectorAll('.fl-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  // Update panels
  document.querySelectorAll('.fl-panel').forEach(p => p.classList.toggle('active', p.id === 'fl-' + tabId));
  FL.activeTab = tabId;

  // Lazy init certain tabs
  if (tabId === 'graph')   renderKnowledgeGraph();
  if (tabId === 'risk')    renderRiskGauge();
  if (tabId === 'device')  renderDeviceChart();
}

/* ── Upload Zone ─────────────────────────────────────────────── */
function initUploadZone() {
  const zone  = document.getElementById('flUploadZone');
  const input = document.getElementById('flFileInput');
  if (!zone || !input) return;

  zone.addEventListener('click', () => input.click());
  input.addEventListener('change', () => handleFiles(Array.from(input.files)));

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    handleFiles(Array.from(e.dataTransfer.files));
  });
}

function handleFiles(files) {
  files.forEach(file => {
    const ev = {
      id:     'EV-FL-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
      name:   file.name,
      type:   getFileCategory(file.name),
      size:   formatBytes(file.size),
      status: 'Analyzing',
      date:   new Date().toLocaleDateString('en-IN'),
      hash:   generateFakeHash(),
    };
    FL.uploadedFiles.push(ev);
    addEvidenceRow(ev);
    // Simulate analysis delay
    setTimeout(() => updateEvidenceStatus(ev.id, 'Verified'), 2200 + Math.random() * 1500);
  });
  flNotify(`${files.length} file(s) queued for forensic analysis.`, 'info');
}

function getFileCategory(name) {
  const ext = name.split('.').pop().toLowerCase();
  const map = { png:'Image', jpg:'Image', jpeg:'Image', gif:'Image', bmp:'Image', webp:'Image',
                mp4:'Video', avi:'Video', mov:'Video', mkv:'Video',
                mp3:'Audio', wav:'Audio', m4a:'Audio', aac:'Audio',
                pdf:'Document', doc:'Document', docx:'Document', txt:'Text', csv:'Data',
                zip:'Archive', rar:'Archive', '7z':'Archive',
                vcf:'Chat Export', json:'Data' };
  return map[ext] || 'Other';
}

function formatBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b/1024).toFixed(1) + ' KB';
  return (b/1048576).toFixed(2) + ' MB';
}

function generateFakeHash() {
  const chars = '0123456789abcdef';
  return Array.from({length: 64}, () => chars[Math.floor(Math.random()*16)]).join('');
}

function addEvidenceRow(ev) {
  const tbody = document.getElementById('flEvidenceTbody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.id = 'evrow-' + ev.id;
  const typeIcon = {Image:'🖼', Video:'🎥', Audio:'🎵', Document:'📄', Text:'📝', Archive:'📦', Data:'📊', 'Chat Export':'💬', Other:'📁'}[ev.type] || '📁';
  tr.innerHTML = `
    <td class="mono" style="font-size:0.7rem;color:var(--fl-cyan);">${ev.id}</td>
    <td>FIR-2025-1024</td>
    <td>${ev.date}</td>
    <td>${document.getElementById('flPageData')?.dataset.officerName || 'Insp. Arjun Singh'}</td>
    <td>${typeIcon} ${ev.type}</td>
    <td>${ev.name}</td>
    <td>${ev.size}</td>
    <td id="status-${ev.id}"><span class="fl-status-chip analyzing">⟳ Analyzing</span></td>
    <td><button onclick="analyzeEvidence('${ev.id}','${ev.type}')" class="fl-btn cyan" style="padding:0.3rem 0.6rem;font-size:0.7rem;">Analyze</button></td>
  `;
  tbody.prepend(tr);
}

function updateEvidenceStatus(id, status) {
  const cell = document.getElementById('status-' + id);
  if (!cell) return;
  const map = {
    Verified: '<span class="fl-status-chip verified">✓ Verified</span>',
    Flagged:  '<span class="fl-status-chip flagged">⚠ Flagged</span>',
    Pending:  '<span class="fl-status-chip pending">⏳ Pending</span>',
  };
  cell.innerHTML = map[status] || map['Pending'];
}

/* ── Progress Bars ───────────────────────────────────────────── */
function initProgressBars() {
  document.querySelectorAll('.fl-progress-fill[data-width]').forEach(bar => {
    const w = bar.dataset.width;
    setTimeout(() => { bar.style.width = w; }, 400);
  });
}

/* ── Counter animation ───────────────────────────────────────── */
function animateCounters() {
  document.querySelectorAll('.fl-stat-num[data-target]').forEach(el => {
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

/* ── Analyze individual evidence ─────────────────────────────── */
async function analyzeEvidence(evId, evType) {
  flNotify(`Running AI forensic analysis on ${evType} evidence…`, 'info');
  switchTab('metadata');
  showMetadataForType(evType);
}

function showMetadataForType(type) {
  const panel = document.getElementById('flMetaResults');
  if (!panel) return;

  const metaSets = {
    Image: [
      ['Device Name', 'Xiaomi Redmi Note 12'], ['Camera Model', 'IMX766 64MP'],
      ['Capture Date', '2025-05-19 14:32:07'], ['GPS Coordinates', '26.8467°N 80.9462°E'],
      ['Resolution', '4000 × 3000 px'], ['Software', 'MIUI Camera 4.1'],
      ['ISO', '200'], ['Shutter Speed', '1/120s'],
      ['File Size', '4.2 MB'], ['Color Space', 'sRGB'],
    ],
    Video: [
      ['Duration', '02:14:38'], ['Frame Rate', '30 fps'],
      ['Codec', 'H.264 / AVC'], ['Resolution', '1920 × 1080'],
      ['Bitrate', '8.5 Mbps'], ['Audio Codec', 'AAC'],
      ['Created', '2025-05-20 09:15:00'], ['Camera', 'Hikvision DS-2CD2385G1-I'],
      ['File Size', '1.1 GB'], ['Location', 'Lucknow Police HQ Entrance'],
    ],
    Audio: [
      ['Duration', '00:07:42'], ['Sample Rate', '44100 Hz'],
      ['Bit Depth', '16-bit'], ['Channels', 'Stereo'],
      ['Codec', 'AAC-LC'], ['File Size', '8.3 MB'],
      ['Recorded', '2025-05-19 21:05:33'], ['Device', 'Samsung Galaxy S23'],
      ['App Source', 'Phone Call Recorder Pro'], ['SNR', '72 dB'],
    ],
    Document: [
      ['Author', 'Rajesh Kumar Sharma'], ['Created', '2025-05-15 10:22:00'],
      ['Modified', '2025-05-18 16:45:00'], ['Software', 'Microsoft Word 365'],
      ['Pages', '12'], ['Words', '3,847'],
      ['Company', 'IndusInd Bank Ltd.'], ['Revision', '4'],
      ['File Size', '284 KB'], ['Template', 'Normal.dotm'],
    ],
  };

  const data = metaSets[type] || metaSets['Document'];
  panel.innerHTML = `
    <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:1rem;">
      <span class="fl-status-chip verified">✓ Metadata Extracted</span>
      <span style="font-size:0.72rem;color:var(--fl-muted);">Type: ${type}</span>
    </div>
    <div class="fl-meta-grid">
      ${data.map(([k, v]) => `
        <div class="fl-meta-item">
          <span class="fl-meta-label">${k}</span>
          <span class="fl-meta-value">${v}</span>
        </div>
      `).join('')}
    </div>
  `;
}

/* ── AI Full Analysis Button ─────────────────────────────────── */
function initAnalyzeBtn() {
  const btn = document.getElementById('flAnalyzeBtn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.innerHTML = '<span class="fl-spinner"></span> Analyzing…';
    const out = document.getElementById('flAnalysisOut');
    if (out) {
      out.innerHTML = `
        <div class="fl-skeleton" style="height:12px;width:70%;margin-bottom:12px;"></div>
        <div class="fl-skeleton" style="height:10px;width:90%;margin-bottom:8px;"></div>
        <div class="fl-skeleton" style="height:10px;width:80%;margin-bottom:8px;"></div>
        <div class="fl-skeleton" style="height:10px;width:60%;"></div>
      `;
    }
    try {
      const resp = await fetch('/api/forensics/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_db_id: FL.caseDbId })
      });
      const data = await resp.json();
      if (out && data.result) {
        renderAnalysisOutput(out, data.result);
      }
    } catch(e) {
      if (out) out.innerHTML = `<p style="color:var(--fl-red);">Analysis error: ${e.message}</p>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '⚡ Run Full AI Analysis';
    }
  });
}

function renderAnalysisOutput(container, result) {
  const entities = (result.entities || []).map(e =>
    `<span class="fl-keyword medium">${e.type}: ${e.value}</span>`
  ).join('');
  const missing = (result.missing_evidence || []).map(m =>
    `<li style="margin-bottom:4px;color:#8ba8c8;">• ${m}</li>`
  ).join('');
  const recs = (result.recommendations || []).map(r =>
    `<li style="margin-bottom:4px;color:#8ba8c8;">• ${r}</li>`
  ).join('');
  const riskColor = {High:'#ff4466', Medium:'#f59e0b', Low:'#00ff88', Critical:'#ff4466'}[result.risk_level] || '#6b8aad';

  container.innerHTML = `
    <div class="fl-card" style="margin-bottom:1rem;">
      <div class="fl-card-header">
        <div class="fl-card-title">📋 AI Summary</div>
        <span class="fl-risk-chip ${(result.risk_level||'').toLowerCase()}">${result.risk_level || 'N/A'} RISK</span>
      </div>
      <div class="fl-card-body">
        <p style="font-size:0.82rem;color:#8ba8c8;line-height:1.6;">${result.summary || 'No summary.'}</p>
        ${entities ? `<div class="fl-keyword-grid" style="margin-top:0.75rem;">${entities}</div>` : ''}
      </div>
    </div>
    ${missing ? `
    <div class="fl-card" style="margin-bottom:1rem;">
      <div class="fl-card-header"><div class="fl-card-title">⚠ Missing Evidence</div></div>
      <div class="fl-card-body"><ul style="list-style:none;padding:0;margin:0;">${missing}</ul></div>
    </div>` : ''}
    ${recs ? `
    <div class="fl-card">
      <div class="fl-card-header"><div class="fl-card-title">💡 Recommendations</div></div>
      <div class="fl-card-body"><ul style="list-style:none;padding:0;margin:0;">${recs}</ul></div>
    </div>` : ''}
  `;
}

/* ── Report Generator ────────────────────────────────────────── */
function initReportBtn() {
  const btn = document.getElementById('flReportBtn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.innerHTML = '<span class="fl-spinner"></span> Generating Report…';
    const out = document.getElementById('flReportOut');
    if (out) {
      out.style.display = 'block';
      out.innerHTML = `
        <div class="fl-skeleton" style="height:12px;width:55%;margin-bottom:14px;"></div>
        <div class="fl-skeleton" style="height:10px;width:95%;margin-bottom:8px;"></div>
        <div class="fl-skeleton" style="height:10px;width:85%;margin-bottom:8px;"></div>
        <div class="fl-skeleton" style="height:10px;width:78%;margin-bottom:8px;"></div>
        <div class="fl-skeleton" style="height:10px;width:60%;"></div>
      `;
    }
    try {
      const resp = await fetch('/api/forensics/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_db_id: FL.caseDbId })
      });
      const data = await resp.json();
      if (out && data.report) {
        const formatted = data.report
          .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
          .replace(/\*\*(.*?)\*\*/g,'<strong style="color:var(--fl-cyan);">$1</strong>')
          .replace(/#{1,3} (.*)/g,'<h4>$1</h4>')
          .replace(/\n/g,'<br>');
        out.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;">
            <span style="font-size:0.72rem;font-weight:700;color:var(--fl-cyan);text-transform:uppercase;letter-spacing:0.1em;">
              📄 FORENSIC REPORT — CONFIDENTIAL
            </span>
            <div style="display:flex;gap:0.5rem;">
              <button onclick="flCopyReport()" class="fl-btn cyan" style="padding:0.3rem 0.7rem;font-size:0.7rem;">📋 Copy</button>
              <button onclick="flPrintReport()" class="fl-btn green" style="padding:0.3rem 0.7rem;font-size:0.7rem;">🖨 Print</button>
            </div>
          </div>
          <div class="fl-report-output" id="flReportText">${formatted}</div>
        `;
        flNotify('Forensic report generated successfully.', 'success');
      }
    } catch(e) {
      if (out) out.innerHTML = `<p style="color:var(--fl-red);">Error: ${e.message}</p>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '📄 Generate Forensic Report';
    }
  });
}

function flCopyReport() {
  const el = document.getElementById('flReportText');
  if (!el) return;
  navigator.clipboard.writeText(el.innerText).then(() => flNotify('Report copied to clipboard.', 'success'));
}

function flPrintReport() { window.print(); }

/* ── Copy intel items ────────────────────────────────────────── */
function initCopyBtns() {
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.copy);
      flNotify('Copied to clipboard.', 'success');
    });
  });
}

/* ── Keyword filter toggle ───────────────────────────────────── */
function initKeywordToggle() {
  document.querySelectorAll('.fl-keyword[data-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
    });
  });
}

/* ── Knowledge Graph ─────────────────────────────────────────── */
function renderKnowledgeGraph() {
  const canvas = document.getElementById('flKnowledgeGraph');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let W = canvas.offsetWidth || 800;
  let H = canvas.offsetHeight || 400;

  function resize() {
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    canvas.width  = W;
    canvas.height = H;
  }
  resize();

  const nodes = [
    { id:'case',   label:'FIR-2025-1024',  type:'case',    x:.5,  y:.5,  r:26, color:'#00c8ff', icon:'⚖' },
    { id:'s1',     label:'Suspect A',       type:'suspect', x:.18, y:.28, r:20, color:'#ff4466', icon:'👤' },
    { id:'s2',     label:'Suspect B',       type:'suspect', x:.78, y:.25, r:20, color:'#ff4466', icon:'👤' },
    { id:'ph1',    label:'+91-9876543210',  type:'phone',   x:.08, y:.6,  r:15, color:'#a855f7', icon:'📱' },
    { id:'ph2',    label:'+91-8765432109',  type:'phone',   x:.28, y:.78, r:15, color:'#a855f7', icon:'📱' },
    { id:'bk1',    label:'HDFC A/C 4521',   type:'bank',    x:.5,  y:.82, r:15, color:'#f59e0b', icon:'🏦' },
    { id:'em1',    label:'anon@proton.me',  type:'email',   x:.72, y:.78, r:15, color:'#00ff88', icon:'📧' },
    { id:'dev1',   label:'IMEI 35291...',   type:'device',  x:.88, y:.55, r:15, color:'#00c8ff', icon:'💻' },
    { id:'loc1',   label:'Lucknow, UP',     type:'location',x:.85, y:.35, r:15, color:'#6b8aad', icon:'📍' },
    { id:'ev1',    label:'CCTV Evidence',   type:'evidence',x:.35, y:.18, r:15, color:'#f59e0b', icon:'🎥' },
    { id:'ev2',    label:'Bank Statement',  type:'evidence',x:.62, y:.15, r:15, color:'#f59e0b', icon:'📄' },
    { id:'upi1',   label:'fraud@upi',       type:'upi',     x:.18, y:.55, r:14, color:'#f472b6', icon:'💳' },
  ];

  const edges = [
    { from:'case', to:'s1',   label:'suspect' },
    { from:'case', to:'s2',   label:'suspect' },
    { from:'case', to:'ev1',  label:'evidence' },
    { from:'case', to:'ev2',  label:'evidence' },
    { from:'case', to:'loc1', label:'location' },
    { from:'s1',   to:'ph1',  label:'uses' },
    { from:'s1',   to:'upi1', label:'UPI' },
    { from:'s1',   to:'bk1',  label:'account' },
    { from:'s2',   to:'ph2',  label:'uses' },
    { from:'s2',   to:'em1',  label:'email' },
    { from:'s2',   to:'dev1', label:'device' },
    { from:'s2',   to:'loc1', label:'location' },
    { from:'ph1',  to:'bk1',  label:'linked', dashed:true },
    { from:'ev1',  to:'s1',   label:'identifies', dashed:true },
  ];

  nodes.forEach(n => {
    n.px = n.x * W;
    n.py = n.y * H;
  });

  let tick = 0;
  let hovered = null;

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    hovered = nodes.find(n => Math.hypot(n.px - mx, n.py - my) < n.r + 4) || null;
    canvas.style.cursor = hovered ? 'pointer' : 'default';
  });

  const nodeMap = () => Object.fromEntries(nodes.map(n => [n.id, n]));

  function draw() {
    ctx.clearRect(0, 0, W, H);
    tick++;

    // Drift
    nodes.forEach(n => {
      n.px = (n.x + Math.sin(tick * 0.007 + n.id.charCodeAt(0)) * 0.022) * W;
      n.py = (n.y + Math.cos(tick * 0.005 + n.id.charCodeAt(0)) * 0.022) * H;
    });

    const nm = nodeMap();

    // Edges
    edges.forEach(edge => {
      const a = nm[edge.from]; const b = nm[edge.to];
      if (!a || !b) return;
      ctx.save();
      ctx.strokeStyle = edge.dashed ? 'rgba(168,85,247,0.4)' : 'rgba(0,200,255,0.18)';
      ctx.lineWidth   = edge.dashed ? 1.5 : 1;
      if (edge.dashed) ctx.setLineDash([5,4]);
      ctx.shadowColor = edge.dashed ? 'rgba(168,85,247,0.25)' : 'rgba(0,200,255,0.18)';
      ctx.shadowBlur  = 4;
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
      ctx.restore();
      // edge label
      ctx.save();
      ctx.font = '9px Courier New';
      ctx.fillStyle = 'rgba(107,138,173,0.65)';
      ctx.textAlign = 'center';
      ctx.fillText(edge.label, (a.px+b.px)/2, (a.py+b.py)/2 - 4);
      ctx.restore();
    });

    // Nodes
    nodes.forEach(n => {
      const isH = hovered && hovered.id === n.id;
      const r   = isH ? n.r * 1.18 : n.r;
      ctx.save();
      ctx.shadowColor = n.color;
      ctx.shadowBlur  = isH ? 28 : 14;
      const grad = ctx.createRadialGradient(n.px, n.py, 0, n.px, n.py, r);
      grad.addColorStop(0, n.color + '30');
      grad.addColorStop(1, n.color + '0a');
      ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, Math.PI*2);
      ctx.fillStyle   = grad;
      ctx.strokeStyle = n.color;
      ctx.lineWidth   = isH ? 2.5 : 1.5;
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      // icon
      ctx.font = `${Math.round(r*0.62)}px Segoe UI Emoji`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(n.icon, n.px, n.py - 2);
      // label
      ctx.font = 'bold 9px Segoe UI';
      ctx.textBaseline = 'top';
      ctx.fillStyle = n.color;
      ctx.shadowColor = n.color; ctx.shadowBlur = 5;
      ctx.fillText(n.label, n.px, n.py + r + 4);
      ctx.restore();
    });
  }

  function loop() { draw(); requestAnimationFrame(loop); }
  loop();

  window.addEventListener('resize', () => { resize(); });
}

/* ── Risk Gauge ──────────────────────────────────────────────── */
function renderRiskGauge() {
  const canvas = document.getElementById('flRiskGauge');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = 80, cy = 80, r = 60;
  const score = 72; // out of 100
  const startAngle = Math.PI;
  const endAngle   = Math.PI * 2;
  const scoreAngle = startAngle + (score / 100) * Math.PI;

  // BG arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(0,200,255,0.1)';
  ctx.lineWidth   = 14;
  ctx.lineCap     = 'round';
  ctx.stroke();

  // Color arc: gradient based on score
  const color = score > 75 ? '#ff4466' : score > 50 ? '#f59e0b' : '#00ff88';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, scoreAngle);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur  = 14;
  ctx.lineWidth   = 14;
  ctx.stroke();

  // Score text
  ctx.fillStyle = '#dce9f5';
  ctx.font = 'bold 22px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText(score, cx, cy + 6);
  ctx.font = '11px Segoe UI';
  ctx.fillStyle = '#6b8aad';
  ctx.fillText('/ 100', cx, cy + 20);
}

/* ── Device Chart ────────────────────────────────────────────── */
function renderDeviceChart() {
  const canvas = document.getElementById('flDeviceChart');
  if (!canvas || canvas._drawn) return;
  canvas._drawn = true;

  const ctx = canvas.getContext('2d');
  const W = canvas.width  = canvas.offsetWidth  || 400;
  const H = canvas.height = canvas.offsetHeight || 180;
  const PAD = { top:16, right:16, bottom:36, left:44 };

  const bars = [
    { label:'Contacts', value:128, color:'#00c8ff' },
    { label:'SMS',      value:342, color:'#a855f7' },
    { label:'Calls',    value:89,  color:'#f59e0b' },
    { label:'WhatsApp', value:1247,color:'#00ff88' },
    { label:'Photos',   value:423, color:'#f472b6' },
    { label:'Docs',     value:56,  color:'#6b8aad' },
  ];

  const maxVal  = Math.max(...bars.map(b => b.value));
  const chartW  = W - PAD.left - PAD.right;
  const chartH  = H - PAD.top  - PAD.bottom;
  const barW    = chartW / bars.length * 0.52;
  const barGap  = chartW / bars.length;

  // Grid
  ctx.strokeStyle = 'rgba(0,200,255,0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = PAD.top + chartH - (i/4)*chartH;
    ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(W-PAD.right, y); ctx.stroke();
    ctx.fillStyle = '#4e6e8a'; ctx.font = '9px Segoe UI'; ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxVal*i/4), PAD.left - 5, y+3);
  }

  // Bars animated
  let progress = 0;
  const start  = performance.now();
  function draw(now) {
    progress = Math.min((now - start) / 800, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    ctx.clearRect(PAD.left, 0, chartW + PAD.right, H - PAD.bottom);

    bars.forEach((b, i) => {
      const x    = PAD.left + i * barGap + (barGap - barW) / 2;
      const barH = (b.value / maxVal) * chartH * eased;
      const y    = PAD.top + chartH - barH;

      const grad = ctx.createLinearGradient(0, y, 0, y+barH);
      grad.addColorStop(0, b.color + 'ee');
      grad.addColorStop(1, b.color + '33');
      ctx.fillStyle   = grad;
      ctx.shadowColor = b.color;
      ctx.shadowBlur  = progress === 1 ? 8 : 0;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, 4);
      else ctx.rect(x, y, barW, barH);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (progress === 1) {
        ctx.fillStyle = '#6b8aad'; ctx.font = '9px Segoe UI'; ctx.textAlign = 'center';
        ctx.fillText(b.label, x + barW/2, H - PAD.bottom + 14);
      }
    });
    if (progress < 1) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

/* ── Notification helper ─────────────────────────────────────── */
function flNotify(message, type = 'info') {
  // Re-use main dashboard notification if available
  if (typeof showNotification === 'function') {
    showNotification(message, type);
    return;
  }
  // Fallback
  const container = document.getElementById('flashContainer');
  if (!container) return;
  const div = document.createElement('div');
  const icons = { success:'✓', danger:'✕', warning:'⚠', info:'ℹ' };
  div.className = `flash-msg ${type}`;
  div.innerHTML = `<span>${icons[type]||'•'}</span> ${message}`;
  container.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0'; div.style.transition = 'opacity 0.4s';
    setTimeout(() => div.remove(), 400);
  }, 4000);
}
