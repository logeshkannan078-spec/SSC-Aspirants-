import { firebaseConfig as fileFirebaseConfig } from './firebase-config.js';

const STORAGE_KEY = 'sscDailyTrack.v1';
const FIREBASE_OVERRIDE_KEY = 'sscDailyTrack.firebaseConfig';
const EXISTING_FIREBASE_KEY = 'ssc_firebase_config';
const LEGACY_DATA_KEY = 'ssc_daily_track_v1';
const SUBJECTS = ['Maths', 'English', 'GK', 'Reasoning', 'Test', 'Analysis'];
const SUBJECT_COLORS = {
  Maths: '#f5c542', English: '#5aa9ff', GK: '#35d99a',
  Reasoning: '#c792ff', Test: '#ff9d5c', Analysis: '#ff6b9d'
};
const PLANS = {
  10: {
    targets: { Maths: 270, English: 90, GK: 90, Reasoning: 60, Test: 60, Analysis: 30 },
    blocks: [
      ['maths-concept', '7:00–9:00 AM', 'Maths', 'Maths Concept', 120],
      ['maths-pyq', '9:30–11:00 AM', 'Maths', 'Maths Timed PYQ', 90],
      ['reasoning', '11:15 AM–12:15 PM', 'Reasoning', 'Reasoning Practice', 60],
      ['english', '1:00–2:30 PM', 'English', 'English Grammar + Vocab', 90],
      ['gk', '2:45–4:15 PM', 'GK', 'GK / GS / Science / Computer', 90],
      ['maths-drill', '4:30–5:30 PM', 'Maths', 'Maths Speed Drill', 60],
      ['daily-test', '6:00–7:00 PM', 'Test', 'Daily Test (All Subjects)', 60],
      ['analysis', '7:00–7:30 PM', 'Analysis', 'Test Analysis + Error Notebook', 30]
    ]
  },
  12: {
    targets: { Maths: 300, English: 120, GK: 120, Reasoning: 90, Test: 60, Analysis: 30 },
    blocks: [
      ['maths-concept', '7:00–9:00 AM', 'Maths', 'Maths Concept', 120],
      ['maths-pyq', '9:30–11:00 AM', 'Maths', 'Maths Timed PYQ', 90],
      ['reasoning', '11:15 AM–12:45 PM', 'Reasoning', 'Reasoning Practice', 90],
      ['english', '1:30–3:30 PM', 'English', 'English Grammar + Vocab + RC', 120],
      ['gk', '3:45–5:15 PM', 'GK', 'GK / GS / Science / Computer', 90],
      ['maths-drill', '6:00–7:30 PM', 'Maths', 'Maths Speed Drill + PYQ', 90],
      ['current-affairs', '7:30–8:00 PM', 'GK', 'Current Affairs + Schemes', 30],
      ['daily-test', '8:30–9:30 PM', 'Test', 'Daily Test (All Subjects)', 60],
      ['analysis', '9:30–10:00 PM', 'Analysis', 'Test Analysis + Error Notebook', 30]
    ]
  }
};

const $ = (id) => document.getElementById(id);
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function localISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
function addDays(iso, days) {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return localISO(date);
}
function prettyDate(iso) {
  return parseISO(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtMins(mins) {
  mins = Math.round(Number(mins) || 0);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
function pct(part, total) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function defaultState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: { mode: 12 },
    checks: {},
    studySessions: [],
    revisions: [],
    mocks: [],
    sundayPlans: [],
    mistakes: [],
    legacySyllabus: {},
    legacyImportedAt: null
  };
}
function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw.settings || {}) },
    checks: raw.checks && typeof raw.checks === 'object' ? raw.checks : {},
    studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
    revisions: Array.isArray(raw.revisions) ? raw.revisions : [],
    mocks: Array.isArray(raw.mocks) ? raw.mocks : [],
    sundayPlans: Array.isArray(raw.sundayPlans) ? raw.sundayPlans : [],
    mistakes: Array.isArray(raw.mistakes) ? raw.mistakes : [],
    legacySyllabus: raw.legacySyllabus && typeof raw.legacySyllabus === 'object' ? raw.legacySyllabus : {},
    legacyImportedAt: raw.legacyImportedAt || null
  };
}
function loadLocal() {
  try { return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY))); }
  catch { return defaultState(); }
}

let state = loadLocal();
let selectedDate = localISO();
let cloud = { ready: false, user: null, saveTimer: null, saveDoc: null };

