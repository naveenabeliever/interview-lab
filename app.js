/* Interview Lab app logic. Plain JavaScript, no libraries. */
(function () {
  'use strict';

  /* ---------- Settings the trainer can change ---------- */
  var CONFIG = {
    startDate: '2026-12-08',      // Day 1 of the 14-day plan (local date)
    formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLScXGmihld60OHsdVb4uNhxNM_nQeH00JqWS8UqD4XDJ0pN_YQ/viewform',
    aiUrl: 'https://claude.ai/new' // where students take the interview
  };

  var PLAN = [
    { from: 1, to: 1, phase: 'Launch', task: 'Class walkthrough. Watch nugget 1, install the free Claude app, and run a 3-question Trial mock by voice.' },
    { from: 2, to: 5, phase: 'Before the interview', task: 'Watch nuggets 2 to 4 and do their tasks. Complete Mock 1 (your baseline) and submit its report and chat link.' },
    { from: 6, to: 9, phase: 'In the interview', task: 'Watch nuggets 5 to 8. Complete Mock 2. Do one trio round: play candidate, interviewer and observer.' },
    { from: 10, to: 12, phase: 'After the interview', task: 'Watch nuggets 9 and 10. Send a real thank-you email to your trio interviewer and screenshot it.' },
    { from: 13, to: 14, phase: 'Final', task: 'Revise any 3 nuggets. Do the Final mock (no retakes), then write your self-review comparing Mock 1 and Final.' }
  ];
  var SUBMIT = [
    ['Launch', 'Trio names', 1],
    ['Before', 'Nugget 1 to 4 tasks, Mock 1 report', 5],
    ['In', 'Mock 2 report, trio observer form', 9],
    ['After', 'Thank-you email screenshot', 12],
    ['Final', 'Final report, Claude chat link, self-review', 14]
  ];
  var MARKS = [
    ['Final mock interview (Claude report and chat link)', 14],
    ['Mock 1 and Mock 2 completed in full (4 each)', 8],
    ['Nuggets and checklist tasks done on time', 6],
    ['Self-review: Mock 1 versus Final', 5],
    ['Trio observer form given to a peer', 4],
    ['Thank-you email', 3]
  ];
  var RUBRIC = [
    ['First impression', 'Greeting, confidence and setup in the first minute.'],
    ['Structure and clarity', 'Answers follow a clear order, such as Situation, Task, Action, Result.'],
    ['Evidence from your profile', 'Real examples from your own source code document, not generic lines.'],
    ['Basic technical accuracy', 'Finance and analytics basics explained correctly and simply.'],
    ['Fluency and language', 'Clear grammar, natural flow and few filler words.'],
    ['Composure under pressure', 'Calm, honest answers to hard or unexpected questions.'],
    ['Closing and questions', 'A strong close and a thoughtful question for the panel.']
  ];
  var MOCKS = { trial: { n: 3, label: 'Trial mock' }, mock1: { n: 10, label: 'Mock 1 (baseline)' }, mock2: { n: 10, label: 'Mock 2' }, final: { n: 10, label: 'Final mock' } };

  /* ---------- Small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('il_' + k)); localStorage.setItem('il_' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function localDate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayNumber() {
    var p = CONFIG.startDate.split('-').map(Number);
    var start = new Date(p[0], p[1] - 1, p[2]);
    var now = new Date(); now.setHours(0, 0, 0, 0);
    return Math.floor((now - start) / 864e5) + 1;
  }
  function dateOfDay(n) {
    var p = CONFIG.startDate.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2] + n - 1);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function copyText(text, msgEl) {
    function ok() { msgEl.textContent = 'Copied. Now paste it in your AI app.'; }
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; }
      document.body.removeChild(t);
      if (done) ok(); else msgEl.textContent = 'Copy did not work on this phone. Use "Download report" instead.';
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
  }
  function download(name, blob) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* ---------- Tabs ---------- */
  var tabs = document.querySelectorAll('.tab');
  function show(v) {
    tabs.forEach(function (t) { t.setAttribute('aria-selected', t.dataset.v === v ? 'true' : 'false'); });
    document.querySelectorAll('.view').forEach(function (s) { s.classList.toggle('on', s.id === 'v-' + v); });
    window.scrollTo(0, 0);
    if (v === 'home') renderHome();
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { show(t.dataset.v); }); });

  /* ---------- Home ---------- */
  ['stName', 'stRoll', 'stSpec'].forEach(function (id) {
    var el = $(id); var v = store(id); if (v) el.value = v;
    el.addEventListener('change', function () { store(id, el.value.trim()); });
    el.addEventListener('input', function () { store(id, el.value.trim()); });
  });
  function renderHome() {
    var d = dayNumber();
    var dd = Math.min(Math.max(d, 1), 14);
    var cur = PLAN.filter(function (p) { return dd >= p.from && dd <= p.to; })[0];
    $('dayTitle').textContent = d < 1 ? 'Starts on ' + dateOfDay(1) : d > 14 ? 'The 14 days are complete' : 'Day ' + d + ' of 14';
    $('phasePill').textContent = cur.phase;
    $('todayTask').textContent = d > 14 ? 'Keep practising in the Mock Room before every real interview.' : 'This phase: ' + cur.task;
    var done = store('nDone') || {};
    var mocks = store('mocks') || {};
    var nCount = Object.keys(done).length;
    var mCount = ['mock1', 'mock2', 'final'].filter(function (k) { return mocks[k]; }).length;
    var pct = Math.round((nCount + mCount) / 13 * 100);
    $('progBar').style.width = pct + '%';
    $('progText').textContent = nCount + ' of 10 nuggets done, ' + mCount + ' of 3 mocks done';
    $('planList').innerHTML = PLAN.map(function (p, i) {
      var state = d > p.to ? 'done' : (d >= p.from && d <= p.to ? 'today' : '');
      var days = p.from === p.to ? 'Day ' + p.from + ', ' + dateOfDay(p.from) : 'Days ' + p.from + ' to ' + p.to + ', ' + dateOfDay(p.from) + ' to ' + dateOfDay(p.to);
      return '<li><span class="num ' + state + '">' + (i + 1) + '</span><div><b>' + esc(p.phase) + '</b><br><small>' + esc(days) + '</small><p style="margin:.3em 0 0">' + esc(p.task) + '</p></div></li>';
    }).join('');
  }

  /* ---------- Learn ---------- */
  var NG = window.NUGGETS || [];
  var cur = null, sceneIx = 0, playing = false, sceneTimer = null;
  function renderNuggetList() {
    var d = dayNumber(), done = store('nDone') || {};
    $('nuggetList').innerHTML = NG.map(function (n) {
      var ready = !!n.scenes && d >= n.day;
      var status = done[n.id] ? '<span class="pill good">Done</span>' : ready ? '<span class="pill acc">Open</span>' : '<span class="pill">Opens ' + esc(dateOfDay(n.day)) + '</span>';
      return '<li><span class="num ' + (done[n.id] ? 'done' : '') + '">' + n.id + '</span><div style="flex:1"><small>' + esc(n.stage) + '</small><br><b>' + esc(n.title) + '</b><div style="margin-top:6px">' + status + '</div></div>' +
        (ready ? '<button class="btn ghost" data-ng="' + n.id + '">Watch</button>' : '') + '</li>';
    }).join('');
    $('nuggetList').querySelectorAll('[data-ng]').forEach(function (b) { b.addEventListener('click', function () { openNugget(+b.dataset.ng); }); });
  }
  function openNugget(id) {
    cur = NG.filter(function (n) { return n.id === id; })[0];
    if (!cur) return;
    sceneIx = 0; stopNugget();
    $('nuggetList').classList.add('hide'); $('nuggetPlayerBox').classList.remove('hide');
    $('ngTitle').textContent = 'Nugget ' + cur.id + '. ' + cur.title;
    $('ngDots').innerHTML = cur.scenes.map(function () { return '<i></i>'; }).join('');
    $('ngCheckBox').innerHTML = '<h3>Checklist</h3><ol style="padding-left:20px;margin:0">' + cur.checklist.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol>';
    $('ngTaskBox').innerHTML = '<h3>Your task</h3><p>' + esc(cur.task) + '</p>';
    drawScene();
    window.scrollTo(0, 0);
  }
  function drawScene() {
    var s = cur.scenes[sceneIx];
    $('ngStage').innerHTML = '<div class="scene-in" style="position:absolute;inset:0">' + s.svg + '</div>';
    $('ngCap').innerHTML = s.text; // trusted, authored content
    $('ngDots').querySelectorAll('i').forEach(function (d, i) { d.classList.toggle('on', i <= sceneIx); });
    $('ngPrev').disabled = sceneIx === 0;
    $('ngNext').disabled = sceneIx === cur.scenes.length - 1;
  }
  function speak(text, done) {
    if (!('speechSynthesis' in window) || !$('ngVoice').checked) { sceneTimer = setTimeout(done, 6500); return; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var v = pickVoice(); if (v) u.voice = v;
      u.rate = 0.95; u.lang = v ? v.lang : 'en-IN';
      var finished = false;
      u.onend = function () { if (!finished) { finished = true; sceneTimer = setTimeout(done, 700); } };
      u.onerror = function () { if (!finished) { finished = true; sceneTimer = setTimeout(done, 4000); } };
      speechSynthesis.speak(u);
    } catch (e) { sceneTimer = setTimeout(done, 6500); }
  }
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    var vs = speechSynthesis.getVoices() || [];
    return vs.filter(function (v) { return /en[-_]IN/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () { speechSynthesis.getVoices(); }; } catch (e) { } }
  function playScene() {
    if (!playing) return;
    drawScene();
    speak(cur.scenes[sceneIx].say, function () {
      if (!playing) return;
      if (sceneIx < cur.scenes.length - 1) { sceneIx++; playScene(); } else { stopNugget(); }
    });
  }
  function stopNugget() {
    playing = false; clearTimeout(sceneTimer);
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { }
    $('ngPlay').textContent = 'Play';
  }
  $('ngPlay').addEventListener('click', function () {
    if (playing) { stopNugget(); return; }
    if (sceneIx === cur.scenes.length - 1) sceneIx = 0;
    playing = true; $('ngPlay').textContent = 'Pause'; playScene();
  });
  $('ngNext').addEventListener('click', function () { stopNugget(); if (sceneIx < cur.scenes.length - 1) { sceneIx++; drawScene(); } });
  $('ngPrev').addEventListener('click', function () { stopNugget(); if (sceneIx > 0) { sceneIx--; drawScene(); } });
  $('backToList').addEventListener('click', function () { stopNugget(); $('nuggetPlayerBox').classList.add('hide'); $('nuggetList').classList.remove('hide'); renderNuggetList(); });
  $('ngDone').addEventListener('click', function () {
    var done = store('nDone') || {}; done[cur.id] = localDate(new Date()); store('nDone', done);
    $('ngDone').textContent = 'Marked as done'; setTimeout(function () { $('ngDone').textContent = 'Mark this nugget as done'; }, 2000);
  });

  /* ---------- Mock Room: interview inside Claude ---------- */
  ['resume', 'jd', 'mType'].forEach(function (id) {
    var el = $(id), v = store('f_' + id); if (v) el.value = v;
    el.addEventListener('input', function () { store('f_' + id, el.value); });
    el.addEventListener('change', function () { store('f_' + id, el.value); mockState(); });
  });
  function interviewPrompt() {
    var type = $('mType').value, m = MOCKS[type], n = m.n;
    var mix = n === 3 ? '1 HR question, 1 question about my resume, and 1 basic finance or business analytics question'
      : '4 HR questions, 3 questions about my resume, 2 basic finance or business analytics questions (fresher MBA level, answerable by a finance or an analytics student), and 1 polite pressure question';
    var spec = $('stSpec').value || 'Finance and Business Analytics';
    return 'Act as a senior campus recruiter taking a live ' + m.label + ' interview of an MBA fresher (' + spec + ') for the role in the job description below. I will answer by voice, using speech to text.\n\n' +
      'HOW TO RUN THE INTERVIEW\n' +
      '- Ask exactly ' + n + ' questions in total: ' + mix + '.\n' +
      '- Base resume questions on real items in my resume, and HR questions on the role and company in the job description.\n' +
      '- Ask ONE question at a time, starting with "Question 1 of ' + n + '". Then stop and wait for my answer.\n' +
      '- During the interview give no feedback, no tips and no praise. After each answer, reply only with a short neutral line (such as "Thank you.") and the next question.\n' +
      '- If an answer is very short or vague, you may ask one short follow-up before moving on. Use at most ' + (n === 3 ? 1 : 2) + ' follow-ups in the whole interview.\n' +
      '- Keep each question under 30 words, in simple spoken English, like a real panel.\n' +
      (type === 'final' ? '- Make the questions different from common textbook questions.\n' : '') +
      '- My answers come from speech to text. Ignore small recognition slips, but do judge my grammar, word choice and filler words (um, uh, like, basically, actually, you know).\n\n' +
      'AFTER MY LAST ANSWER, write my report in exactly this format, in plain text:\n\n' +
      'INTERVIEW LAB REPORT\n' +
      'Mock: ' + m.label + '\nName: ' + ($('stName').value.trim() || '(not given)') + '\nRoll number: ' + ($('stRoll').value.trim() || '(not given)') + '\nSpecialisation: ' + spec + '\n' +
      'Questions answered: (number)\n' +
      'SCORES (1 to 5, one line of reason each)\n' +
      RUBRIC.map(function (r, i) { return (i + 1) + '. ' + r[0] + ': x/5'; }).join('\n') + '\n' +
      'Total: xx/35\n' +
      'LANGUAGE: my 5 most important grammar or word-choice mistakes, quoted, each with the corrected version.\n' +
      'FILLER WORDS: count of each filler word I used, and the total.\n' +
      'ANSWER BY ANSWER: for each question, one line on what worked and one on what to improve, including fit with the job description.\n' +
      'BETTER ANSWERS: rewrite my 2 weakest answers in my own voice, using only facts from my resume. Do not invent achievements.\n' +
      'PRACTISE NEXT: the 3 most important things to practise before my next mock.\n\n' +
      'Do not write the report until I have answered all ' + n + ' questions. Start now with Question 1.\n\n' +
      'MY RESUME:\n' + ($('resume').value.trim() || '(not given)') + '\n\nJOB DESCRIPTION:\n' + ($('jd').value.trim() || '(not given)');
  }
  function mockState() {
    var mocks = store('mocks') || {}, type = $('mType').value;
    $('finalNote').classList.toggle('hide', !(type === 'final' && mocks.final));
  }
  mockState();
  $('openAI').href = CONFIG.aiUrl;
  $('copyIPrompt').addEventListener('click', function () {
    if (!$('stName').value.trim() || !$('stRoll').value.trim()) { $('copyIMsg').textContent = 'Add your name and roll number on the Home tab first.'; return; }
    if (!$('resume').value.trim() || !$('jd').value.trim()) { $('copyIMsg').textContent = 'Paste your resume and the job description first.'; return; }
    copyText(interviewPrompt(), $('copyIMsg'));
  });
  var rp = store('f_reportPaste'); if (rp) $('reportPaste').value = rp;
  $('reportPaste').addEventListener('input', function () { store('f_reportPaste', $('reportPaste').value); });
  function readReport(t) {
    var mock = (t.match(/^\s*Mock:\s*(.+)$/im) || [])[1] || '';
    var type = null;
    Object.keys(MOCKS).forEach(function (k) { if (mock.toLowerCase().indexOf(MOCKS[k].label.toLowerCase()) >= 0) type = k; });
    var tot = t.match(/Total:\s*(\d{1,2})\s*\/\s*35/i);
    return { ok: /INTERVIEW LAB REPORT/i.test(t), type: type, total: tot ? +tot[1] : null };
  }
  $('saveReport').addEventListener('click', function () {
    var t = $('reportPaste').value.trim(), r = readReport(t), msg = $('saveMsg');
    if (!t) { msg.textContent = 'Paste the report from Claude first.'; return; }
    if (!r.ok || !r.type) { msg.textContent = 'This does not look like the full report. In Claude, copy the whole last message that starts with INTERVIEW LAB REPORT.'; return; }
    var mocks = store('mocks') || {};
    if (r.type !== 'trial') { mocks[r.type] = { date: localDate(new Date()), total: r.total }; store('mocks', mocks); }
    store('report_' + r.type, t);
    msg.textContent = 'Saved: ' + MOCKS[r.type].label + (r.total !== null ? ', total ' + r.total + ' out of 35' : '') + '. Now download it or copy it for the submission form.';
    $('repActions').classList.remove('hide');
    $('repActions').dataset.type = r.type;
    mockState(); renderHome();
  });
  function repName() { return ('InterviewLab_' + ($('stRoll').value || $('stName').value || 'student') + '_' + ($('repActions').dataset.type || 'mock')).replace(/[^A-Za-z0-9_-]+/g, '_'); }
  $('dlReport').addEventListener('click', function () { download(repName() + '_report.txt', new Blob([$('reportPaste').value.trim()], { type: 'text/plain' })); $('dlMsg').textContent = 'Report saved to your Downloads folder.'; });
  $('copyReport').addEventListener('click', function () { copyText($('reportPaste').value.trim(), $('dlMsg')); });
  $('newMock').addEventListener('click', function () { $('reportPaste').value = ''; store('f_reportPaste', ''); $('saveMsg').textContent = ''; $('dlMsg').textContent = ''; $('repActions').classList.add('hide'); window.scrollTo(0, 0); });

  /* ---------- Submit and Marks ---------- */
  $('formBox').innerHTML = CONFIG.formUrl && /^https:\/\//.test(CONFIG.formUrl)
    ? '<h3>Submission form</h3><p>Open the form, choose the phase, and attach or link your work.</p><a class="btn acc" style="display:inline-flex;align-items:center;text-decoration:none" href="' + esc(CONFIG.formUrl) + '" target="_blank" rel="noopener">Open the submission form</a>'
    : '<h3>Submission form</h3><p>Your trainer will share the form link here soon. Keep your reports and chat links saved until then.</p>';
  $('subTable').innerHTML = SUBMIT.map(function (s) { return '<tr><td><b>' + esc(s[0]) + '</b></td><td>' + esc(s[1]) + '</td><td class="n">' + esc(dateOfDay(s[2])) + '</td></tr>'; }).join('');
  $('marksTable').innerHTML = MARKS.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td class="n">' + m[1] + '</td></tr>'; }).join('') + '<tr><td><b>Total</b></td><td class="n"><b>40</b></td></tr>';
  $('rubricList').innerHTML = RUBRIC.map(function (r, i) { return '<li><span class="num">' + (i + 1) + '</span><div><b>' + esc(r[0]) + '</b><br>' + esc(r[1]) + '</div></li>'; }).join('');

  /* ---------- Start ---------- */
  renderNuggetList();
  var start = (location.hash || '').replace('#', '');
  show(['home', 'learn', 'mock', 'submit', 'marks'].indexOf(start) >= 0 ? start : 'home');
})();
