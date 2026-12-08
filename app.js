/* Interview Lab app logic. Plain JavaScript, no libraries. */
(function () {
  'use strict';

  /* ---------- Settings the trainer can change ---------- */
  var CONFIG = {
    startDate: '2026-12-08',      // Day 1 of the 14-day plan (local date)
    formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLScXGmihld60OHsdVb4uNhxNM_nQeH00JqWS8UqD4XDJ0pN_YQ/viewform',
    answerSeconds: 120,           // time limit per answer
    pauseSeconds: 2               // silence longer than this counts as a pause
  };

  var PLAN = [
    { from: 1, to: 1, phase: 'Launch', task: 'Class walkthrough. Watch nugget 1, check your microphone, and run a 3-question Trial mock.' },
    { from: 2, to: 5, phase: 'Before the interview', task: 'Watch nuggets 2 to 4 and do their tasks. Complete Mock 1 (your baseline) and submit its report.' },
    { from: 6, to: 9, phase: 'In the interview', task: 'Watch nuggets 5 to 8. Complete Mock 2. Do one trio round: play candidate, interviewer and observer.' },
    { from: 10, to: 12, phase: 'After the interview', task: 'Watch nuggets 9 and 10. Send a real thank-you email to your trio interviewer and screenshot it.' },
    { from: 13, to: 14, phase: 'Final', task: 'Revise any 3 nuggets. Do the Final mock (no retakes), then write your self-review comparing Mock 1 and Final.' }
  ];
  var SUBMIT = [
    ['Launch', 'Trio names', 1],
    ['Before', 'Nugget 1 to 4 tasks, Mock 1 report', 5],
    ['In', 'Mock 2 report, trio observer form', 9],
    ['After', 'Thank-you email screenshot', 12],
    ['Final', 'Final report, final audio link, self-review', 14]
  ];
  var MARKS = [
    ['Final mock interview (report, transcript, audio)', 14],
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
    ['Voice and delivery', 'Pace, pauses, pitch variation and few filler words.'],
    ['Composure under pressure', 'Calm, honest answers to hard or unexpected questions.'],
    ['Closing and questions', 'A strong close and a thoughtful question for the panel.']
  ];
  var MOCKS = { trial: { n: 3, label: 'Trial mock' }, mock1: { n: 10, label: 'Mock 1 (baseline)' }, mock2: { n: 10, label: 'Mock 2' }, final: { n: 10, label: 'Final mock' } };
  var FILLERS = ['um', 'umm', 'uh', 'uhh', 'er', 'ah', 'hmm', 'basically', 'actually', 'literally', 'like', 'you know', 'i mean', 'kind of', 'sort of', 'okay so'];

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

  /* ---------- Audio analysis ---------- */
  var A = { ctx: null, stream: null, an: null, buf: null, noise: 0.004, thresh: 0.012 };
  function rms(b) { var s = 0; for (var i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / b.length); }
  function pitchOf(b, sr) {
    // autocorrelation over a voice range of 75 to 400 Hz
    var n = Math.min(b.length, 2048), minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 75), n - 1);
    var best = 0, bestLag = -1, e0 = 0;
    for (var i = 0; i < n; i++) e0 += b[i] * b[i];
    if (e0 === 0) return 0;
    for (var lag = minLag; lag <= maxLag; lag++) {
      var s = 0; for (var j = 0; j < n - lag; j++) s += b[j] * b[j + lag];
      s = s / e0; if (s > best) { best = s; bestLag = lag; }
    }
    return best > 0.5 && bestLag > 0 ? sr / bestLag : 0;
  }
  function getMic() {
    if (A.stream && A.stream.active) return Promise.resolve(A.stream);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nomedia'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
      A.stream = s;
      var AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = A.ctx || new AC();
      var src = A.ctx.createMediaStreamSource(s);
      A.an = A.ctx.createAnalyser(); A.an.fftSize = 2048; A.buf = new Float32Array(A.an.fftSize);
      src.connect(A.an);
      return s;
    });
  }
  function readFrame() { A.an.getFloatTimeDomainData(A.buf); return A.buf; }
  function buildMeter(el) { el.innerHTML = new Array(32).join('<i></i>') + '<i></i>'; return el.querySelectorAll('i'); }
  var chkBars = buildMeter($('chkMeter')), liveBars = buildMeter($('liveMeter'));
  var levels = { chk: [], live: [] };
  function pushMeter(bars, level) {
    var key = bars === chkBars ? 'chk' : 'live', h = levels[key], n = bars.length, mid = (n - 1) / 2;
    h.unshift(Math.min(1, level * 9)); h.length = Math.min(h.length, Math.ceil(n / 2));
    for (var i = 0; i < n; i++) { var v = h[Math.round(Math.abs(i - mid))] || 0; bars[i].style.height = Math.max(4, Math.round(v * 56)) + 'px'; }
    var btn = key === 'chk' ? $('micCheck') : $('ansBtn'); btn.style.setProperty('--lv', Math.min(1, level * 9).toFixed(2));
  }
  function showWords(el, f, i) {
    el.textContent = '';
    var a = document.createElement('span'); a.textContent = f; el.appendChild(a);
    if (i) { var b = document.createElement('span'); b.className = 'interim'; b.textContent = (f ? ' ' : '') + i; el.appendChild(b); }
  }

  /* ---------- Speech recognition ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function makeRecognizer(onText) {
    if (!SR) return null;
    var r = new SR(), finalText = '', want = true;
    r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
    r.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript.trim() + ' ';
        else interim += e.results[i][0].transcript;
      }
      onText(finalText, interim);
    };
    r.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') want = false; r.lastError = e.error; };
    r.onend = function () { if (want) { try { r.start(); } catch (e) { } } };
    return {
      start: function () { try { r.start(); } catch (e) { } },
      stop: function () { want = false; try { r.stop(); } catch (e) { } },
      text: function () { return finalText.trim(); },
      error: function () { return r.lastError || ''; }
    };
  }

  /* ---------- Mic check ---------- */
  $('micCheck').addEventListener('click', function () {
    var out = $('chkOut'); out.textContent = '';
    $('chkLabel').textContent = 'Listening for 6 seconds. Speak now.';
    $('micCheck').disabled = true; $('micCheck').classList.add('live');
    var heard = '', rec = makeRecognizer(function (f, i) { heard = (f + ' ' + i).trim(); showWords(out, f, i); });
    getMic().then(function () {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      if (rec) rec.start();
      var peak = 0, t0 = Date.now();
      var iv = setInterval(function () {
        var l = rms(readFrame()); peak = Math.max(peak, l); pushMeter(chkBars, l);
        if (Date.now() - t0 > 6000) {
          clearInterval(iv); if (rec) rec.stop(); $('micCheck').classList.remove('live'); $('micCheck').style.setProperty('--lv', 0); $('chkLabel').textContent = 'Tap to check again';
          setTimeout(function () {
            var micOk = peak > 0.02, txt = heard || (rec ? rec.text() : '');
            var msg = [];
            msg.push(micOk ? 'Microphone: working.' : 'Microphone: very quiet. Move closer or check permission.');
            if (!SR) msg.push('Speech to text: not available in this browser. Use Chrome. Pace and pauses still work; word counts will not.');
            else if (txt) msg.push('Speech to text: working. I heard: "' + txt + '"');
            else msg.push('Speech to text: nothing heard yet' + (rec && rec.error() ? ' (' + rec.error() + ')' : '') + '. Try once more, a little louder. If it still fails, your report will skip word counts.');
            out.textContent = msg.join(' ');
            $('micCheck').disabled = false;
          }, 900);
        }
      }, 100);
    }).catch(function () {
      out.textContent = 'The microphone is blocked. In Chrome, tap the icon left of the address, allow Microphone, then reload the page.';
      $('micCheck').disabled = false; $('micCheck').classList.remove('live'); $('chkLabel').textContent = 'Tap to check your microphone';
    });
  });

  /* ---------- Mock setup ---------- */
  ['resume', 'jd', 'mType'].forEach(function (id) {
    var el = $(id), v = store('f_' + id); if (v) el.value = v;
    el.addEventListener('input', function () { store('f_' + id, el.value); });
    el.addEventListener('change', function () { store('f_' + id, el.value); parseQuestions(); });
  });
  function questionPrompt() {
    var m = MOCKS[$('mType').value], n = m.n;
    var mix = n === 3 ? '1 HR question, 1 question based on my resume, and 1 basic finance or analytics question'
      : '4 HR questions, 3 questions based on my resume, 2 basic finance or business analytics questions (fresher MBA level, answerable by a finance or an analytics student), and 1 polite pressure question';
    var spec = $('stSpec').value || 'Finance and Business Analytics';
    return 'You are a senior campus recruiter preparing a ' + m.label + ' interview for an MBA fresher (' + spec + ') applying for the role in the job description below.\n\n' +
      'Write exactly ' + n + ' interview questions: ' + mix + '.\n' +
      'Rules:\n- Base the resume questions on real items in my resume, and the HR questions on the role and company in the job description.\n- One question per line, numbered 1 to ' + n + '.\n- Write only the questions. No headings, no answers, no tips.\n- Keep each question under 30 words, in simple spoken English.\n' +
      (MOCKS[$('mType').value] && $('mType').value === 'final' ? '- Make these questions different from common textbook questions.\n' : '') +
      '\nMY RESUME:\n' + ($('resume').value.trim() || '(not given)') + '\n\nJOB DESCRIPTION:\n' + ($('jd').value.trim() || '(not given)');
  }
  $('copyQPrompt').addEventListener('click', function () {
    if (!$('resume').value.trim() || !$('jd').value.trim()) { $('copyQMsg').textContent = 'Paste your resume and the job description first.'; return; }
    copyText(questionPrompt(), $('copyQMsg'));
  });
  var questions = [];
  function parseQuestions() {
    var want = MOCKS[$('mType').value].n;
    var lines = $('qPaste').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var qs = [];
    lines.forEach(function (l) {
      var m = l.match(/^(?:q(?:uestion)?\s*)?(\d{1,2})\s*[.):\-]\s*(.+)$/i);
      if (m) qs.push(m[2].replace(/^\*+|\*+$/g, '').replace(/\*\*/g, '').trim());
    });
    if (!qs.length) qs = lines.filter(function (l) { return /\?\s*$/.test(l); });
    questions = qs.slice(0, want);
    var c = $('qCount');
    if (!$('qPaste').value.trim()) c.textContent = '';
    else if (questions.length < want) c.textContent = 'Found ' + questions.length + ' of ' + want + ' questions. Paste the full numbered list.';
    else c.textContent = 'Found all ' + want + ' questions. Ready.';
    $('startInterview').disabled = questions.length < want;
  }
  var qp = store('f_qPaste'); if (qp) $('qPaste').value = qp;
  $('qPaste').addEventListener('input', function () { store('f_qPaste', $('qPaste').value); parseQuestions(); });
  parseQuestions();

  /* ---------- Live interview ---------- */
  var S = null; // session
  function sayQuestion(text, then) {
    if (!('speechSynthesis' in window)) { if (then) then(); return; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text), v = pickVoice(); if (v) u.voice = v; u.rate = 0.95; u.lang = v ? v.lang : 'en-IN';
      var fired = false; function go() { if (!fired) { fired = true; if (then) then(); } }
      u.onend = go; u.onerror = go; setTimeout(go, 15000);
      speechSynthesis.speak(u);
    } catch (e) { if (then) then(); }
  }
  $('startInterview').addEventListener('click', function () {
    parseQuestions();
    if (!questions.length) return;
    var type = $('mType').value;
    if (type === 'final') {
      var mocks = store('mocks') || {};
      if (mocks.final) { $('qCount').textContent = 'You have already completed the Final mock on this phone. It allows no retakes.'; return; }
    }
    $('startInterview').disabled = true;
    getMic().then(function (stream) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      S = { type: type, qs: questions.slice(), i: 0, answers: [], chunks: [], startedAt: new Date() };
      var mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      try { S.rec = mt ? new MediaRecorder(stream, { mimeType: mt }) : new MediaRecorder(stream); S.mime = S.rec.mimeType || mt || 'audio/webm'; } catch (e) { S.rec = null; }
      if (S.rec) { S.rec.ondataavailable = function (e) { if (e.data && e.data.size) S.chunks.push(e.data); }; S.rec.start(1000); }
      ['mStep0', 'mStep1', 'mStep2'].forEach(function (id) { $(id).classList.add('hide'); });
      $('mLive').classList.remove('hide'); $('mReport').classList.add('hide');
      $('redoBtn').classList.toggle('hide', type === 'final');
      window.scrollTo(0, 0);
      calibrate(function () { askQuestion(); });
    }).catch(function () {
      $('qCount').textContent = 'The microphone is blocked. Allow it in Chrome settings and reload the page.';
      $('startInterview').disabled = false;
    });
  });
  function calibrate(done) {
    $('calibNote').classList.remove('hide'); $('liveState').textContent = 'Measuring room noise'; $('ansLabel').textContent = 'Stay silent for 2 seconds';
    $('ansBtn').disabled = true; $('repeatQ').disabled = true;
    var vals = [], t0 = Date.now();
    var iv = setInterval(function () {
      var l = rms(readFrame()); vals.push(l); pushMeter(liveBars, l);
      if (Date.now() - t0 > 2000) {
        clearInterval(iv);
        vals.sort(function (a, b) { return a - b; });
        A.noise = vals[Math.floor(vals.length / 2)] || 0.004;
        A.thresh = Math.min(Math.max(A.noise * 3, 0.008), 0.05);
        $('calibNote').classList.add('hide');
        done();
      }
    }, 100);
  }
  function askQuestion() {
    var q = S.qs[S.i];
    $('qNum').textContent = 'Question ' + (S.i + 1) + ' of ' + S.qs.length;
    $('qText').textContent = q;
    $('liveText').textContent = ''; $('typedAns').value = '';
    $('timer').textContent = fmtTime(CONFIG.answerSeconds);
    $('liveState').textContent = 'Interviewer is asking';
    $('ansLabel').textContent = 'Listen to the question'; $('ansBtn').classList.remove('live'); $('ansBtn').style.setProperty('--lv', 0); $('ansBtn').disabled = true; $('repeatQ').disabled = true; $('redoBtn').disabled = true;
    S.qAskedAt = Date.now();
    sayQuestion(q, function () {
      $('liveState').textContent = 'Your turn'; $('ansLabel').textContent = 'Tap to answer';
      $('ansBtn').disabled = false; $('repeatQ').disabled = false;
      S.qAskedAt = Date.now();
    });
  }
  $('repeatQ').addEventListener('click', function () { if (S && !S.cur) { $('repeatQ').disabled = true; sayQuestion(S.qs[S.i], function () { $('repeatQ').disabled = false; }); } });
  $('ansBtn').addEventListener('click', function () { if (!S) return; if (!S.cur) startAnswer(); else finishAnswer(); });
  $('redoBtn').addEventListener('click', function () {
    if (!S || !S.cur || S.type === 'final') return;
    stopAnswerCapture();
    S.cur = null; askQuestion();
  });
  function startAnswer() {
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { }
    var cur = S.cur = { frames: [], t0: Date.now(), waitBefore: (Date.now() - S.qAskedAt) / 1000, text: '' };
    cur.rec = makeRecognizer(function (f, i) { cur.text = f; showWords($('liveText'), f, i); });
    if (cur.rec) cur.rec.start();
    $('ansBtn').classList.add('live'); $('ansBtn').setAttribute('aria-label', 'Finish answer'); $('ansLabel').textContent = 'Listening. Tap when you finish'; $('liveState').textContent = 'Recording your answer'; $('repeatQ').disabled = true; $('redoBtn').disabled = false;
    var sr = A.ctx.sampleRate;
    cur.iv = setInterval(function () {
      var b = readFrame(), l = rms(b), t = (Date.now() - cur.t0) / 1000;
      var voiced = l > A.thresh, p = voiced ? pitchOf(b, sr) : 0;
      cur.frames.push({ t: t, l: l, v: voiced, p: p });
      pushMeter(liveBars, l);
      var left = CONFIG.answerSeconds - t;
      $('timer').textContent = fmtTime(left);
      if (left <= 0) finishAnswer();
    }, 100);
  }
  function stopAnswerCapture() {
    if (!S || !S.cur) return;
    clearInterval(S.cur.iv);
    if (S.cur.rec) S.cur.rec.stop();
  }
  function finishAnswer() {
    var cur = S.cur; if (!cur || cur.finishing) return;
    cur.finishing = true;
    clearInterval(cur.iv);
    $('ansBtn').disabled = true; $('ansBtn').classList.remove('live'); $('ansBtn').setAttribute('aria-label', 'Start answer'); $('ansLabel').textContent = 'Saving'; $('liveState').textContent = 'Saving';
    if (cur.rec) cur.rec.stop();
    setTimeout(function () {
      var text = (cur.rec ? cur.rec.text() : '') || cur.text || $('typedAns').value.trim() || '';
      S.answers.push(analyse(S.qs[S.i], cur, text.trim()));
      S.cur = null;
      S.i++;
      if (S.i < S.qs.length) askQuestion(); else endInterview();
    }, 1200);
  }
  function analyse(q, cur, text) {
    var fr = cur.frames, dur = fr.length ? fr[fr.length - 1].t : 0;
    var voicedIx = []; fr.forEach(function (f, i) { if (f.v) voicedIx.push(i); });
    var first = voicedIx.length ? fr[voicedIx[0]].t : 0, last = voicedIx.length ? fr[voicedIx[voicedIx.length - 1]].t : 0;
    var span = Math.max(0, last - first);
    // pauses: silent runs between first and last voiced frame
    var pauses = [], run = 0;
    for (var i = voicedIx[0] || 0; i <= (voicedIx[voicedIx.length - 1] || -1); i++) {
      if (!fr[i].v) run += 0.1; else { if (run >= CONFIG.pauseSeconds) pauses.push(run); run = 0; }
    }
    // pitch variation in semitones
    var ps = fr.filter(function (f) { return f.p > 0; }).map(function (f) { return 12 * Math.log2(f.p / 100); });
    var mean = ps.reduce(function (a, b) { return a + b; }, 0) / (ps.length || 1);
    var sd = ps.length > 10 ? Math.sqrt(ps.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / ps.length) : null;
    var medHz = null; if (ps.length > 10) { var hz = fr.filter(function (f) { return f.p > 0; }).map(function (f) { return f.p; }).sort(function (a, b) { return a - b; }); medHz = Math.round(hz[Math.floor(hz.length / 2)]); }
    var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    var wpm = words && span > 3 ? Math.round(words / (span / 60)) : null;
    var lower = ' ' + text.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    var fillers = {}; var fcount = 0;
    FILLERS.forEach(function (f) { var m = lower.split(' ' + f + ' ').length - 1; if (m > 0) { fillers[f] = m; fcount += m; } });
    var loud = fr.filter(function (f) { return f.v; }).map(function (f) { return f.l; });
    var avgLoud = loud.reduce(function (a, b) { return a + b; }, 0) / (loud.length || 1);
    return {
      q: q, text: text, words: words, duration: Math.round(dur), speaking: Math.round(span), startDelay: Math.round((cur.waitBefore + first) * 10) / 10,
      wpm: wpm, pauses: pauses.length, longestPause: pauses.length ? Math.round(Math.max.apply(null, pauses) * 10) / 10 : 0,
      pitchSD: sd === null ? null : Math.round(sd * 10) / 10, pitchHz: medHz, fillers: fillers, fillerCount: fcount,
      voicedShare: fr.length ? Math.round(voicedIx.length / fr.length * 100) : 0, quiet: avgLoud < A.thresh * 1.6
    };
  }
  function endInterview() {
    $('liveState').textContent = 'Finishing';
    function finish() {
      S.endedAt = new Date();
      if (S.chunks.length) S.audio = new Blob(S.chunks, { type: S.mime || 'audio/webm' });
      var mocks = store('mocks') || {};
      if (S.type !== 'trial') { mocks[S.type] = { date: localDate(S.endedAt), summary: summary(S.answers) }; store('mocks', mocks); }
      store('lastReport_' + S.type, reportText());
      showReport();
    }
    if (S.rec && S.rec.state !== 'inactive') { S.rec.onstop = finish; try { S.rec.stop(); } catch (e) { finish(); } } else finish();
  }

  /* ---------- Report ---------- */
  function summary(ans) {
    function avg(k) { var v = ans.map(function (a) { return a[k]; }).filter(function (x) { return x !== null && x !== undefined; }); return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null; }
    return {
      answers: ans.length, wpm: avg('wpm') === null ? null : Math.round(avg('wpm')), pauses: ans.reduce(function (a, b) { return a + b.pauses; }, 0),
      longestPause: Math.max.apply(null, ans.map(function (a) { return a.longestPause; }).concat([0])),
      pitchSD: avg('pitchSD'), fillers: ans.reduce(function (a, b) { return a + b.fillerCount; }, 0),
      startDelay: avg('startDelay'), speaking: Math.round(avg('speaking') || 0), words: ans.reduce(function (a, b) { return a + b.words; }, 0)
    };
  }
  function judgeWpm(w) { if (w === null) return ['No word count', 'warn']; if (w < 110) return ['Slow', 'warn']; if (w > 170) return ['Fast', 'warn']; return ['Comfortable', 'good']; }
  function judgePitch(sd) { if (sd === null) return ['Not measured', 'warn']; if (sd < 1.5) return ['Flat', 'warn']; if (sd > 6) return ['Very varied', 'warn']; return ['Lively', 'good']; }
  function judgeFill(n, words) { if (!words) return ['No word count', 'warn']; var r = n / words * 100; if (r > 5) return ['Many', 'bad']; if (r > 2) return ['Some', 'warn']; return ['Few', 'good']; }
  function judgeSpeak(s) { if (s < 20) return ['Too short', 'warn']; if (s > 110) return ['Long', 'warn']; return ['Good length', 'good']; }
  function showReport() {
    var sm = summary(S.answers);
    $('mLive').classList.add('hide'); $('mReport').classList.remove('hide');
    var w = judgeWpm(sm.wpm), p = judgePitch(sm.pitchSD), f = judgeFill(sm.fillers, sm.words), sp = judgeSpeak(sm.speaking);
    function stat(val, label, j) { return '<div class="stat"><b>' + esc(val) + '</b><span>' + esc(label) + '</span><br><span class="tag-' + j[1] + '">' + esc(j[0]) + '</span></div>'; }
    $('sumStats').innerHTML =
      stat(sm.wpm === null ? '–' : sm.wpm, 'words per minute', w) +
      stat(sm.pauses, 'pauses over ' + CONFIG.pauseSeconds + ' s (longest ' + sm.longestPause + ' s)', sm.longestPause > 5 ? ['Long silences', 'warn'] : ['Fine', 'good']) +
      stat(sm.pitchSD === null ? '–' : sm.pitchSD, 'pitch variation (semitones)', p) +
      stat(sm.fillers, 'filler words', f) +
      stat(sm.speaking + ' s', 'average answer length', sp) +
      stat(sm.startDelay === null ? '–' : sm.startDelay + ' s', 'average time before you start', sm.startDelay > 6 ? ['Slow start', 'warn'] : ['Fine', 'good']);
    var notes = [];
    notes.push('<p><b>Pace.</b> About 120 to 160 words per minute is comfortable for most listeners. These ranges are general speaking guidelines, not strict rules.</p>');
    notes.push('<p><b>Pauses.</b> A short pause to think is good. Silences longer than 5 seconds in the middle of an answer can sound unprepared.</p>');
    notes.push('<p><b>Pitch variation.</b> Below about 1.5 semitones the voice can sound flat or bored. A lively voice moves up and down naturally.</p>');
    notes.push('<p><b>Filler words.</b> Phone speech recognition often drops "um" and "uh", so your real count may be higher. Listen to your audio to check.</p>');
    if (!sm.words) notes.push('<p class="tag-warn">No words were captured. Speech to text may not work on this phone. Your pace and filler counts are missing, but pauses, pitch and timing are still measured.</p>');
    $('sumNotes').innerHTML = notes.join('');
    $('perQ').innerHTML = S.answers.map(function (a, i) {
      return '<div class="card"><small>Question ' + (i + 1) + '</small><h3 style="font-family:inherit;font-size:17px;font-weight:600;line-height:1.35">' + esc(a.q) + '</h3>' +
        '<p class="soft" style="margin:0 0 8px">' + esc((a.wpm === null ? 'pace not measured' : a.wpm + ' words/min') + ' · ' + a.speaking + ' s speaking · ' + a.pauses + (a.pauses === 1 ? ' pause' : ' pauses') + ' · pitch ' + (a.pitchSD === null ? 'not measured' : a.pitchSD) + ' · ' + a.fillerCount + ' fillers') + '</p>' +
        '<div class="transcript">' + esc(a.text || '(no transcript captured)') + '</div></div>';
    }).join('');
    $('dlAudio').disabled = !S.audio;
    window.scrollTo(0, 0);
  }
  function reportText() {
    var sm = summary(S.answers);
    var head = [
      'INTERVIEW LAB REPORT', 'Mock: ' + MOCKS[S.type].label,
      'Name: ' + ($('stName').value || '(not given)'), 'Roll number: ' + ($('stRoll').value || '(not given)'), 'Specialisation: ' + ($('stSpec').value || '(not given)'),
      'Date: ' + S.startedAt.toLocaleString('en-IN'), '',
      'SUMMARY', 'Average pace: ' + (sm.wpm === null ? 'not measured' : sm.wpm + ' words per minute'),
      'Pauses over ' + CONFIG.pauseSeconds + ' seconds: ' + sm.pauses + ' (longest ' + sm.longestPause + ' s)',
      'Pitch variation: ' + (sm.pitchSD === null ? 'not measured' : sm.pitchSD + ' semitones'),
      'Filler words: ' + sm.fillers, 'Average answer length: ' + sm.speaking + ' seconds', 'Average time before starting: ' + sm.startDelay + ' seconds', ''
    ];
    var body = S.answers.map(function (a, i) {
      var fl = Object.keys(a.fillers).map(function (k) { return k + ' x' + a.fillers[k]; }).join(', ') || 'none';
      return 'Q' + (i + 1) + ': ' + a.q + '\nMeasurements: ' + (a.wpm === null ? 'pace not measured' : a.wpm + ' wpm') + '; speaking ' + a.speaking + ' s; pauses ' + a.pauses + ' (longest ' + a.longestPause + ' s); pitch variation ' + (a.pitchSD === null ? 'n/a' : a.pitchSD) + '; fillers: ' + fl + '\nAnswer transcript: ' + (a.text || '(no transcript captured)') + '\n';
    });
    return head.concat(body).join('\n');
  }
  function feedbackPrompt() {
    return 'You are an experienced campus interview coach for MBA freshers in India. Below is my mock interview: the questions, my spoken answers (transcribed by phone speech recognition, so some words may be misheard), and measurements of my voice. Use my resume and the job description to judge fit.\n\n' +
      'Give me feedback in this order, in simple English:\n' +
      '1. Score me 1 to 5 on each: First impression; Structure and clarity; Evidence from my profile; Basic technical accuracy; Voice and delivery (use the measurements); Composure under pressure; Closing. One line of reason each.\n' +
      '2. Grammar and language: list my most important grammar or word-choice mistakes, quoted, with the corrected version. Ignore obvious speech-recognition errors.\n' +
      '3. For each answer: one line on what worked and one on what to improve, including how well it matches the job description.\n' +
      '4. Rewrite my 3 weakest answers in my own voice, using only facts from my resume. Do not invent achievements.\n' +
      '5. Voice: explain what my pace, pauses, pitch variation and filler words suggest, and give 2 exercises.\n' +
      '6. The 3 most important things to practise before my next mock.\n\n' +
      reportText() + '\n\nMY RESUME:\n' + ($('resume').value.trim() || '(not given)') + '\n\nJOB DESCRIPTION:\n' + ($('jd').value.trim() || '(not given)');
  }
  function fileBase() { return ('InterviewLab_' + ($('stRoll').value || $('stName').value || 'student') + '_' + S.type).replace(/[^A-Za-z0-9_-]+/g, '_'); }
  $('copyFPrompt').addEventListener('click', function () { copyText(feedbackPrompt(), $('copyFMsg')); });
  $('copyReport').addEventListener('click', function () { copyText(reportText(), $('dlMsg')); });
  $('dlReport').addEventListener('click', function () { download(fileBase() + '_report.txt', new Blob([reportText()], { type: 'text/plain' })); $('dlMsg').textContent = 'Report saved to your Downloads folder.'; });
  $('dlAudio').addEventListener('click', function () {
    if (!S.audio) { $('dlMsg').textContent = 'No audio was recorded on this phone.'; return; }
    var ext = /mp4/.test(S.mime) ? 'm4a' : /ogg/.test(S.mime) ? 'ogg' : 'webm';
    download(fileBase() + '_audio.' + ext, S.audio); $('dlMsg').textContent = 'Audio saved to your Downloads folder. Upload it to your Google Drive and share the link in the form.';
  });
  $('newMock').addEventListener('click', function () {
    S = null; $('mReport').classList.add('hide');
    ['mStep0', 'mStep1', 'mStep2'].forEach(function (id) { $(id).classList.remove('hide'); });
    $('qPaste').value = ''; store('f_qPaste', ''); parseQuestions(); window.scrollTo(0, 0);
  });

  /* ---------- Submit and Marks ---------- */
  $('formBox').innerHTML = CONFIG.formUrl && /^https:\/\//.test(CONFIG.formUrl)
    ? '<h3>Submission form</h3><p>Open the form, choose the phase, and attach or link your work.</p><a class="btn acc" style="display:inline-flex;align-items:center;text-decoration:none" href="' + esc(CONFIG.formUrl) + '" target="_blank" rel="noopener">Open the submission form</a>'
    : '<h3>Submission form</h3><p>Your trainer will share the form link here soon. Keep your reports and audio files saved until then.</p>';
  $('subTable').innerHTML = SUBMIT.map(function (s) { return '<tr><td><b>' + esc(s[0]) + '</b></td><td>' + esc(s[1]) + '</td><td class="n">' + esc(dateOfDay(s[2])) + '</td></tr>'; }).join('');
  $('marksTable').innerHTML = MARKS.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td class="n">' + m[1] + '</td></tr>'; }).join('') + '<tr><td><b>Total</b></td><td class="n"><b>40</b></td></tr>';
  $('rubricList').innerHTML = RUBRIC.map(function (r, i) { return '<li><span class="num">' + (i + 1) + '</span><div><b>' + esc(r[0]) + '</b><br>' + esc(r[1]) + '</div></li>'; }).join('');

  /* ---------- Start ---------- */
  renderNuggetList();
  var start = (location.hash || '').replace('#', '');
  show(['home', 'learn', 'mock', 'submit', 'marks'].indexOf(start) >= 0 ? start : 'home');
})();
/* Interview Lab app logic. Plain JavaScript, no libraries. */
(function () {
  'use strict';

  /* ---------- Settings the trainer can change ---------- */
  var CONFIG = {
    startDate: '2026-12-08',      // Day 1 of the 14-day plan (local date)
    formUrl: '',                  // Google Form link; leave empty until ready
    answerSeconds: 120,           // time limit per answer
    pauseSeconds: 2               // silence longer than this counts as a pause
  };

  var PLAN = [
    { from: 1, to: 1, phase: 'Launch', task: 'Class walkthrough. Watch nugget 1, check your microphone, and run a 3-question Trial mock.' },
    { from: 2, to: 5, phase: 'Before the interview', task: 'Watch nuggets 2 to 4 and do their tasks. Complete Mock 1 (your baseline) and submit its report.' },
    { from: 6, to: 9, phase: 'In the interview', task: 'Watch nuggets 5 to 8. Complete Mock 2. Do one trio round: play candidate, interviewer and observer.' },
    { from: 10, to: 12, phase: 'After the interview', task: 'Watch nuggets 9 and 10. Send a real thank-you email to your trio interviewer and screenshot it.' },
    { from: 13, to: 14, phase: 'Final', task: 'Revise any 3 nuggets. Do the Final mock (no retakes), then write your self-review comparing Mock 1 and Final.' }
  ];
  var SUBMIT = [
    ['Launch', 'Trio names', 1],
    ['Before', 'Nugget 1 to 4 tasks, Mock 1 report', 5],
    ['In', 'Mock 2 report, trio observer form', 9],
    ['After', 'Thank-you email screenshot', 12],
    ['Final', 'Final report, final audio link, self-review', 14]
  ];
  var MARKS = [
    ['Final mock interview (report, transcript, audio)', 14],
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
    ['Voice and delivery', 'Pace, pauses, pitch variation and few filler words.'],
    ['Composure under pressure', 'Calm, honest answers to hard or unexpected questions.'],
    ['Closing and questions', 'A strong close and a thoughtful question for the panel.']
  ];
  var MOCKS = { trial: { n: 3, label: 'Trial mock' }, mock1: { n: 10, label: 'Mock 1 (baseline)' }, mock2: { n: 10, label: 'Mock 2' }, final: { n: 10, label: 'Final mock' } };
  var FILLERS = ['um', 'umm', 'uh', 'uhh', 'er', 'ah', 'hmm', 'basically', 'actually', 'literally', 'like', 'you know', 'i mean', 'kind of', 'sort of', 'okay so'];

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

  /* ---------- Audio analysis ---------- */
  var A = { ctx: null, stream: null, an: null, buf: null, noise: 0.004, thresh: 0.012 };
  function rms(b) { var s = 0; for (var i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / b.length); }
  function pitchOf(b, sr) {
    // autocorrelation over a voice range of 75 to 400 Hz
    var n = Math.min(b.length, 2048), minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 75), n - 1);
    var best = 0, bestLag = -1, e0 = 0;
    for (var i = 0; i < n; i++) e0 += b[i] * b[i];
    if (e0 === 0) return 0;
    for (var lag = minLag; lag <= maxLag; lag++) {
      var s = 0; for (var j = 0; j < n - lag; j++) s += b[j] * b[j + lag];
      s = s / e0; if (s > best) { best = s; bestLag = lag; }
    }
    return best > 0.5 && bestLag > 0 ? sr / bestLag : 0;
  }
  function getMic() {
    if (A.stream && A.stream.active) return Promise.resolve(A.stream);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('nomedia'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
      A.stream = s;
      var AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = A.ctx || new AC();
      var src = A.ctx.createMediaStreamSource(s);
      A.an = A.ctx.createAnalyser(); A.an.fftSize = 2048; A.buf = new Float32Array(A.an.fftSize);
      src.connect(A.an);
      return s;
    });
  }
  function readFrame() { A.an.getFloatTimeDomainData(A.buf); return A.buf; }
  function buildMeter(el) { el.innerHTML = new Array(24).join('<i></i>') + '<i></i>'; return el.querySelectorAll('i'); }
  var chkBars = buildMeter($('chkMeter')), liveBars = buildMeter($('liveMeter'));
  function pushMeter(bars, level) {
    for (var i = 0; i < bars.length - 1; i++) bars[i].style.height = bars[i + 1].style.height;
    bars[bars.length - 1].style.height = Math.min(100, Math.round(level * 900)) + '%';
  }

  /* ---------- Speech recognition ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function makeRecognizer(onText) {
    if (!SR) return null;
    var r = new SR(), finalText = '', want = true;
    r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
    r.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript.trim() + ' ';
        else interim += e.results[i][0].transcript;
      }
      onText(finalText, interim);
    };
    r.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') want = false; r.lastError = e.error; };
    r.onend = function () { if (want) { try { r.start(); } catch (e) { } } };
    return {
      start: function () { try { r.start(); } catch (e) { } },
      stop: function () { want = false; try { r.stop(); } catch (e) { } },
      text: function () { return finalText.trim(); },
      error: function () { return r.lastError || ''; }
    };
  }

  /* ---------- Mic check ---------- */
  $('micCheck').addEventListener('click', function () {
    var out = $('chkOut'); out.textContent = 'Listening for 6 seconds. Speak now.';
    $('micCheck').disabled = true;
    var heard = '', rec = makeRecognizer(function (f, i) { heard = (f + ' ' + i).trim(); });
    getMic().then(function () {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      if (rec) rec.start();
      var peak = 0, t0 = Date.now();
      var iv = setInterval(function () {
        var l = rms(readFrame()); peak = Math.max(peak, l); pushMeter(chkBars, l);
        if (Date.now() - t0 > 6000) {
          clearInterval(iv); if (rec) rec.stop();
          setTimeout(function () {
            var micOk = peak > 0.02, txt = heard || (rec ? rec.text() : '');
            var msg = [];
            msg.push(micOk ? 'Microphone: working.' : 'Microphone: very quiet. Move closer or check permission.');
            if (!SR) msg.push('Speech to text: not available in this browser. Use Chrome. Pace and pauses still work; word counts will not.');
            else if (txt) msg.push('Speech to text: working. I heard: "' + txt + '"');
            else msg.push('Speech to text: nothing heard yet' + (rec && rec.error() ? ' (' + rec.error() + ')' : '') + '. Try once more, a little louder. If it still fails, your report will skip word counts.');
            out.textContent = msg.join(' ');
            $('micCheck').disabled = false;
          }, 900);
        }
      }, 100);
    }).catch(function () {
      out.textContent = 'The microphone is blocked. In Chrome, tap the icon left of the address, allow Microphone, then reload the page.';
      $('micCheck').disabled = false;
    });
  });

  /* ---------- Mock setup ---------- */
  ['resume', 'jd', 'mType'].forEach(function (id) {
    var el = $(id), v = store('f_' + id); if (v) el.value = v;
    el.addEventListener('input', function () { store('f_' + id, el.value); });
    el.addEventListener('change', function () { store('f_' + id, el.value); parseQuestions(); });
  });
  function questionPrompt() {
    var m = MOCKS[$('mType').value], n = m.n;
    var mix = n === 3 ? '1 HR question, 1 question based on my resume, and 1 basic finance or analytics question'
      : '4 HR questions, 3 questions based on my resume, 2 basic finance or business analytics questions (fresher MBA level, answerable by a finance or an analytics student), and 1 polite pressure question';
    var spec = $('stSpec').value || 'Finance and Business Analytics';
    return 'You are a senior campus recruiter preparing a ' + m.label + ' interview for an MBA fresher (' + spec + ') applying for the role in the job description below.\n\n' +
      'Write exactly ' + n + ' interview questions: ' + mix + '.\n' +
      'Rules:\n- Base the resume questions on real items in my resume, and the HR questions on the role and company in the job description.\n- One question per line, numbered 1 to ' + n + '.\n- Write only the questions. No headings, no answers, no tips.\n- Keep each question under 30 words, in simple spoken English.\n' +
      (MOCKS[$('mType').value] && $('mType').value === 'final' ? '- Make these questions different from common textbook questions.\n' : '') +
      '\nMY RESUME:\n' + ($('resume').value.trim() || '(not given)') + '\n\nJOB DESCRIPTION:\n' + ($('jd').value.trim() || '(not given)');
  }
  $('copyQPrompt').addEventListener('click', function () {
    if (!$('resume').value.trim() || !$('jd').value.trim()) { $('copyQMsg').textContent = 'Paste your resume and the job description first.'; return; }
    copyText(questionPrompt(), $('copyQMsg'));
  });
  var questions = [];
  function parseQuestions() {
    var want = MOCKS[$('mType').value].n;
    var lines = $('qPaste').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var qs = [];
    lines.forEach(function (l) {
      var m = l.match(/^(?:q(?:uestion)?\s*)?(\d{1,2})\s*[.):\-]\s*(.+)$/i);
      if (m) qs.push(m[2].replace(/^\*+|\*+$/g, '').replace(/\*\*/g, '').trim());
    });
    if (!qs.length) qs = lines.filter(function (l) { return /\?\s*$/.test(l); });
    questions = qs.slice(0, want);
    var c = $('qCount');
    if (!$('qPaste').value.trim()) c.textContent = '';
    else if (questions.length < want) c.textContent = 'Found ' + questions.length + ' of ' + want + ' questions. Paste the full numbered list.';
    else c.textContent = 'Found all ' + want + ' questions. Ready.';
    $('startInterview').disabled = questions.length < want;
  }
  var qp = store('f_qPaste'); if (qp) $('qPaste').value = qp;
  $('qPaste').addEventListener('input', function () { store('f_qPaste', $('qPaste').value); parseQuestions(); });
  parseQuestions();

  /* ---------- Live interview ---------- */
  var S = null; // session
  function sayQuestion(text, then) {
    if (!('speechSynthesis' in window)) { if (then) then(); return; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text), v = pickVoice(); if (v) u.voice = v; u.rate = 0.95; u.lang = v ? v.lang : 'en-IN';
      var fired = false; function go() { if (!fired) { fired = true; if (then) then(); } }
      u.onend = go; u.onerror = go; setTimeout(go, 15000);
      speechSynthesis.speak(u);
    } catch (e) { if (then) then(); }
  }
  $('startInterview').addEventListener('click', function () {
    parseQuestions();
    if (!questions.length) return;
    var type = $('mType').value;
    if (type === 'final') {
      var mocks = store('mocks') || {};
      if (mocks.final) { $('qCount').textContent = 'You have already completed the Final mock on this phone. It allows no retakes.'; return; }
    }
    $('startInterview').disabled = true;
    getMic().then(function (stream) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      S = { type: type, qs: questions.slice(), i: 0, answers: [], chunks: [], startedAt: new Date() };
      var mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      try { S.rec = mt ? new MediaRecorder(stream, { mimeType: mt }) : new MediaRecorder(stream); S.mime = S.rec.mimeType || mt || 'audio/webm'; } catch (e) { S.rec = null; }
      if (S.rec) { S.rec.ondataavailable = function (e) { if (e.data && e.data.size) S.chunks.push(e.data); }; S.rec.start(1000); }
      ['mStep0', 'mStep1', 'mStep2'].forEach(function (id) { $(id).classList.add('hide'); });
      $('mLive').classList.remove('hide'); $('mReport').classList.add('hide');
      $('redoBtn').classList.toggle('hide', type === 'final');
      window.scrollTo(0, 0);
      calibrate(function () { askQuestion(); });
    }).catch(function () {
      $('qCount').textContent = 'The microphone is blocked. Allow it in Chrome settings and reload the page.';
      $('startInterview').disabled = false;
    });
  });
  function calibrate(done) {
    $('calibNote').classList.remove('hide'); $('liveState').textContent = 'Measuring room noise';
    $('ansBtn').disabled = true; $('repeatQ').disabled = true;
    var vals = [], t0 = Date.now();
    var iv = setInterval(function () {
      var l = rms(readFrame()); vals.push(l); pushMeter(liveBars, l);
      if (Date.now() - t0 > 2000) {
        clearInterval(iv);
        vals.sort(function (a, b) { return a - b; });
        A.noise = vals[Math.floor(vals.length / 2)] || 0.004;
        A.thresh = Math.min(Math.max(A.noise * 3, 0.008), 0.05);
        $('calibNote').classList.add('hide');
        done();
      }
    }, 100);
  }
  function askQuestion() {
    var q = S.qs[S.i];
    $('qNum').textContent = 'Question ' + (S.i + 1) + ' of ' + S.qs.length;
    $('qText').textContent = q;
    $('liveText').textContent = '';
    $('timer').textContent = fmtTime(CONFIG.answerSeconds);
    $('liveState').textContent = 'Interviewer is asking';
    $('ansBtn').textContent = 'Start answer'; $('ansBtn').disabled = true; $('repeatQ').disabled = true; $('redoBtn').disabled = true;
    S.qAskedAt = Date.now();
    sayQuestion(q, function () {
      $('liveState').textContent = 'Your turn';
      $('ansBtn').disabled = false; $('repeatQ').disabled = false;
      S.qAskedAt = Date.now();
    });
  }
  $('repeatQ').addEventListener('click', function () { if (S && !S.cur) { $('repeatQ').disabled = true; sayQuestion(S.qs[S.i], function () { $('repeatQ').disabled = false; }); } });
  $('ansBtn').addEventListener('click', function () { if (!S) return; if (!S.cur) startAnswer(); else finishAnswer(); });
  $('redoBtn').addEventListener('click', function () {
    if (!S || !S.cur || S.type === 'final') return;
    stopAnswerCapture();
    S.cur = null; askQuestion();
  });
  function startAnswer() {
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { }
    var cur = S.cur = { frames: [], t0: Date.now(), waitBefore: (Date.now() - S.qAskedAt) / 1000, text: '' };
    cur.rec = makeRecognizer(function (f, i) { cur.text = f; $('liveText').textContent = (f + ' ' + i).trim(); });
    if (cur.rec) cur.rec.start();
    $('ansBtn').textContent = 'Done'; $('liveState').textContent = 'Recording your answer'; $('repeatQ').disabled = true; $('redoBtn').disabled = false;
    var sr = A.ctx.sampleRate;
    cur.iv = setInterval(function () {
      var b = readFrame(), l = rms(b), t = (Date.now() - cur.t0) / 1000;
      var voiced = l > A.thresh, p = voiced ? pitchOf(b, sr) : 0;
      cur.frames.push({ t: t, l: l, v: voiced, p: p });
      pushMeter(liveBars, l);
      var left = CONFIG.answerSeconds - t;
      $('timer').textContent = fmtTime(left);
      if (left <= 0) finishAnswer();
    }, 100);
  }
  function stopAnswerCapture() {
    if (!S || !S.cur) return;
    clearInterval(S.cur.iv);
    if (S.cur.rec) S.cur.rec.stop();
  }
  function finishAnswer() {
    var cur = S.cur; if (!cur || cur.finishing) return;
    cur.finishing = true;
    clearInterval(cur.iv);
    $('ansBtn').disabled = true; $('liveState').textContent = 'Saving';
    if (cur.rec) cur.rec.stop();
    setTimeout(function () {
      var text = (cur.rec ? cur.rec.text() : '') || cur.text || '';
      S.answers.push(analyse(S.qs[S.i], cur, text.trim()));
      S.cur = null;
      S.i++;
      if (S.i < S.qs.length) askQuestion(); else endInterview();
    }, 1200);
  }
  function analyse(q, cur, text) {
    var fr = cur.frames, dur = fr.length ? fr[fr.length - 1].t : 0;
    var voicedIx = []; fr.forEach(function (f, i) { if (f.v) voicedIx.push(i); });
    var first = voicedIx.length ? fr[voicedIx[0]].t : 0, last = voicedIx.length ? fr[voicedIx[voicedIx.length - 1]].t : 0;
    var span = Math.max(0, last - first);
    // pauses: silent runs between first and last voiced frame
    var pauses = [], run = 0;
    for (var i = voicedIx[0] || 0; i <= (voicedIx[voicedIx.length - 1] || -1); i++) {
      if (!fr[i].v) run += 0.1; else { if (run >= CONFIG.pauseSeconds) pauses.push(run); run = 0; }
    }
    // pitch variation in semitones
    var ps = fr.filter(function (f) { return f.p > 0; }).map(function (f) { return 12 * Math.log2(f.p / 100); });
    var mean = ps.reduce(function (a, b) { return a + b; }, 0) / (ps.length || 1);
    var sd = ps.length > 10 ? Math.sqrt(ps.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / ps.length) : null;
    var medHz = null; if (ps.length > 10) { var hz = fr.filter(function (f) { return f.p > 0; }).map(function (f) { return f.p; }).sort(function (a, b) { return a - b; }); medHz = Math.round(hz[Math.floor(hz.length / 2)]); }
    var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    var wpm = words && span > 3 ? Math.round(words / (span / 60)) : null;
    var lower = ' ' + text.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    var fillers = {}; var fcount = 0;
    FILLERS.forEach(function (f) { var m = lower.split(' ' + f + ' ').length - 1; if (m > 0) { fillers[f] = m; fcount += m; } });
    var loud = fr.filter(function (f) { return f.v; }).map(function (f) { return f.l; });
    var avgLoud = loud.reduce(function (a, b) { return a + b; }, 0) / (loud.length || 1);
    return {
      q: q, text: text, words: words, duration: Math.round(dur), speaking: Math.round(span), startDelay: Math.round((cur.waitBefore + first) * 10) / 10,
      wpm: wpm, pauses: pauses.length, longestPause: pauses.length ? Math.round(Math.max.apply(null, pauses) * 10) / 10 : 0,
      pitchSD: sd === null ? null : Math.round(sd * 10) / 10, pitchHz: medHz, fillers: fillers, fillerCount: fcount,
      voicedShare: fr.length ? Math.round(voicedIx.length / fr.length * 100) : 0, quiet: avgLoud < A.thresh * 1.6
    };
  }
  function endInterview() {
    $('liveState').textContent = 'Finishing';
    function finish() {
      S.endedAt = new Date();
      if (S.chunks.length) S.audio = new Blob(S.chunks, { type: S.mime || 'audio/webm' });
      var mocks = store('mocks') || {};
      if (S.type !== 'trial') { mocks[S.type] = { date: localDate(S.endedAt), summary: summary(S.answers) }; store('mocks', mocks); }
      store('lastReport_' + S.type, reportText());
      showReport();
    }
    if (S.rec && S.rec.state !== 'inactive') { S.rec.onstop = finish; try { S.rec.stop(); } catch (e) { finish(); } } else finish();
  }

  /* ---------- Report ---------- */
  function summary(ans) {
    function avg(k) { var v = ans.map(function (a) { return a[k]; }).filter(function (x) { return x !== null && x !== undefined; }); return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null; }
    return {
      answers: ans.length, wpm: avg('wpm') === null ? null : Math.round(avg('wpm')), pauses: ans.reduce(function (a, b) { return a + b.pauses; }, 0),
      longestPause: Math.max.apply(null, ans.map(function (a) { return a.longestPause; }).concat([0])),
      pitchSD: avg('pitchSD'), fillers: ans.reduce(function (a, b) { return a + b.fillerCount; }, 0),
      startDelay: avg('startDelay'), speaking: Math.round(avg('speaking') || 0), words: ans.reduce(function (a, b) { return a + b.words; }, 0)
    };
  }
  function judgeWpm(w) { if (w === null) return ['No word count', 'warn']; if (w < 110) return ['Slow', 'warn']; if (w > 170) return ['Fast', 'warn']; return ['Comfortable', 'good']; }
  function judgePitch(sd) { if (sd === null) return ['Not measured', 'warn']; if (sd < 1.5) return ['Flat', 'warn']; if (sd > 6) return ['Very varied', 'warn']; return ['Lively', 'good']; }
  function judgeFill(n, words) { if (!words) return ['No word count', 'warn']; var r = n / words * 100; if (r > 5) return ['Many', 'bad']; if (r > 2) return ['Some', 'warn']; return ['Few', 'good']; }
  function judgeSpeak(s) { if (s < 20) return ['Too short', 'warn']; if (s > 110) return ['Long', 'warn']; return ['Good length', 'good']; }
  function showReport() {
    var sm = summary(S.answers);
    $('mLive').classList.add('hide'); $('mReport').classList.remove('hide');
    var w = judgeWpm(sm.wpm), p = judgePitch(sm.pitchSD), f = judgeFill(sm.fillers, sm.words), sp = judgeSpeak(sm.speaking);
    function stat(val, label, j) { return '<div class="stat"><b>' + esc(val) + '</b><span>' + esc(label) + '</span><br><span class="tag-' + j[1] + '">' + esc(j[0]) + '</span></div>'; }
    $('sumStats').innerHTML =
      stat(sm.wpm === null ? '–' : sm.wpm, 'words per minute', w) +
      stat(sm.pauses, 'pauses over ' + CONFIG.pauseSeconds + ' s (longest ' + sm.longestPause + ' s)', sm.longestPause > 5 ? ['Long silences', 'warn'] : ['Fine', 'good']) +
      stat(sm.pitchSD === null ? '–' : sm.pitchSD, 'pitch variation (semitones)', p) +
      stat(sm.fillers, 'filler words', f) +
      stat(sm.speaking + ' s', 'average answer length', sp) +
      stat(sm.startDelay === null ? '–' : sm.startDelay + ' s', 'average time before you start', sm.startDelay > 6 ? ['Slow start', 'warn'] : ['Fine', 'good']);
    var notes = [];
    notes.push('<p><b>Pace.</b> About 120 to 160 words per minute is comfortable for most listeners. These ranges are general speaking guidelines, not strict rules.</p>');
    notes.push('<p><b>Pauses.</b> A short pause to think is good. Silences longer than 5 seconds in the middle of an answer can sound unprepared.</p>');
    notes.push('<p><b>Pitch variation.</b> Below about 1.5 semitones the voice can sound flat or bored. A lively voice moves up and down naturally.</p>');
    notes.push('<p><b>Filler words.</b> Phone speech recognition often drops "um" and "uh", so your real count may be higher. Listen to your audio to check.</p>');
    if (!sm.words) notes.push('<p class="tag-warn">No words were captured. Speech to text may not work on this phone. Your pace and filler counts are missing, but pauses, pitch and timing are still measured.</p>');
    $('sumNotes').innerHTML = notes.join('');
    $('perQ').innerHTML = S.answers.map(function (a, i) {
      return '<div class="card"><small>Question ' + (i + 1) + '</small><h3 style="font-family:inherit;font-size:17px;font-weight:600;line-height:1.35">' + esc(a.q) + '</h3>' +
        '<p class="soft" style="margin:0 0 8px">' + esc((a.wpm === null ? 'pace not measured' : a.wpm + ' words/min') + ' · ' + a.speaking + ' s speaking · ' + a.pauses + (a.pauses === 1 ? ' pause' : ' pauses') + ' · pitch ' + (a.pitchSD === null ? 'not measured' : a.pitchSD) + ' · ' + a.fillerCount + ' fillers') + '</p>' +
        '<div class="transcript">' + esc(a.text || '(no transcript captured)') + '</div></div>';
    }).join('');
    $('dlAudio').disabled = !S.audio;
    window.scrollTo(0, 0);
  }
  function reportText() {
    var sm = summary(S.answers);
    var head = [
      'INTERVIEW LAB REPORT', 'Mock: ' + MOCKS[S.type].label,
      'Name: ' + ($('stName').value || '(not given)'), 'Roll number: ' + ($('stRoll').value || '(not given)'), 'Specialisation: ' + ($('stSpec').value || '(not given)'),
      'Date: ' + S.startedAt.toLocaleString('en-IN'), '',
      'SUMMARY', 'Average pace: ' + (sm.wpm === null ? 'not measured' : sm.wpm + ' words per minute'),
      'Pauses over ' + CONFIG.pauseSeconds + ' seconds: ' + sm.pauses + ' (longest ' + sm.longestPause + ' s)',
      'Pitch variation: ' + (sm.pitchSD === null ? 'not measured' : sm.pitchSD + ' semitones'),
      'Filler words: ' + sm.fillers, 'Average answer length: ' + sm.speaking + ' seconds', 'Average time before starting: ' + sm.startDelay + ' seconds', ''
    ];
    var body = S.answers.map(function (a, i) {
      var fl = Object.keys(a.fillers).map(function (k) { return k + ' x' + a.fillers[k]; }).join(', ') || 'none';
      return 'Q' + (i + 1) + ': ' + a.q + '\nMeasurements: ' + (a.wpm === null ? 'pace not measured' : a.wpm + ' wpm') + '; speaking ' + a.speaking + ' s; pauses ' + a.pauses + ' (longest ' + a.longestPause + ' s); pitch variation ' + (a.pitchSD === null ? 'n/a' : a.pitchSD) + '; fillers: ' + fl + '\nAnswer transcript: ' + (a.text || '(no transcript captured)') + '\n';
    });
    return head.concat(body).join('\n');
  }
  function feedbackPrompt() {
    return 'You are an experienced campus interview coach for MBA freshers in India. Below is my mock interview: the questions, my spoken answers (transcribed by phone speech recognition, so some words may be misheard), and measurements of my voice. Use my resume and the job description to judge fit.\n\n' +
      'Give me feedback in this order, in simple English:\n' +
      '1. Score me 1 to 5 on each: First impression; Structure and clarity; Evidence from my profile; Basic technical accuracy; Voice and delivery (use the measurements); Composure under pressure; Closing. One line of reason each.\n' +
      '2. Grammar and language: list my most important grammar or word-choice mistakes, quoted, with the corrected version. Ignore obvious speech-recognition errors.\n' +
      '3. For each answer: one line on what worked and one on what to improve, including how well it matches the job description.\n' +
      '4. Rewrite my 3 weakest answers in my own voice, using only facts from my resume. Do not invent achievements.\n' +
      '5. Voice: explain what my pace, pauses, pitch variation and filler words suggest, and give 2 exercises.\n' +
      '6. The 3 most important things to practise before my next mock.\n\n' +
      reportText() + '\n\nMY RESUME:\n' + ($('resume').value.trim() || '(not given)') + '\n\nJOB DESCRIPTION:\n' + ($('jd').value.trim() || '(not given)');
  }
  function fileBase() { return ('InterviewLab_' + ($('stRoll').value || $('stName').value || 'student') + '_' + S.type).replace(/[^A-Za-z0-9_-]+/g, '_'); }
  $('copyFPrompt').addEventListener('click', function () { copyText(feedbackPrompt(), $('copyFMsg')); });
  $('copyReport').addEventListener('click', function () { copyText(reportText(), $('dlMsg')); });
  $('dlReport').addEventListener('click', function () { download(fileBase() + '_report.txt', new Blob([reportText()], { type: 'text/plain' })); $('dlMsg').textContent = 'Report saved to your Downloads folder.'; });
  $('dlAudio').addEventListener('click', function () {
    if (!S.audio) { $('dlMsg').textContent = 'No audio was recorded on this phone.'; return; }
    var ext = /mp4/.test(S.mime) ? 'm4a' : /ogg/.test(S.mime) ? 'ogg' : 'webm';
    download(fileBase() + '_audio.' + ext, S.audio); $('dlMsg').textContent = 'Audio saved to your Downloads folder. Upload it to your Google Drive and share the link in the form.';
  });
  $('newMock').addEventListener('click', function () {
    S = null; $('mReport').classList.add('hide');
    ['mStep0', 'mStep1', 'mStep2'].forEach(function (id) { $(id).classList.remove('hide'); });
    $('qPaste').value = ''; store('f_qPaste', ''); parseQuestions(); window.scrollTo(0, 0);
  });

  /* ---------- Submit and Marks ---------- */
  $('formBox').innerHTML = CONFIG.formUrl && /^https:\/\//.test(CONFIG.formUrl)
    ? '<h3>Submission form</h3><p>Open the form, choose the phase, and attach or link your work.</p><a class="btn acc" style="display:inline-flex;align-items:center;text-decoration:none" href="' + esc(CONFIG.formUrl) + '" target="_blank" rel="noopener">Open the submission form</a>'
    : '<h3>Submission form</h3><p>Your trainer will share the form link here soon. Keep your reports and audio files saved until then.</p>';
  $('subTable').innerHTML = SUBMIT.map(function (s) { return '<tr><td><b>' + esc(s[0]) + '</b></td><td>' + esc(s[1]) + '</td><td class="n">' + esc(dateOfDay(s[2])) + '</td></tr>'; }).join('');
  $('marksTable').innerHTML = MARKS.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td class="n">' + m[1] + '</td></tr>'; }).join('') + '<tr><td><b>Total</b></td><td class="n"><b>40</b></td></tr>';
  $('rubricList').innerHTML = RUBRIC.map(function (r, i) { return '<li><span class="num">' + (i + 1) + '</span><div><b>' + esc(r[0]) + '</b><br>' + esc(r[1]) + '</div></li>'; }).join('');

  /* ---------- Start ---------- */
  renderNuggetList();
  var start = (location.hash || '').replace('#', '');
  show(['home', 'learn', 'mock', 'submit', 'marks'].indexOf(start) >= 0 ? start : 'home');
})();