function saveState(message) {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (cloud.user && cloud.saveDoc) {
    setSync('Saving to cloud…');
    clearTimeout(cloud.saveTimer);
    cloud.saveTimer = setTimeout(async () => {
      try {
        await cloud.saveDoc(state);
        setSync('Cloud saved ✓', 'good');
      } catch (error) {
        console.error(error);
        setSync('Cloud save failed — local saved', 'bad');
      }
    }, 600);
  }
  renderAll();
  if (message) toast(message);
}
function setSync(text, kind = '') {
  const el = $('syncStatus');
  el.textContent = text;
  el.className = `pill ${kind || 'muted'}`;
}
let toastTimer;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function legacySubject(subject) {
  return subject === 'GK / GS' ? 'GK' : subject;
}
function migrateLegacyData(old) {
  if (!old || typeof old !== 'object') return 0;
  let imported = 0;
  const hasId = (list, id) => list.some((item) => item.id === id);

  Object.entries(old.days || {}).forEach(([date, day]) => {
    Object.entries(day?.hours || {}).forEach(([rawSubject, hours]) => {
      const minutes = Math.round((Number(hours) || 0) * 60);
      if (!minutes) return;
      const subject = legacySubject(rawSubject);
      const id = `legacy-day-${date}-${subject}`;
      if (hasId(state.studySessions, id)) return;
      state.studySessions.push({
        id, date, subject, topic: 'Daily study (imported)', minutes,
        questions: 0, correct: 0, notes: day.notes || 'Imported from existing SSC Daily Track',
        createdAt: `${date}T12:00:00.000Z`
      });
      imported += 1;
    });
  });

  (old.topics || []).forEach((topic) => {
    const id = `legacy-topic-${topic.id || `${topic.date}-${topic.subject}-${topic.name}`}`;
    if (hasId(state.revisions, id)) return;
    const doneStages = [1, 4, 7].filter((n) => old.revisions?.[`${topic.id}_${n}`]).length;
    state.revisions.push({
      id, subject: legacySubject(topic.subject), topic: topic.name,
      learnedDate: topic.date, notes: 'Imported from existing SSC Daily Track',
      stage: Math.min(doneStages, 3),
      status: doneStages >= 3 ? 'completed' : 'active',
      completedDates: [], createdAt: `${topic.date}T12:00:00.000Z`
    });
    imported += 1;
  });

  (old.mocks || []).forEach((mock) => {
    const id = `legacy-mock-${mock.id || `${mock.date}-${mock.name}`}`;
    if (hasId(state.mocks, id)) return;
    state.mocks.push({
      id, date: mock.date, exam: 'SSC CGL', type: 'Full Mock', subject: 'Mixed',
      name: mock.name || 'Imported mock', score: Number(mock.score) || 0,
      totalMarks: Number(mock.max) || 200, timeMinutes: '',
      attempted: (Number(mock.correct) || 0) + (Number(mock.wrong) || 0),
      correct: Number(mock.correct) || 0, wrong: Number(mock.wrong) || 0,
      skipped: Number(mock.skipped) || 0, weakTopics: '', notes: mock.notes || '',
      createdAt: `${mock.date}T12:00:00.000Z`
    });
    imported += 1;
  });

  Object.entries(old.sundays || {}).forEach(([date, sunday]) => {
    const id = `legacy-sunday-${date}`;
    if (hasId(state.sundayPlans, id)) return;
    const scores = Object.entries(sunday?.scores || {})
      .map(([subject, score]) => `${legacySubject(subject)} ${score}/50`).join(', ');
    const total = Object.values(sunday?.scores || {}).reduce((sum, score) => sum + (Number(score) || 0), 0);
    state.sundayPlans.push({
      id, date, fullMock: 'Sunday weekly test (imported)', sectionals: scores,
      revisionTopics: '', targetScore: total, totalMarks: 200,
      notes: 'Imported Sunday subject scores', done: true
    });
    imported += 1;
  });

  (old.mistakes || []).forEach((mistake) => {
    const id = `legacy-mistake-${mistake.id || `${mistake.date}-${mistake.topic}`}`;
    if (hasId(state.mistakes, id)) return;
    state.mistakes.push({ ...mistake, id, subject: legacySubject(mistake.subject) });
    imported += 1;
  });

  if (old.syllabus && typeof old.syllabus === 'object') {
    state.legacySyllabus = { ...old.syllabus, ...state.legacySyllabus };
  }
  return imported;
}
function migrateLegacyLocal() {
  if (state.legacyImportedAt) return;
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_DATA_KEY));
    const imported = migrateLegacyData(old);
    state.legacyImportedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (imported) setTimeout(() => toast(`Existing app-la irundhu ${imported} records import panniten ✓`), 400);
  } catch {
    state.legacyImportedAt = new Date().toISOString();
  }
}

function sessionsOn(date) {
  return state.studySessions.filter((s) => s.date === date);
}
function minutesOn(date, subject) {
  return sessionsOn(date)
    .filter((s) => !subject || s.subject === subject)
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
}
function minutesBetween(fromISO, toISO, subject) {
  return state.studySessions
    .filter((s) => s.date >= fromISO && s.date <= toISO && (!subject || s.subject === subject))
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
}
function revisionDueDate(rev) {
  if (rev.status === 'completed') return null;
  return addDays(rev.learnedDate, [1, 4, 7][rev.stage || 0]);
}
function dueRevisions() {
  const today = localISO();
  return state.revisions
    .filter((r) => r.status !== 'completed' && revisionDueDate(r) <= today)
    .sort((a, b) => revisionDueDate(a).localeCompare(revisionDueDate(b)));
}
function nextSundayISO(from = new Date()) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const add = (7 - date.getDay()) % 7;
  date.setDate(date.getDate() + add);
  return localISO(date);
}

