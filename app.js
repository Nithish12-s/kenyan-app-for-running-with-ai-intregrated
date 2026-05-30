// ─────────────────────────────────────────
// app.js — Main application logic
// ─────────────────────────────────────────

window.APP_STATE = {
  anthropicKey: '',
  stravaToken: '',
  goal: '10K',
  weeksToRace: 24,
  runs: [],
  runSummary: '',
  chatHistory: []
};

// ── Start App ──
async function startApp() {
  const key    = document.getElementById('anthropic-key').value.trim();
  const token  = document.getElementById('strava-token').value.trim();
  const goal   = document.querySelector('input[name="goal"]:checked')?.value || '10K';
  const weeks  = parseInt(document.getElementById('weeks-to-race').value) || 24;
  const errEl  = document.getElementById('setup-error');

  if (!key) {
    errEl.textContent = 'Please enter your Anthropic API key.';
    return;
  }

  errEl.textContent = '';
  APP_STATE.anthropicKey  = key;
  APP_STATE.stravaToken   = token;
  APP_STATE.goal          = goal;
  APP_STATE.weeksToRace   = weeks;

  document.getElementById('plan-meta').textContent =
    `Goal: ${goal} · ${weeks} weeks to race`;

  document.getElementById('setup-screen').classList.remove('active');
  document.getElementById('app-screen').classList.add('active');

  // Auto-load runs if token given
  await loadStravaData();
}

// ── Load Strava Data ──
async function loadStravaData() {
  const bar     = document.getElementById('loading-bar');
  const loadTxt = document.getElementById('loading-text');
  bar.classList.remove('hidden');
  loadTxt.textContent = 'Fetching your runs from Strava…';

  try {
    let runs;

    if (APP_STATE.stravaToken) {
      const activities = await Strava.getActivities(APP_STATE.stravaToken, 50);
      runs = Strava.filterRuns(activities);
      loadTxt.textContent = `Loaded ${runs.length} runs ✓`;
    } else {
      // Demo mode
      runs = Strava.demoRuns();
      loadTxt.textContent = `Loaded ${runs.length} demo runs ✓ (no token provided)`;
    }

    APP_STATE.runs = runs;
    APP_STATE.runSummary = Strava.buildRunSummary(runs);

    renderStats(runs);
    renderRunsList(runs);

    setTimeout(() => bar.classList.add('hidden'), 2000);

  } catch (err) {
    loadTxt.textContent = `Error: ${err.message}`;
    console.error(err);

    // Fall back to demo
    const runs = Strava.demoRuns();
    APP_STATE.runs = runs;
    APP_STATE.runSummary = Strava.buildRunSummary(runs);
    renderStats(runs);
    renderRunsList(runs);
    setTimeout(() => bar.classList.add('hidden'), 3000);
  }
}

// ── Render Stats ──
function renderStats(runs) {
  const stats = Strava.computeStats(runs);
  document.getElementById('stat-runs').textContent     = stats.totalRuns;
  document.getElementById('stat-distance').textContent = stats.totalKm;
  document.getElementById('stat-pace').textContent     = stats.avgPace;
  document.getElementById('stat-weekly').textContent   = stats.weeklyKm;
}

// ── Render Runs List ──
function renderRunsList(runs) {
  const list = document.getElementById('runs-list');
  if (!runs.length) {
    list.innerHTML = '<div class="empty-state">No runs found in the last 90 days.</div>';
    return;
  }

  list.innerHTML = runs.slice(0, 15).map(run => {
    const km    = Strava.formatDistance(run.distance);
    const pace  = Strava.formatPace(run.average_speed);
    const time  = Strava.formatTime(run.elapsed_time);
    const date  = new Date(run.start_date_local).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    const badge = Strava.classifyRun(run);

    return `<div class="run-item">
      <div>
        <div class="run-name">${escapeHtml(run.name)}</div>
        <div class="run-date">${date}</div>
      </div>
      <div class="run-stat">${km} km<span>distance</span></div>
      <div class="run-stat">${pace} /km<span>pace</span></div>
      <div>
        <span class="run-badge ${badge.cls}">${badge.label}</span>
      </div>
    </div>`;
  }).join('');
}

// ── Analyze Runs ──
async function analyzeRuns() {
  if (!APP_STATE.runSummary) {
    alert('Load your Strava runs first (Dashboard → Refresh Strava)');
    return;
  }

  showTab('analysis', document.querySelector('.nav-item:nth-child(2)'));
  const output = document.getElementById('analysis-output');

  const prompt = Coach.buildAnalysisPrompt(
    APP_STATE.runSummary,
    APP_STATE.goal,
    APP_STATE.weeksToRace
  );

  await Coach.stream(
    [{ role: 'user', content: prompt }],
    output
  );
}

// ── Generate Plan ──
async function generatePlan() {
  showTab('plan', document.querySelector('.nav-item:nth-child(3)'));
  const output = document.getElementById('plan-output');

  const summary = APP_STATE.runSummary ||
    'No Strava data available. Use general fitness assumptions for an intermediate runner.';

  const prompt = Coach.buildPlanPrompt(
    summary,
    APP_STATE.goal,
    APP_STATE.weeksToRace
  );

  await Coach.stream(
    [{ role: 'user', content: prompt }],
    output
  );
}

// ── Chat ──
async function sendChat() {
  const input = document.getElementById('chat-input');
  const text  = input.value.trim();
  if (!text) return;

  input.value = '';
  appendChatMsg(text, 'user');

  // Build context-aware messages
  const context = APP_STATE.runSummary
    ? `Context — athlete Strava data:\n${APP_STATE.runSummary}\n\nGoal: ${APP_STATE.goal}, ${APP_STATE.weeksToRace} weeks to race.\n\n`
    : '';

  // Add to history
  APP_STATE.chatHistory.push({ role: 'user', content: context + text });

  // Show typing
  const typingId = 'typing-' + Date.now();
  appendChatMsg('…', 'ai', typingId);

  try {
    const reply = await Coach.ask(APP_STATE.chatHistory);
    APP_STATE.chatHistory.push({ role: 'assistant', content: reply });
    document.getElementById(typingId)?.remove();
    appendChatMsg(reply, 'ai');
  } catch (err) {
    document.getElementById(typingId)?.remove();
    appendChatMsg(`Error: ${err.message}`, 'ai');
  }

  // Keep history to last 10 turns to avoid context bloat
  if (APP_STATE.chatHistory.length > 20) {
    APP_STATE.chatHistory = APP_STATE.chatHistory.slice(-20);
  }
}

function appendChatMsg(text, role, id) {
  const chat = document.getElementById('chat-messages');
  const div  = document.createElement('div');
  div.className = `chat-msg ${role}`;
  if (id) div.id = id;
  div.innerHTML = `
    <div class="msg-avatar">${role === 'ai' ? 'KC' : 'ME'}</div>
    <div class="msg-bubble">${Coach.formatMarkdown(escapeHtml(text))}</div>
  `;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

// ── Tab switching ──
function showTab(tabId, btnEl) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + tabId)?.classList.add('active');
  if (btnEl) btnEl.classList.add('active');
}

// ── Logout ──
function logout() {
  APP_STATE = { anthropicKey:'', stravaToken:'', goal:'10K', weeksToRace:24, runs:[], runSummary:'', chatHistory:[] };
  document.getElementById('app-screen').classList.remove('active');
  document.getElementById('setup-screen').classList.add('active');
}

// ── Helpers ──
function escapeHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}
