/**
 * InvestiAI — Timeline & Knowledge Graph Module
 * Renders the case timeline and interactive crime knowledge graph.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
  renderKnowledgeGraph();
  initTimeline();
});

/* ── Timeline animations ─────────────────────────────────────── */
function initTimeline() {
  const events = document.querySelectorAll('.timeline-event');
  if (!events.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateX(0)';
      }
    });
  }, { threshold: 0.2 });

  events.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(-15px)';
    el.style.transition = `opacity 0.4s ease ${i * 0.08}s, transform 0.4s ease ${i * 0.08}s`;
    observer.observe(el);
  });
}

/* ── Crime Knowledge Graph ───────────────────────────────────── */
function renderKnowledgeGraph() {
  const canvas = document.getElementById('knowledgeGraph');
  if (!canvas) return;

  const ctx  = canvas.getContext('2d');
  let W = canvas.offsetWidth;
  let H = canvas.offsetHeight;

  function resize() {
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    canvas.width  = W;
    canvas.height = H;
  }
  resize();
  window.addEventListener('resize', () => { resize(); draw(); });

  // Node definitions
  const nodes = [
    { id: 'case',    label: 'FIR-2025-1024', type: 'case',    x: 0.5,  y: 0.5,  r: 28, color: '#00c8ff', icon: '⚖' },
    { id: 's1',      label: 'Suspect A',     type: 'suspect', x: 0.2,  y: 0.25, r: 20, color: '#ff4466', icon: '👤' },
    { id: 's2',      label: 'Suspect B',     type: 'suspect', x: 0.75, y: 0.22, r: 20, color: '#ff4466', icon: '👤' },
    { id: 'phone1',  label: '+91-98765...',  type: 'phone',   x: 0.1,  y: 0.55, r: 16, color: '#a855f7', icon: '📱' },
    { id: 'bank1',   label: 'A/C 4521...',   type: 'bank',    x: 0.25, y: 0.72, r: 16, color: '#f59e0b', icon: '🏦' },
    { id: 'email1',  label: 'anon@mail...',  type: 'email',   x: 0.55, y: 0.78, r: 16, color: '#00ff88', icon: '📧' },
    { id: 'device1', label: 'Device IMEI',   type: 'device',  x: 0.82, y: 0.62, r: 16, color: '#00c8ff', icon: '💻' },
    { id: 'loc1',    label: 'Lucknow, UP',   type: 'location',x: 0.85, y: 0.38, r: 16, color: '#6b8aad', icon: '📍' },
    { id: 'ev1',     label: 'CCTV Video',    type: 'evidence',x: 0.38, y: 0.18, r: 16, color: '#f59e0b', icon: '🎥' },
    { id: 'case2',   label: 'FIR-2025-0897', type: 'case',    x: 0.08, y: 0.82, r: 20, color: '#a855f7', icon: '⚖' },
  ];

  const edges = [
    { from: 'case', to: 's1',     label: 'suspect' },
    { from: 'case', to: 's2',     label: 'suspect' },
    { from: 'case', to: 'ev1',    label: 'evidence' },
    { from: 'case', to: 'loc1',   label: 'location' },
    { from: 'case', to: 'case2',  label: '87% match', dashed: true },
    { from: 's1',   to: 'phone1', label: 'uses' },
    { from: 's1',   to: 'bank1',  label: 'owns' },
    { from: 's2',   to: 'email1', label: 'uses' },
    { from: 's2',   to: 'device1',label: 'device' },
    { from: 's1',   to: 'case2',  label: 'linked' },
  ];

  // Physics simulation state
  nodes.forEach(n => {
    n.vx = (Math.random() - 0.5) * 0.5;
    n.vy = (Math.random() - 0.5) * 0.5;
    n.px = n.x * W;
    n.py = n.y * H;
  });

  let hoveredNode = null;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx   = e.clientX - rect.left;
    const my   = e.clientY - rect.top;
    hoveredNode = nodes.find(n => {
      const dx = n.px - mx;
      const dy = n.py - my;
      return Math.sqrt(dx*dx + dy*dy) < n.r + 4;
    }) || null;
    canvas.style.cursor = hoveredNode ? 'pointer' : 'default';
  });

  // Soft drift animation
  let tick = 0;

  function draw() {
    ctx.clearRect(0, 0, W, H);
    tick++;

    // Gentle drift
    nodes.forEach(n => {
      n.px = (n.x + Math.sin(tick * 0.008 + n.id.charCodeAt(0)) * 0.025) * W;
      n.py = (n.y + Math.cos(tick * 0.006 + n.id.charCodeAt(0)) * 0.025) * H;
    });

    const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));

    // Draw edges
    edges.forEach(edge => {
      const a = nodeMap[edge.from];
      const b = nodeMap[edge.to];
      if (!a || !b) return;

      ctx.save();
      ctx.strokeStyle = edge.dashed ? 'rgba(168,85,247,0.45)' : 'rgba(0,200,255,0.2)';
      ctx.lineWidth   = edge.dashed ? 1.5 : 1;
      if (edge.dashed) ctx.setLineDash([5, 4]);

      ctx.shadowColor = edge.dashed ? 'rgba(168,85,247,0.3)' : 'rgba(0,200,255,0.2)';
      ctx.shadowBlur  = 4;

      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
      ctx.restore();

      // Edge label
      const mx = (a.px + b.px) / 2;
      const my = (a.py + b.py) / 2;
      ctx.save();
      ctx.font      = '9px Courier New';
      ctx.fillStyle = 'rgba(107,138,173,0.7)';
      ctx.textAlign = 'center';
      ctx.fillText(edge.label, mx, my - 4);
      ctx.restore();
    });

    // Draw nodes
    nodes.forEach(n => {
      const isHovered = hoveredNode && hoveredNode.id === n.id;
      const radius    = isHovered ? n.r * 1.15 : n.r;

      ctx.save();

      // Glow
      ctx.shadowColor = n.color;
      ctx.shadowBlur  = isHovered ? 24 : 12;

      // Circle fill
      const grad = ctx.createRadialGradient(n.px, n.py, 0, n.px, n.py, radius);
      grad.addColorStop(0, n.color + '33');
      grad.addColorStop(1, n.color + '11');

      ctx.beginPath();
      ctx.arc(n.px, n.py, radius, 0, Math.PI * 2);
      ctx.fillStyle   = grad;
      ctx.strokeStyle = n.color;
      ctx.lineWidth   = isHovered ? 2.5 : 1.5;
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;

      // Icon
      ctx.font      = `${Math.round(radius * 0.65)}px Segoe UI Emoji`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(n.icon, n.px, n.py - 2);

      // Label
      ctx.font      = 'bold 9px Segoe UI';
      ctx.textBaseline = 'top';
      ctx.fillStyle = n.color;
      ctx.shadowColor = n.color;
      ctx.shadowBlur  = 6;
      ctx.fillText(n.label, n.px, n.py + radius + 4);

      ctx.restore();
    });
  }

  function loop() {
    draw();
    requestAnimationFrame(loop);
  }

  loop();
}