function renderDashboard() {
  const mode = Number(state.settings.mode) === 10 ? 10 : 12;
  const plan = PLANS[mode];
  const totalTarget = Object.values(plan.targets).reduce((a, b) => a + b, 0);
  const done = minutesOn(selectedDate);
  $('dashDate').value = selectedDate;
  $('dashTitle').textContent = selectedDate === localISO() ? 'Today' : prettyDate(selectedDate);
  $('dashSubtitle').textContent = `${prettyDate(selectedDate)} • ${mode}-hour mode • Bath 6:30 AM • Evening walk 5:30–6:00 PM • Sleep 10:00 PM`;
  $('mode10').classList.toggle('active', mode === 10);
  $('mode12').classList.toggle('active', mode === 12);
  $('todayHours').textContent = fmtMins(done);
  $('todayTarget').textContent = ` / ${fmtMins(totalTarget)}`;
  $('todayBar').style.width = `${Math.min(100, pct(done, totalTarget))}%`;
  $('todayPercent').textContent = `${pct(done, totalTarget)}% completed • ${fmtMins(Math.max(0, totalTarget - done))} remaining`;

  $('subjectTargets').innerHTML = SUBJECTS.map((subject) => {
    const target = plan.targets[subject];
    const actual = minutesOn(selectedDate, subject);
    return `<article class="card target-card">
      <div class="subject"><span class="dot" style="background:${SUBJECT_COLORS[subject]}"></span>${subject}</div>
      <div class="hours">${fmtMins(actual)}</div>
      <div class="muted small">Target ${fmtMins(target)} • ${pct(actual, target)}%</div>
      <div class="mini-progress"><div style="width:${Math.min(100, pct(actual, target))}%;background:${SUBJECT_COLORS[subject]}"></div></div>
    </article>`;
  }).join('');

  const checked = new Set(state.checks[selectedDate] || []);
  $('checkSummary').textContent = `${checked.size}/${plan.blocks.length} done`;
  $('timetableList').innerHTML = plan.blocks.map(([id, time, subject, label, mins]) => `
    <label class="item check-item ${checked.has(id) ? 'done' : ''}">
      <span class="check-main">
        <input type="checkbox" data-check-block="${id}" ${checked.has(id) ? 'checked' : ''}>
        <span><h4>${esc(label)}</h4><p>${time} • ${subject}</p></span>
      </span>
      <span class="pill">${fmtMins(mins)}</span>
    </label>`).join('');

  const due = dueRevisions();
  $('dueBadge').textContent = due.length;
  $('dueBadge').classList.toggle('hidden', due.length === 0);
  $('dashRevisions').innerHTML = due.length ? due.slice(0, 5).map(revisionItem).join('')
    : '<div class="empty">Revision due illa. Super, queue clear.</div>';

  const sunday = nextSundayISO();
  const planForSunday = state.sundayPlans.find((p) => p.date === sunday)
    || [...state.sundayPlans].filter((p) => p.date >= localISO()).sort((a, b) => a.date.localeCompare(b.date))[0];
  $('dashSunday').innerHTML = planForSunday ? `
    <div class="item"><div><h4>${prettyDate(planForSunday.date)}</h4>
    <p>${esc(planForSunday.fullMock || 'Full mock not set')}</p>
    <p>${esc(planForSunday.sectionals || '')}</p></div>
    <span class="pill">Target ${esc(planForSunday.targetScore || '—')}/${esc(planForSunday.totalMarks || '—')}</span></div>`
    : `<div class="empty">Next Sunday (${prettyDate(sunday)}) plan innum create pannala.</div>`;

  const latest = [...state.mocks].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  $('dashMocks').innerHTML = latest.length ? latest.map(mockItem).join('')
    : '<div class="empty">Mock score innum add pannala.</div>';
}

function revisionItem(rev) {
  const due = revisionDueDate(rev);
  const today = localISO();
  const stageLabel = ['Day 1', 'Day 4', 'Day 7'][rev.stage || 0] || 'Done';
  const status = rev.status === 'completed' ? 'Completed'
    : due < today ? `Overdue • ${prettyDate(due)}`
    : due === today ? 'Due today' : `Due ${prettyDate(due)}`;
  return `<div class="item ${rev.status === 'completed' ? 'done' : due < today ? 'overdue' : ''}">
    <div>
      <h4><span class="dot" style="background:${SUBJECT_COLORS[rev.subject] || '#fff'}"></span>${esc(rev.topic)}</h4>
      <p>${esc(rev.subject)} • Learned ${prettyDate(rev.learnedDate)} • ${stageLabel} revision</p>
      <p>${status}${rev.notes ? ` • ${esc(rev.notes)}` : ''}</p>
    </div>
    <div class="item-actions">
      ${rev.status !== 'completed' ? `<button class="icon-btn" data-revision-done="${rev.id}" type="button">Done ✓</button>` : ''}
      <button class="icon-btn" data-delete-revision="${rev.id}" type="button">Delete</button>
    </div>
  </div>`;
}

