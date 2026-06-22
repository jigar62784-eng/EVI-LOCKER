/**
 * InvestiAI — Charts Module
 * Renders evidence type donut chart and activity bar chart using Canvas API.
 * No external dependencies required.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
  renderEvidenceDonut();
  renderActivityChart();
  renderHeatmap();
});

/* ── Evidence Type Donut Chart ───────────────────────────────── */
function renderEvidenceDonut() {
  const canvas = document.getElementById('evidenceChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const cx  = canvas.width  / 2;
  const cy  = canvas.height / 2;
  const r   = Math.min(cx, cy) * 0.72;
  const ir  = r * 0.58; // inner radius for donut

  const segments = [
    { label: 'Images',    value: 10, color: '#00c8ff' },
    { label: 'Documents', value: 6,  color: '#a855f7' },
    { label: 'Videos',    value: 3,  color: '#f59e0b' },
    { label: 'Audio',     value: 2,  color: '#00ff88' },
    { label: 'Others',    value: 3,  color: '#6b8aad' },
  ];

  const total = segments.reduce((s, x) => s + x.value, 0);
  let angle   = -Math.PI / 2;
  const gap   = 0.025;

  // Background ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.arc(cx, cy, ir, Math.PI * 2, 0, true);
  ctx.fillStyle = 'rgba(0,200,255,0.04)';
  ctx.fill();

  // Animate drawing
  let progress = 0;
  const duration = 900;
  const start = performance.now();

  function draw(now) {
    const elapsed = now - start;
    progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let a = -Math.PI / 2;
    segments.forEach(seg => {
      const sweep = (seg.value / total) * Math.PI * 2 * eased - gap;
      if (sweep <= 0) return;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a + gap / 2, a + sweep + gap / 2);
      ctx.arc(cx, cy, ir, a + sweep + gap / 2, a + gap / 2, true);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.shadowColor = seg.color;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;

      a += sweep + gap;
    });

    // Center label
    if (progress === 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dce9f5';
      ctx.font = 'bold 22px Segoe UI';
      ctx.fillText(total, cx, cy + 6);
      ctx.font = '11px Segoe UI';
      ctx.fillStyle = '#6b8aad';
      ctx.fillText('ITEMS', cx, cy + 20);
    }

    if (progress < 1) requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);

  // Legend
  const legend = document.getElementById('evidenceChartLegend');
  if (!legend) return;
  legend.innerHTML = segments.map(s => `
    <div style="display:flex;align-items:center;gap:6px;font-size:0.74rem;margin-bottom:4px;">
      <span style="width:10px;height:10px;border-radius:50%;background:${s.color};
            box-shadow:0 0 6px ${s.color};display:inline-block;flex-shrink:0;"></span>
      <span style="color:#8ba8c8;">${s.label}</span>
      <span style="color:#dce9f5;font-weight:700;margin-left:auto;">${s.value}</span>
    </div>
  `).join('');
}

/* ── Officer Activity Bar Chart ──────────────────────────────── */
function renderActivityChart() {
  const canvas = document.getElementById('activityChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const W   = canvas.width;
  const H   = canvas.height;
  const PAD = { top: 20, right: 20, bottom: 40, left: 40 };

  const data = [
    { day: 'Mon', value: 4 },
    { day: 'Tue', value: 7 },
    { day: 'Wed', value: 5 },
    { day: 'Thu', value: 9 },
    { day: 'Fri', value: 6 },
    { day: 'Sat', value: 3 },
    { day: 'Sun', value: 2 },
  ];

  const maxVal  = Math.max(...data.map(d => d.value));
  const chartW  = W - PAD.left - PAD.right;
  const chartH  = H - PAD.top  - PAD.bottom;
  const barW    = chartW / data.length * 0.5;
  const barGap  = chartW / data.length;

  // Grid lines
  ctx.strokeStyle = 'rgba(0,200,255,0.08)';
  ctx.lineWidth   = 1;
  for (let i = 0; i <= 4; i++) {
    const y = PAD.top + chartH - (i / 4) * chartH;
    ctx.beginPath();
    ctx.moveTo(PAD.left, y);
    ctx.lineTo(W - PAD.right, y);
    ctx.stroke();
    ctx.fillStyle = '#4e6e8a';
    ctx.font = '10px Segoe UI';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxVal * i / 4), PAD.left - 6, y + 4);
  }

  // Animate bars
  let progress = 0;
  const start  = performance.now();

  function draw(now) {
    const elapsed = now - start;
    progress = Math.min(elapsed / 800, 1);
    const eased = 1 - Math.pow(1 - progress, 3);

    ctx.clearRect(PAD.left, PAD.top, chartW, chartH + 10);

    data.forEach((d, i) => {
      const x      = PAD.left + i * barGap + (barGap - barW) / 2;
      const barH   = (d.value / maxVal) * chartH * eased;
      const y      = PAD.top + chartH - barH;

      // Gradient fill
      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, 'rgba(0,200,255,0.9)');
      grad.addColorStop(1, 'rgba(0,200,255,0.2)');

      ctx.fillStyle = grad;
      ctx.shadowColor = '#00c8ff';
      ctx.shadowBlur  = progress === 1 ? 8 : 0;
      ctx.beginPath();
      ctx.roundRect
        ? ctx.roundRect(x, y, barW, barH, 4)
        : ctx.rect(x, y, barW, barH);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Day label
      if (progress === 1) {
        ctx.fillStyle = '#6b8aad';
        ctx.font = '10px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillText(d.day, x + barW / 2, H - PAD.bottom + 16);
      }
    });

    if (progress < 1) requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
}

/* ── Crime Heatmap ───────────────────────────────────────────── */
function renderHeatmap() {
  const grid = document.getElementById('heatmapGrid');
  if (!grid) return;

  // Random intensity map seeded for consistency
  const seed = (i) => Math.abs(Math.sin(i * 9301 + 49297) % 1);
  const cells = Array.from({ length: 200 }, (_, i) => {
    const v = seed(i);
    return v;
  });

  const hotspots = [12, 13, 32, 33, 52, 53, 72, 73, 74, 93, 94, 145, 146, 165, 166, 167];

  grid.innerHTML = cells.map((v, i) => {
    const isHot = hotspots.includes(i);
    const intensity = isHot ? 0.8 + v * 0.2 : v * 0.35;
    let color;
    if (intensity > 0.7)      color = `rgba(255,68,102,${intensity})`;
    else if (intensity > 0.4) color = `rgba(245,158,11,${intensity})`;
    else if (intensity > 0.2) color = `rgba(0,200,255,${intensity})`;
    else                      color = `rgba(0,200,255,${intensity * 0.5})`;

    return `<div class="heatmap-cell" style="background:${color};" title="Intensity: ${Math.round(intensity*100)}%"></div>`;
  }).join('');
}
