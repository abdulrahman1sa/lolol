/* =============================================
   عقودك الذكي — Real AI Integration
   ============================================= */

const API = 'http://localhost:3001';

// ─── State ───────────────────────────────────
let currentContractContext = '';
let chatHistory = [];

// ─── DOM ─────────────────────────────────────
const navbar = document.getElementById('navbar');
const dropZone = document.getElementById('dropZone');
const browseBtn = document.getElementById('browseBtn');
const fileInput = document.getElementById('fileInput');
const fileSelected = document.getElementById('fileSelected');
const fileNameTxt = document.getElementById('fileNameText');
const removeFileBtn = document.getElementById('removeFileBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const uploadPanel = document.getElementById('uploadPanel');
const loadingPanel = document.getElementById('loadingPanel');
const resultsPanel = document.getElementById('resultsPanel');

// ─── Navbar ──────────────────────────────────
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
});

// ─── Smooth Scroll ───────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const el = document.querySelector(a.getAttribute('href'));
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth' }); }
  });
});

// ─── File Upload ─────────────────────────────
browseBtn.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('click', e => { if (e.target !== browseBtn) fileInput.click(); });
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('over');
  if (e.dataTransfer.files[0]) showFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', () => { if (fileInput.files[0]) showFile(fileInput.files[0]); });

function showFile(f) {
  fileNameTxt.textContent = f.name;
  dropZone.style.display = 'none';
  fileSelected.style.display = 'block';
}

removeFileBtn.addEventListener('click', () => {
  dropZone.style.display = '';
  fileSelected.style.display = 'none';
  fileInput.value = '';
});

// ─── Free Limit Tracker ──────────────────────────
function checkLimit() {
  const count = parseInt(localStorage.getItem('reviewCount') || '0');
  if (count >= 2) {
    uploadPanel.style.display = 'none';
    document.getElementById('limitPanel').style.display = 'block';
    return false;
  }
  return true;
}

function incrementLimit() {
  const count = parseInt(localStorage.getItem('reviewCount') || '0');
  localStorage.setItem('reviewCount', (count + 1).toString());
}

// ─── Upload + Analyze ────────────────────────
analyzeBtn.addEventListener('click', async () => {
  if (!fileInput.files[0]) return;
  if (!checkLimit()) return;
  startLoadingUI();
  const formData = new FormData();
  formData.append('file', fileInput.files[0]);
  await runAPIAnalysis(formData);
});

// ─── Sample Buttons ──────────────────────────
document.querySelectorAll('.sample-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    if (!checkLimit()) return;
    startLoadingUI();
    const formData = new FormData();
    formData.append('sampleType', btn.dataset.type);
    await runAPIAnalysis(formData);
  });
});

// ─── Loading Steps Animation ─────────────────
function startLoadingUI() {
  uploadPanel.style.display = 'none';
  loadingPanel.style.display = 'block';
  resultsPanel.style.display = 'none';

  const steps = ['ls1', 'ls2', 'ls3', 'ls4'];
  steps.forEach(id => {
    const el = document.getElementById(id);
    el.classList.remove('active', 'done');
  });

  let i = 0;
  document.getElementById(steps[0]).classList.add('active');

  const timer = setInterval(() => {
    if (i >= steps.length - 1) { clearInterval(timer); return; }
    document.getElementById(steps[i]).classList.replace('active', 'done');
    i++;
    document.getElementById(steps[i]).classList.add('active');
  }, 900);
}

// ─── API Call: Analysis ───────────────────────
async function runAPIAnalysis(formData) {
  try {
    const res = await fetch(`${API}/analyze`, { method: 'POST', body: formData });
    const data = await res.json();

    if (!data.success) throw new Error(data.error);

    incrementLimit(); // Increment limit upon success

    // Mark all loading steps done
    ['ls1', 'ls2', 'ls3', 'ls4'].forEach(id => {
      const el = document.getElementById(id);
      el.classList.remove('active');
      el.classList.add('done');
    });

    setTimeout(() => showResults(data.result), 400);

  } catch (err) {
    loadingPanel.style.display = 'none';
    uploadPanel.style.display = '';
    showToast('❌ خطأ: ' + err.message);
    console.error(err);
  }
}