function mockItem(mock) {
  const scorePct = pct(Number(mock.score), Number(mock.totalMarks));
  const accuracy = pct(Number(mock.correct), Number(mock.correct) + Number(mock.wrong));
  return `<div class="item">
    <div>
      <h4>${esc(mock.name)}</h4>
      <p>${prettyDate(mock.date)} • ${esc(mock.exam)} • ${esc(mock.type)} • ${esc(mock.subject)}</p>
      <p>Attempted ${mock.attempted || 0} • Correct ${mock.correct || 0} • Wrong ${mock.wrong || 0} • Skipped ${mock.skipped || 0}${mock.timeMinutes ? ` • ${mock.timeMinutes} mins` : ''}</p>
      ${mock.weakTopics ? `<p>Weak: ${esc(mock.weakTopics)}</p>` : ''}
      ${mock.notes ? `<p>${esc(mock.notes)}</p>` : ''}
    </div>
    <div class="item-actions">
      <span class="pill ${scorePct >= 70 ? 'good' : scorePct < 45 ? 'bad' : ''}">${mock.score}/${mock.totalMarks} • ${scorePct}%</span>
      <span class="pill">Accuracy ${accuracy}%</span>
      <button class="icon-btn" data-delete-mock="${mock.id}" type="button">Delete</button>
    </div>
  </div>`;
}

function renderStudy() {
  const date = $('recordDate').value || selectedDate;
  $('recordDate').value = date;
  const sessions = sessionsOn(date).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  const total = minutesOn(date);
  const questions = sessions.reduce((s, x) => s + (Number(x.questions) || 0), 0);
  const correct = sessions.reduce((s, x) => s + (Number(x.correct) || 0), 0);
  $('daySummary').innerHTML = `
    <span class="pill">${prettyDate(date)}</span>
    <span class="pill">Total ${fmtMins(total)}</span>
    <span class="pill">${sessions.length} sessions</span>
    <span class="pill">${questions} questions</span>
    <span class="pill">Accuracy ${pct(correct, questions)}%</span>`;
  $('studyList').innerHTML = sessions.length ? sessions.map((s) => `
    <div class="item">
      <div>
        <h4><span class="dot" style="background:${SUBJECT_COLORS[s.subject]}"></span>${esc(s.topic)}</h4>
        <p>${esc(s.subject)} • ${fmtMins(s.minutes)}${s.questions ? ` • ${s.correct}/${s.questions} correct (${pct(s.correct, s.questions)}%)` : ''}</p>
        ${s.notes ? `<p>${esc(s.notes)}</p>` : ''}
      </div>
      <div class="item-actions"><button class="icon-btn" data-delete-study="${s.id}" type="button">Delete</button></div>
    </div>`).join('')
    : '<div class="empty">Indha date-la study record illa.</div>';

  const byDay = {};
  state.studySessions.forEach((s) => { byDay[s.date] = (byDay[s.date] || 0) + (Number(s.minutes) || 0); });
  const recent = Object.entries(byDay).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
  $('recentDays').innerHTML = recent.length ? recent.map(([day, mins]) => `
    <button class="item" data-open-day="${day}" type="button" style="width:100%;text-align:left;color:inherit;cursor:pointer">
      <span><h4>${prettyDate(day)}</h4><p>${sessionsOn(day).length} sessions</p></span>
      <span class="pill">${fmtMins(mins)}</span>
    </button>`).join('')
    : '<div class="empty">Recent records illa.</div>';
}

function renderRevisions() {
  const sorted = [...state.revisions].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (b.status === 'completed' && a.status !== 'completed') return -1;
    return (revisionDueDate(a) || '9999').localeCompare(revisionDueDate(b) || '9999');
  });
  const due = dueRevisions().length;
  const completed = state.revisions.filter((r) => r.status === 'completed').length;
  $('revisionSummary').textContent = `${due} due • ${completed} completed`;
  $('revisionList').innerHTML = sorted.length ? sorted.map(revisionItem).join('')
    : '<div class="empty">Topic add panna, Day 1-4-7 revision plan automatic-a varum.</div>';
}

function renderMocks() {
  const mocks = [...state.mocks].sort((a, b) => b.date.localeCompare(a.date));
  const avg = mocks.length
    ? Math.round(mocks.reduce((s, m) => s + pct(Number(m.score), Number(m.totalMarks)), 0) / mocks.length)
    : 0;
  $('mockSummary').textContent = mocks.length ? `${mocks.length} mocks • Avg ${avg}%` : 'No mocks yet';
  $('mockList').innerHTML = mocks.length ? mocks.map(mockItem).join('')
    : '<div class="empty">First mock score add pannunga.</div>';
}

function subjectAccuracy(subject) {
  let correct = 0;
  let total = 0;
  state.studySessions.filter((s) => s.subject === subject).forEach((s) => {
    correct += Number(s.correct) || 0;
    total += Number(s.questions) || 0;
  });
  state.mocks.filter((m) => m.subject === subject).forEach((m) => {
    correct += Number(m.correct) || 0;
    total += (Number(m.correct) || 0) + (Number(m.wrong) || 0);
  });
  return { correct, total, percent: pct(correct, total) };
}

function renderAnalytics() {
  const today = localISO();
  const last7 = minutesBetween(addDays(today, -6), today);
  const last30 = minutesBetween(addDays(today, -29), today);
  const totalMocks = state.mocks.length;
  const avgMock = totalMocks
    ? Math.round(state.mocks.reduce((s, m) => s + pct(Number(m.score), Number(m.totalMarks)), 0) / totalMocks)
    : 0;
  const bestMock = totalMocks
    ? Math.max(...state.mocks.map((m) => pct(Number(m.score), Number(m.totalMarks))))
    : 0;

  let streak = 0;
  let cursor = minutesOn(today) >= 60 ? today : addDays(today, -1);
  while (minutesOn(cursor) >= 60) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  const targetMins = Number(state.settings.mode) === 10 ? 600 : 720;
  let strongDays = 0;
  for (let i = 0; i < 30; i += 1) {
    if (minutesOn(addDays(today, -i)) >= targetMins * 0.8) strongDays += 1;
  }

  $('analyticsCards').innerHTML = [
    ['Last 7 days', fmtMins(last7), `${fmtMins(last7 / 7)} / day average`],
    ['Last 30 days', fmtMins(last30), `${strongDays} strong days (80%+ target)`],
    ['Study streak', `${streak} days`, 'Minimum 1 hour study days'],
    ['Mock average', totalMocks ? `${avgMock}%` : '—', totalMocks ? `${totalMocks} mocks • Best ${bestMock}%` : 'Mock add pannunga']
  ].map(([name, value, note]) => `<article class="card stat-card">
    <div class="name">${name}</div><div class="value">${value}</div><div class="muted small">${note}</div>
  </article>`).join('');

  const from30 = addDays(today, -29);
  const subjectMins = SUBJECTS.map((subject) => [subject, minutesBetween(from30, today, subject)]);
  const maxSubject = Math.max(1, ...subjectMins.map(([, mins]) => mins));
  $('subjectBars').innerHTML = subjectMins.map(([subject, mins]) => `
    <div class="bar-row"><span><span class="dot" style="background:${SUBJECT_COLORS[subject]}"></span>${subject}</span>
      <span class="bar-track"><span class="bar-fill" style="display:block;width:${pct(mins, maxSubject)}%;background:${SUBJECT_COLORS[subject]}"></span></span>
      <strong>${fmtMins(mins)}</strong></div>`).join('');

  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const maxDay = Math.max(60, ...days.map((day) => minutesOn(day)));
  $('dailyChart').innerHTML = days.map((day) => {
    const mins = minutesOn(day);
    const label = parseISO(day).toLocaleDateString('en-IN', { weekday: 'narrow' });
    return `<div class="day-col" title="${prettyDate(day)}: ${fmtMins(mins)}">
      <div class="day-bar-wrap"><div class="day-bar" style="height:${Math.max(2, pct(mins, maxDay))}%"></div></div>
      <span>${label}<br>${Math.round(mins / 60 * 10) / 10}h</span></div>`;
  }).join('');

  $('accuracyBars').innerHTML = ['Maths', 'English', 'GK', 'Reasoning'].map((subject) => {
    const acc = subjectAccuracy(subject);
    return `<div class="bar-row"><span><span class="dot" style="background:${SUBJECT_COLORS[subject]}"></span>${subject}</span>
      <span class="bar-track"><span class="bar-fill" style="display:block;width:${acc.percent}%;background:${SUBJECT_COLORS[subject]}"></span></span>
      <strong>${acc.total ? `${acc.percent}%` : 'No data'}</strong></div>
      <p class="muted small" style="margin:-7px 0 8px 103px">${acc.correct}/${acc.total} correct</p>`;
  }).join('');

  const trend = [...state.mocks].sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  if (trend.length < 2) {
    $('mockTrend').innerHTML = '<div class="empty">Trend paaka minimum 2 mocks add pannunga.</div>';
  } else {
    const points = trend.map((m, i) => {
      const x = 20 + (i * 560) / (trend.length - 1);
      const y = 130 - pct(Number(m.score), Number(m.totalMarks)) * 1.1;
      return `${x},${y}`;
    }).join(' ');
    $('mockTrend').innerHTML = `<svg class="spark" viewBox="0 0 600 150" role="img" aria-label="Mock score trend">
      <line x1="20" y1="130" x2="580" y2="130" stroke="rgba(255,255,255,.2)"/>
      <polyline points="${points}" fill="none" stroke="#f5c542" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      ${trend.map((m, i) => {
        const x = 20 + (i * 560) / (trend.length - 1);
        const y = 130 - pct(Number(m.score), Number(m.totalMarks)) * 1.1;
        return `<circle cx="${x}" cy="${y}" r="5" fill="#ffdf7e"><title>${esc(m.name)}: ${pct(Number(m.score), Number(m.totalMarks))}%</title></circle>`;
      }).join('')}
    </svg><p class="muted small">Latest ${trend.length} mocks • Last score ${pct(Number(trend.at(-1).score), Number(trend.at(-1).totalMarks))}%</p>`;
  }

  const weakCounts = {};
  (state.mistakes || []).forEach((m) => {
    if (m.topic) weakCounts[m.topic] = (weakCounts[m.topic] || 0) + 1;
  });
  state.mocks.forEach((m) => String(m.weakTopics || '').split(',').map((x) => x.trim()).filter(Boolean)
    .forEach((topic) => { weakCounts[topic] = (weakCounts[topic] || 0) + 1; }));
  const weak = Object.entries(weakCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $('weakTopics').innerHTML = weak.length
    ? weak.map(([topic, count]) => `<span class="chip">${esc(topic)} × ${count}</span>`).join('')
    : '<span class="muted">Weak topics innum record pannala.</span>';
}

function renderSunday() {
  const plans = [...state.sundayPlans].sort((a, b) => a.date.localeCompare(b.date));
  $('sundayList').innerHTML = plans.length ? plans.map((p) => `
    <div class="item ${p.done ? 'done' : ''}">
      <div>
        <h4>${prettyDate(p.date)}</h4>
        <p><strong>Full mock:</strong> ${esc(p.fullMock || '—')}</p>
        <p><strong>Sectionals:</strong> ${esc(p.sectionals || '—')}</p>
        <p><strong>Revision:</strong> ${esc(p.revisionTopics || '—')}</p>
        ${p.notes ? `<p>${esc(p.notes)}</p>` : ''}
      </div>
      <div class="item-actions">
        <span class="pill">Target ${esc(p.targetScore || '—')}/${esc(p.totalMarks || '—')}</span>
        <button class="icon-btn" data-sunday-done="${p.id}" type="button">${p.done ? 'Undo' : 'Done ✓'}</button>
        <button class="icon-btn" data-delete-sunday="${p.id}" type="button">Delete</button>
      </div>
    </div>`).join('')
    : '<div class="empty">Sunday plan create pannunga.</div>';
}

function renderAll() {
  renderDashboard();
  renderStudy();
  renderRevisions();
  renderMocks();
  renderAnalytics();
  renderSunday();
}

function addRevision(subject, topic, learnedDate, notes = '') {
  const exists = state.revisions.some((r) => r.subject === subject
    && r.topic.toLowerCase() === topic.toLowerCase()
    && r.learnedDate === learnedDate && r.status !== 'completed');
  if (exists) return false;
  state.revisions.push({
    id: uid(), subject, topic, learnedDate, notes,
    stage: 0, status: 'active', completedDates: [], createdAt: new Date().toISOString()
  });
  return true;
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('active', panel.id === `tab-${name}`));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindEvents() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });
  document.addEventListener('click', (event) => {
    const goto = event.target.closest('[data-goto]');
    if (goto) switchTab(goto.dataset.goto);

    const openDay = event.target.closest('[data-open-day]');
    if (openDay) {
      selectedDate = openDay.dataset.openDay;
      $('recordDate').value = selectedDate;
      renderAll();
    }

    const delStudy = event.target.closest('[data-delete-study]');
    if (delStudy && confirm('Indha study session delete pannalama?')) {
      const session = state.studySessions.find((s) => s.id === delStudy.dataset.deleteStudy);
      state.studySessions = state.studySessions.filter((s) => s.id !== delStudy.dataset.deleteStudy);
      if (session?.checkId && state.checks[session.date]) {
        state.checks[session.date] = state.checks[session.date].filter((id) => id !== session.checkId);
      }
      saveState('Study session deleted');
    }

    const revDone = event.target.closest('[data-revision-done]');
    if (revDone) {
      const rev = state.revisions.find((r) => r.id === revDone.dataset.revisionDone);
      if (rev) {
        rev.completedDates = [...(rev.completedDates || []), localISO()];
        rev.stage = (rev.stage || 0) + 1;
        if (rev.stage > 2) rev.status = 'completed';
        saveState(rev.status === 'completed' ? '1-4-7 revision completed ✓' : `Next revision: ${prettyDate(revisionDueDate(rev))}`);
      }
    }
    const delRev = event.target.closest('[data-delete-revision]');
    if (delRev && confirm('Indha revision plan delete pannalama?')) {
      state.revisions = state.revisions.filter((r) => r.id !== delRev.dataset.deleteRevision);
      saveState('Revision deleted');
    }

    const delMock = event.target.closest('[data-delete-mock]');
    if (delMock && confirm('Indha mock record delete pannalama?')) {
      state.mocks = state.mocks.filter((m) => m.id !== delMock.dataset.deleteMock);
      saveState('Mock deleted');
    }

    const sundayDone = event.target.closest('[data-sunday-done]');
    if (sundayDone) {
      const plan = state.sundayPlans.find((p) => p.id === sundayDone.dataset.sundayDone);
      if (plan) { plan.done = !plan.done; saveState(plan.done ? 'Sunday test completed ✓' : 'Sunday plan reopened'); }
    }
    const delSunday = event.target.closest('[data-delete-sunday]');
    if (delSunday && confirm('Indha Sunday plan delete pannalama?')) {
      state.sundayPlans = state.sundayPlans.filter((p) => p.id !== delSunday.dataset.deleteSunday);
      saveState('Sunday plan deleted');
    }
  });

  document.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-check-block]');
    if (!checkbox) return;
    const mode = Number(state.settings.mode) === 10 ? 10 : 12;
    const block = PLANS[mode].blocks.find(([id]) => id === checkbox.dataset.checkBlock);
    if (!block) return;
    const [id, , subject, label, mins] = block;
    const checked = new Set(state.checks[selectedDate] || []);
    if (checkbox.checked) {
      checked.add(id);
      if (!state.studySessions.some((s) => s.date === selectedDate && s.checkId === id)) {
        state.studySessions.push({
          id: uid(), date: selectedDate, subject, topic: label, minutes: mins,
          questions: 0, correct: 0, notes: 'Timetable checklist', checkId: id,
          createdAt: new Date().toISOString()
        });
      }
    } else {
      checked.delete(id);
      state.studySessions = state.studySessions.filter((s) => !(s.date === selectedDate && s.checkId === id));
    }
    state.checks[selectedDate] = [...checked];
    saveState(checkbox.checked ? `${label} completed ✓` : `${label} unchecked`);
  });

  $('dashDate').addEventListener('change', (e) => { selectedDate = e.target.value || localISO(); renderAll(); });
  $('recordDate').addEventListener('change', renderStudy);
  $('mode10').addEventListener('click', () => { state.settings.mode = 10; saveState('10-hour mode selected'); });
  $('mode12').addEventListener('click', () => { state.settings.mode = 12; saveState('12-hour mode selected'); });

  $('studyForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    const questions = Number(data.questions) || 0;
    const correct = Number(data.correct) || 0;
    if (correct > questions) { toast('Correct questions, total questions vida adhigama iruka mudiyadhu'); return; }
    state.studySessions.push({
      id: uid(), date: data.date, subject: data.subject, topic: data.topic.trim(),
      minutes: Number(data.minutes), questions, correct, notes: data.notes.trim(),
      createdAt: new Date().toISOString()
    });
    let revisionMsg = '';
    if (data.createRevision && ['Maths', 'English', 'GK', 'Reasoning'].includes(data.subject)) {
      revisionMsg = addRevision(data.subject, data.topic.trim(), data.date, data.notes.trim())
        ? ' • 1-4-7 revision created' : '';
    }
    selectedDate = data.date;
    $('recordDate').value = data.date;
    event.target.reset();
    event.target.date.value = localISO();
    event.target.createRevision.checked = true;
    saveState(`Study session saved ✓${revisionMsg}`);
  });

  $('revisionForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    const created = addRevision(data.subject, data.topic.trim(), data.learnedDate, data.notes.trim());
    event.target.reset();
    event.target.learnedDate.value = localISO();
    saveState(created ? '1-4-7 revision plan created ✓' : 'Indha revision already iruku');
  });

  $('mockForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    state.mocks.push({
      id: uid(), date: data.date, exam: data.exam, type: data.type, subject: data.subject,
      name: data.name.trim(), score: Number(data.score), totalMarks: Number(data.totalMarks),
      timeMinutes: Number(data.timeMinutes) || '', attempted: Number(data.attempted) || 0,
      correct: Number(data.correct) || 0, wrong: Number(data.wrong) || 0,
      skipped: Number(data.skipped) || 0, weakTopics: data.weakTopics.trim(),
      notes: data.notes.trim(), createdAt: new Date().toISOString()
    });
    event.target.reset();
    event.target.date.value = localISO();
    event.target.totalMarks.value = 200;
    saveState('Mock score saved ✓');
  });

  $('sundayForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    const existing = state.sundayPlans.find((p) => p.date === data.date);
    const plan = {
      id: existing?.id || uid(), date: data.date, fullMock: data.fullMock.trim(),
      sectionals: data.sectionals.trim(), revisionTopics: data.revisionTopics.trim(),
      targetScore: data.targetScore, totalMarks: data.totalMarks, notes: data.notes.trim(),
      done: existing?.done || false
    };
    state.sundayPlans = existing
      ? state.sundayPlans.map((p) => (p.id === existing.id ? plan : p))
      : [...state.sundayPlans, plan];
    saveState(existing ? 'Sunday plan updated ✓' : 'Sunday plan saved ✓');
  });

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ssc-daily-track-backup-${localISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('JSON backup downloaded ✓');
  });

  $('importFile').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = normalizeState(JSON.parse(await file.text()));
      if (!confirm('Restore panna current data replace aagum. Continue pannalama?')) return;
      state = imported;
      saveState('Backup restored ✓');
    } catch {
      toast('Valid JSON backup file illa');
    } finally {
      event.target.value = '';
    }
  });

  $('resetBtn').addEventListener('click', () => {
    if (!confirm('Ella data-vum delete aagum. Confirm pannunga.')) return;
    state = defaultState();
    saveState('All data reset');
  });

  $('saveFirebaseBtn').addEventListener('click', () => {
    try {
      const parsed = JSON.parse($('firebaseConfigText').value);
      if (!parsed.apiKey || !parsed.projectId || !parsed.authDomain) throw new Error('Missing fields');
      localStorage.setItem(FIREBASE_OVERRIDE_KEY, JSON.stringify(parsed));
      localStorage.setItem(EXISTING_FIREBASE_KEY, JSON.stringify(parsed));
      location.reload();
    } catch {
      toast('Firebase config JSON correct-a paste pannunga');
    }
  });
  $('clearFirebaseBtn').addEventListener('click', () => {
    localStorage.removeItem(FIREBASE_OVERRIDE_KEY);
    localStorage.removeItem(EXISTING_FIREBASE_KEY);
    location.reload();
  });
}