// ─── Show Results ─────────────────────────────
function showResults(d) {
  loadingPanel.style.display = 'none';
  resultsPanel.style.display = 'block';

  // Store contract context for chat
  currentContractContext = JSON.stringify(d, null, 2);
  chatHistory = [];

  // Score Ring
  const circumference = 2 * Math.PI * 55;
  const fill = document.getElementById('scoreFill');
  const score = Math.max(0, Math.min(100, d.score || 70));
  const scoreColor = score >= 75 ? '#22c55e' : score >= 50 ? '#f59e0b' : '#ef4444';
  const offset = circumference - (score / 100) * circumference;
  fill.style.stroke = scoreColor;
  fill.style.strokeDasharray = circumference;
  setTimeout(() => { fill.style.strokeDashoffset = offset; }, 80);

  document.getElementById('scoreNum').textContent = score + '%';
  document.getElementById('scoreTitle').textContent = d.scoreTitle || '—';
  document.getElementById('scoreSub').textContent = d.scoreSub || '—';
  document.getElementById('metaType').textContent = d.type || '—';
  document.getElementById('metaDuration').textContent = d.duration || '—';
  document.getElementById('metaClauses').textContent = d.clauseCount || '—';

  // Summary
  const summaryGrid = document.getElementById('summaryGrid');
  summaryGrid.innerHTML = (d.summary || []).map(s => `
    <div class="sum-card">
      <div class="sum-label">${s.label}</div>
      <div class="sum-value">${s.value}</div>
    </div>`).join('') || '<p style="color:var(--muted)">لا توجد بيانات</p>';

  // Warnings
  const warningsGrid = document.getElementById('warningsGrid');
  if (!d.warnings || d.warnings.length === 0) {
    warningsGrid.innerHTML = '<div style="color:var(--safe);padding:1rem">✅ لم يتم رصد أي تحذيرات جوهرية في هذا العقد</div>';
  } else {
    warningsGrid.innerHTML = d.warnings.map(w => `
      <div class="warn-card ${w.level === 'high' ? 'high' : w.level === 'low' ? 'low' : 'medium'}">
        <span class="warn-badge">${w.level === 'high' ? '🔴 خطر مرتفع' : w.level === 'low' ? '🔵 ملاحظة' : '🟡 متوسط'}</span>
        <div class="warn-text">
          <h4>${w.title}</h4>
          <p>${w.text}</p>
        </div>
      </div>`).join('');
  }

  // Clauses
  document.getElementById('clausesGrid').innerHTML = (d.clauses || []).map(c => `
    <div class="clause-card">
      <h4>${c.title}</h4>
      <p>${c.text}</p>
    </div>`).join('') || '<p style="color:var(--muted)">لا توجد بنود</p>';

  // Recommendations
  if (d.recommendations && d.recommendations.length > 0) {
    const recHtml = d.recommendations.map(r => `
      <div style="display:flex;gap:0.7rem;align-items:flex-start;padding:0.9rem;background:rgba(34,197,94,0.06);border:1px solid rgba(34,197,94,0.15);border-radius:12px;margin-bottom:0.8rem;">
        <span style="color:var(--safe);flex-shrink:0;margin-top:1px">✅</span>
        <span style="font-size:0.88rem;color:var(--text)">${r}</span>
      </div>`).join('');

    // Add recommendations tab if not exists
    if (!document.getElementById('pane-recs')) {
      const tabNav = document.querySelector('.tab-nav');
      const newTab = document.createElement('button');
      newTab.className = 'tab-btn';
      newTab.dataset.tab = 'recs';
      newTab.textContent = '💡 التوصيات';
      tabNav.appendChild(newTab);

      const tabContent = document.querySelector('.tab-content');
      const newPane = document.createElement('div');
      newPane.className = 'tab-pane';
      newPane.id = 'pane-recs';
      newPane.innerHTML = recHtml;
      tabContent.appendChild(newPane);

      newTab.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
        newTab.classList.add('active');
        newPane.classList.add('active');
      });
    } else {
      document.getElementById('pane-recs').innerHTML = recHtml;
    }
  }

  // Reset to first tab
  document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
  document.querySelectorAll('.tab-pane').forEach((p, i) => p.classList.toggle('active', i === 0));

  // Reset chat
  const chatBody = document.getElementById('chatBody');
  chatBody.innerHTML = `
    <div class="msg ai">
      تحليل العقد اكتمل! يمكنك الآن سؤالي عن أي بند أو تفصيل.
      مثلاً: "هل العقد آمن؟" أو "ما هي أبرز المخاطر؟" أو "هل يمكن تعديل بند عدم المنافسة؟"
    </div>`;

  document.getElementById('analyzer').scrollIntoView({ behavior: 'smooth' });
}

// ─── Tabs ─────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('pane-' + btn.dataset.tab)?.classList.add('active');
  });
});