function getFirebaseConfig() {
  for (const key of [EXISTING_FIREBASE_KEY, FIREBASE_OVERRIDE_KEY]) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.apiKey) return saved;
    } catch { /* try next source */ }
  }
  return fileFirebaseConfig;
}
function firebaseConfigured(config) {
  return Boolean(config?.apiKey && !String(config.apiKey).includes('YOUR_')
    && config?.projectId && !String(config.projectId).includes('YOUR_'));
}

async function initFirebase() {
  const config = getFirebaseConfig();
  const loginBtn = $('loginBtn');
  const logoutBtn = $('logoutBtn');
  if (!firebaseConfigured(config)) {
    $('firebaseStatus').textContent = 'Firebase config innum add pannala. Ippo data indha browser-la local-a save aagum.';
    setSync('Local saving');
    loginBtn.disabled = true;
    loginBtn.textContent = 'Firebase setup needed';
    loginBtn.title = 'Settings-la Firebase config add pannunga';
    return;
  }

  $('firebaseStatus').textContent = 'Firebase config ready. Google login panna cloud sync start aagum.';
  try {
    const [{ initializeApp }, authMod, fsMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
    ]);
    const app = initializeApp(config);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    cloud.ready = true;

    loginBtn.addEventListener('click', async () => {
      try {
        setSync('Opening Google login…');
        await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
      } catch (error) {
        console.error(error);
        setSync('Login failed', 'bad');
        toast('Google login mudiyala. Firebase authorized domain check pannunga.');
      }
    });
    logoutBtn.addEventListener('click', () => authMod.signOut(auth));

    authMod.onAuthStateChanged(auth, async (user) => {
      cloud.user = user;
      loginBtn.classList.toggle('hidden', Boolean(user));
      logoutBtn.classList.toggle('hidden', !user);
      $('userLabel').textContent = user ? (user.displayName || user.email || '') : '';
      if (!user) {
        cloud.saveDoc = null;
        setSync('Local saving');
        return;
      }
      const ref = fsMod.doc(db, 'users', user.uid, 'app', 'dailyTrackV3');
      cloud.saveDoc = (data) => fsMod.setDoc(ref, { data, updatedAt: data.updatedAt }, { merge: true });
      try {
        setSync('Checking cloud data…');
        const snap = await fsMod.getDoc(ref);
        if (snap.exists()) {
          const cloudState = normalizeState(snap.data().data);
          if ((cloudState.updatedAt || '') > (state.updatedAt || '')) {
            state = cloudState;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            renderAll();
            toast('Cloud data loaded ✓');
          } else {
            await cloud.saveDoc(state);
          }
        } else {
          const legacyRef = fsMod.doc(db, 'users', user.uid, 'app', 'main');
          const legacySnap = await fsMod.getDoc(legacyRef);
          if (legacySnap.exists()) {
            const imported = migrateLegacyData(legacySnap.data());
            if (imported) toast(`Cloud-la irundhu ${imported} pazhaya records import panniten ✓`);
          }
          state.legacyImportedAt = state.legacyImportedAt || new Date().toISOString();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          renderAll();
          await cloud.saveDoc(state);
        }
        setSync('Cloud saved ✓', 'good');
      } catch (error) {
        console.error(error);
        setSync('Cloud access failed — local saved', 'bad');
        toast('Firestore rules / permission check pannunga');
      }
    });
  } catch (error) {
    console.error(error);
    $('firebaseStatus').textContent = 'Firebase load aagala. Internet / config check pannunga. Local saving work aagum.';
    setSync('Local saving');
  }
}

function init() {
  const today = localISO();
  $('dashDate').value = today;
  $('recordDate').value = today;
  document.querySelector('#studyForm [name="date"]').value = today;
  document.querySelector('#revisionForm [name="learnedDate"]').value = today;
  document.querySelector('#mockForm [name="date"]').value = today;
  document.querySelector('#sundayForm [name="date"]').value = nextSundayISO();
  migrateLegacyLocal();
  const savedConfig = localStorage.getItem(EXISTING_FIREBASE_KEY) || localStorage.getItem(FIREBASE_OVERRIDE_KEY);
  if (savedConfig) $('firebaseConfigText').value = savedConfig;
  bindEvents();
  renderAll();
  initFirebase();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