// ─── Restart ─────────────────────────────────
document.getElementById('restartBtn').addEventListener('click', () => {
  resultsPanel.style.display = 'none';
  uploadPanel.style.display = '';
  dropZone.style.display = '';
  fileSelected.style.display = 'none';
  fileInput.value = '';
  currentContractContext = '';
  chatHistory = [];
  document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
  document.querySelectorAll('.tab-pane').forEach((p, i) => p.classList.toggle('active', i === 0));
  document.getElementById('analyzer').scrollIntoView({ behavior: 'smooth' });
});

// ─── Download PDF ────────────────────────────
document.getElementById('downloadBtn').addEventListener('click', () => window.print());

// ─── AI Chat ─────────────────────────────────
const chatBody = document.getElementById('chatBody');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');

function addMsg(text, isUser) {
  const div = document.createElement('div');
  div.className = 'msg ' + (isUser ? 'user' : 'ai');
  div.textContent = text;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
}

function showTyping() {
  const t = document.createElement('div');
  t.className = 'msg ai typing'; t.id = 'typing';
  t.innerHTML = '<span></span><span></span><span></span>';
  chatBody.appendChild(t);
  chatBody.scrollTop = chatBody.scrollHeight;
}

function hideTyping() {
  const t = document.getElementById('typing');
  if (t) t.remove();
}

sendBtn.addEventListener('click', sendChat);
chatInput.addEventListener('keypress', e => { if (e.key === 'Enter') sendChat(); });

async function sendChat() {
  const q = chatInput.value.trim();
  if (!q) return;

  addMsg(q, true);
  chatInput.value = '';
  sendBtn.disabled = true;
  showTyping();

  chatHistory.push({ role: 'user', content: q });

  try {
    const res = await fetch(`${API}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: q,
        contractContext: currentContractContext,
        history: chatHistory.slice(-8)
      })
    });
    const data = await res.json();
    hideTyping();

    if (data.success) {
      addMsg(data.answer, false);
      chatHistory.push({ role: 'assistant', content: data.answer });
    } else {
      addMsg('عذراً، حدث خطأ: ' + data.error, false);
    }
  } catch (err) {
    hideTyping();
    addMsg('❌ تعذّر الاتصال بالخادم. تأكد أن server.js يعمل.', false);
  } finally {
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

// ─── Toast Notification ───────────────────────
function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  Object.assign(t.style, {
    position: 'fixed', bottom: '2rem', left: '50%', transform: 'translateX(-50%)',
    background: '#122540', border: '1px solid rgba(212,175,55,0.3)', color: 'white',
    padding: '0.8rem 1.8rem', borderRadius: '50px', zIndex: '9999',
    fontSize: '0.9rem', fontFamily: 'inherit', direction: 'rtl',
    boxShadow: '0 8px 30px rgba(0,0,0,0.4)', whiteSpace: 'nowrap'
  });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// ─── Animated Canvas Background ───────────────────────────────
const canvas = document.getElementById('bg-canvas');
if (canvas) {
  const ctx = canvas.getContext('2d');
  let width, height;
  let particles = [];

  // Mouse interaction
  let mouse = { x: null, y: null, radius: 150 };

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.x;
    mouse.y = e.y;
  });

  window.addEventListener('mouseout', () => {
    mouse.x = null;
    mouse.y = null;
  });

  function initCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    particles = [];
    // Increase density slightly
    const particleCount = Math.floor(width * height / 10000);
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2 + 0.5,
        baseX: Math.random() * width,
        baseY: Math.random() * height
      });
    }
  }

  function drawParticles() {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.6)'; // Gold color points

    particles.forEach((p, i) => {
      // Base movement
      p.x += p.vx;
      p.y += p.vy;

      // Bounce edges
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      // Mouse interactivity
      if (mouse.x != null && mouse.y != null) {
        let dx = mouse.x - p.x;
        let dy = mouse.y - p.y;
        let distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < mouse.radius) {
          // Repel effect
          const forceDirectionX = dx / distance;
          const forceDirectionY = dy / distance;
          const force = (mouse.radius - distance) / mouse.radius;
          const directionX = forceDirectionX * force * 2;
          const directionY = forceDirectionY * force * 2;

          p.x -= directionX;
          p.y -= directionY;

          // Connect point to mouse
          ctx.beginPath();
          ctx.strokeStyle = `rgba(212, 175, 55, ${0.4 - distance / mouse.radius})`;
          ctx.lineWidth = 1;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }

      // Draw point
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      // Connect nearby points
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x;
        const dy = p.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 100) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(136, 176, 255, ${0.2 - dist / 500})`; // Cyan lines
          ctx.lineWidth = 0.6;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
    });
    requestAnimationFrame(drawParticles);
  }

  window.addEventListener('resize', initCanvas);
  initCanvas();
  drawParticles();
}
