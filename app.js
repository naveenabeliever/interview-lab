/* Interview Lab app: navigation, student details, videos with watch tracking, Mock Room. */
(function () {
const $ = id => document.getElementById(id);
const C = window.CONFIG;
const LS = {
  get(k, d) { try { const v = localStorage.getItem("il_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("il_" + k, JSON.stringify(v)); } catch (e) {} }
};
const SS = {
  get(k, d) { try { const v = sessionStorage.getItem("il_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { if (v == null) sessionStorage.removeItem("il_" + k); else sessionStorage.setItem("il_" + k, JSON.stringify(v)); } catch (e) {} }
};
const authNow = () => { const a = SS.get("auth", null), st = LS.get("student", null); return a && st && a.roll === st.roll ? a : null; };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const allVideos = () => C.segments.flatMap(s => s.videos.map(v => Object.assign({ seg: s.id, segTitle: s.title }, v)));

/* ---------- tracking (Google Apps Script, see tracker.gs) ---------- */
function track(type, item, value, extra) {
  const st = LS.get("student", null);
  if (!C.trackUrl || !st) return;
  const q = LS.get("queue", []);
  q.push(Object.assign({ roll: st.roll, name: st.name, spec: st.spec, type, item, value, at: new Date().toISOString() }, extra || {}));
  LS.set("queue", q.slice(-200));
  flush();
}
let flushing = false;
/* saved progress that follows the student to any laptop (videos, resume points, finished mocks) */
function stateBody() {
  const st = authNow();
  if (!st || !LS.get("dirty", 0)) return null;
  return { roll: st.roll, name: st.name, data: { watch: LS.get("watch", {}), pos: LS.get("pos", {}), results: LS.get("results", {}), codes: LS.get("codes", {}) } };
}
function markDirty(now) { LS.set("dirty", 1); clearTimeout(markDirty.h); markDirty.h = setTimeout(flush, now ? 50 : 4000); }
function mergeIn(d) {
  if (!d) return { videos: 0, mocks: 0 };
  const w = LS.get("watch", {}), pos = LS.get("pos", {}), res = LS.get("results", {});
  Object.keys(d.watch || {}).forEach(k => { w[k] = Math.max(Number(w[k]) || 0, Number(d.watch[k]) || 0); });
  Object.keys(d.pos || {}).forEach(k => { if (!(k in pos)) pos[k] = d.pos[k]; });
  Object.keys(d.results || {}).forEach(m => { const x = d.results[m], y = res[m]; if (x && (!y || String(x.made_at || "") > String(y.made_at || ""))) res[m] = x; });
  const codes = LS.get("codes", {});
  Object.keys(d.codes || {}).forEach(m => { const have = codes[m] || []; (d.codes[m] || []).forEach(x => { if (x && x.code && !have.some(y => y.code === x.code)) have.push(x); }); codes[m] = have; });
  LS.set("watch", w); LS.set("pos", pos); LS.set("results", res); LS.set("codes", codes);
  return { videos: Object.values(w).filter(v => v >= C.watchedAt).length, mocks: Object.keys(res).length };
}
async function fetchState(a) {
  if (!C.trackUrl) return { status: "offline" };
  const r = await fetch(`${C.trackUrl}?roll=${encodeURIComponent(a.roll)}&name=${encodeURIComponent(a.name)}&pw=${encodeURIComponent(a.pw || "")}`);
  return r.json();
}
function postBody() {
  const a = authNow(); if (!a) return null;
  const q = LS.get("queue", []).filter(e => e.roll === a.roll), state = stateBody();
  if (!q.length && !state) return null;
  return { q, state, body: JSON.stringify({ auth: { roll: a.roll, name: a.name, pw: a.pw }, events: q, state }) };
}
async function flush() {
  if (flushing || !C.trackUrl) return;
  const pb = postBody(); if (!pb) return;
  const { q, state } = pb;
  flushing = true;
  try {
    await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: pb.body });
    LS.set("queue", LS.get("queue", []).filter(e => !q.includes(e)).filter(e => !q.some(x => x.at === e.at && x.type === e.type && x.item === e.item)));
    if (state) LS.set("dirty", 0);
  } catch (e) { /* offline: keep the queue and try again later */ }
  flushing = false;
}
window.addEventListener("online", flush);
window.addEventListener("pagehide", () => {
  if (!C.trackUrl || !navigator.sendBeacon) return;
  const pb = postBody(); if (!pb) return;
  if (navigator.sendBeacon(C.trackUrl, new Blob([pb.body], { type: "text/plain;charset=utf-8" }))) { LS.set("queue", []); LS.set("dirty", 0); }
});
setTimeout(flush, 1500);

/* ---------- remember where the student stopped ---------- */
const WHERE = Object.assign({ v: "home", seg: "before", mock: 0, step: "", vid: "" }, LS.get("where", {}));
function saveWhere(patch) { Object.assign(WHERE, patch); LS.set("where", WHERE); }
function toast(html, ms) {
  let t = $("toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.innerHTML = html; t.style.opacity = "1"; t.classList.remove("hide");
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.classList.add("hide"), 450); }, ms || 6000);
  return t;
}

/* ---------- navigation ---------- */
function go(v, push = true) {
  if (!["home", "learn", "mock"].includes(v)) v = "home";
  document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  document.querySelectorAll(".nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v ? "true" : "false"));
  if (push && location.hash !== "#" + v) history.pushState(null, "", "#" + v);
  saveWhere({ v });
  window.scrollTo({ top: 0 });
  if (v === "home") renderHome();
  if (v === "learn") renderLearn();
  if (v === "mock") renderMock();
}
document.querySelectorAll(".nav button").forEach(b => b.onclick = () => go(b.dataset.v));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); go(b.dataset.go); }));
window.addEventListener("popstate", () => { const h = location.hash.slice(1); if (/^ms\d$/.test(h)) return; go(h, false); });
document.querySelectorAll(".stepper a").forEach(a => a.addEventListener("click", e => {
  e.preventDefault();
  const el = document.querySelector(a.getAttribute("href"));
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}));

/* ---------- student details ---------- */
const AVATAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#eaf0ff"/><path d="M8 37c1.5-7 6.5-10 12-10s10.5 3 12 10" fill="#1f3f8f"/><path d="M15.5 27.5 20 33l4.5-5.5" fill="#fff"/><circle cx="20" cy="17.5" r="6.5" fill="#f2c9a0"/><path d="M13.5 16.5c0-4.5 3-7 6.5-7s6.5 2.5 6.5 7c-1.2-2-3.4-3.2-6.5-3.2s-5.3 1.2-6.5 3.2z" fill="#2b2b3a"/><path d="M9 9.5 20 5l11 4.5-11 4.5z" fill="#14295e"/><path d="M28 10.5v5" stroke="#e3b04b" stroke-width="1.6" stroke-linecap="round"/><circle cx="28" cy="16" r="1.3" fill="#e3b04b"/></svg>';
let afterDetails = null;
function renderWho() {
  const st = authNow() && LS.get("student", null);
  $("whoAv").innerHTML = AVATAR;
  $("whoName").textContent = st ? `${st.name.split(" ")[0]} · ${st.roll}` : "Log in";
}
async function pwCode(roll, pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("IL|" + roll + "|" + pw));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
}
let authMode = "login"; // login | signup | setpw | account
/* class list: Section -> Name -> roll number filled in (list lives in the trainer's Sheet, tab "Roster") */
let ROSTER = null, rosterBusy = null, rosterFailed = false;
function loadRoster() {
  if (rosterBusy) return rosterBusy;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  rosterFailed = false;
  rosterBusy = fetch(C.trackUrl + "?roster=1", { signal: ctl.signal }).then(r => r.json()).then(j => {
    if (j && j.sections && Object.keys(j.sections).length) ROSTER = j.sections;
  }).catch(() => {}).finally(() => { clearTimeout(t); rosterBusy = null; if (!ROSTER) rosterFailed = true; });
  return rosterBusy;
}
const pickOn = () => !rosterFailed && (authMode === "login" || authMode === "signup");
function showPicker() {
  const on = pickOn();
  $("stPick").classList.toggle("hide", !on); $("stName").classList.toggle("hide", on);
  $("nameLbl").setAttribute("for", on ? "stPick" : "stName");
  $("stRoll").readOnly = on; $("rollAuto").classList.toggle("hide", !on);
  if (on) fillPick();
}
const TRIAL = /trial/i.test(location.search + location.hash);
function addSecOption(v) { const sel = $("stSec"); if (v && ![...sel.options].some(o => o.value === v)) { const o = document.createElement("option"); o.value = o.textContent = v; sel.appendChild(o); } }
function syncSections() { // extra sections from the Roster tab; test sections only on the trainer's ?trial link
  if (ROSTER) Object.keys(ROSTER).forEach(k => { if (TRIAL || !/test/i.test(k)) addSecOption(k); });
}
function fillPick() {
  syncSections();
  const sel = $("stPick"), sec = $("stSec").value, keep = $("stRoll").value;
  sel.innerHTML = "";
  const opt = (v, t, dis) => { const o = document.createElement("option"); o.value = v; o.textContent = t; o.disabled = !!dis; sel.appendChild(o); return o; };
  if (!ROSTER) { opt("", rosterBusy ? "Loading your class list..." : "Choose your section first"); sel.disabled = true; return; }
  if (!sec) { opt("", "Choose your section first"); sel.disabled = true; return; }
  const list = (ROSTER[sec] || []).slice().sort((a, b) => a.n.localeCompare(b.n));
  opt("", list.length ? "Choose your name" : "No names found for this section");
  list.forEach(x => opt(x.r, authMode === "signup" && x.t ? x.n + " (already signed up)" : x.n, authMode === "signup" && x.t && x.r !== keep));
  sel.disabled = !list.length;
  const hit = list.find(x => x.r === keep);
  sel.value = hit ? keep : "";
  if (!hit) { $("stName").value = ""; $("stRoll").value = ""; }
}
function setMode(m) {
  authMode = m;
  const show = (id, on) => $(id).classList.toggle("hide", !on);
  const acct = m === "account";
  show("authTabs", m === "login" || m === "signup");
  $("tabLogin").setAttribute("aria-pressed", m === "login"); $("tabSignup").setAttribute("aria-pressed", m === "signup");
  $("dmTitle").textContent = { login: "Log in", signup: "Create your account", setpw: "Set a new password", account: "Your details" }[m];
  $("dmIntro").textContent = { login: ROSTER ? "Choose your section and name, then enter your password." : "Enter your section, full name, roll number and password.", signup: "Do this only once. Your trainer uses these details to see your progress, and they are printed on your reports.", setpw: "Your trainer has reset your password. Create a new one.", account: "Your trainer uses these to see your progress. They are printed on your reports." }[m];
  show("fSpec", m === "signup" || acct); show("fPw", !acct); show("fPw2", m === "signup" || m === "setpw"); show("fTick", m === "signup" || m === "setpw");
  $("pwHint").classList.toggle("hide", m === "login");
  ["stSec", "stPick", "stName", "stRoll", "stSpec"].forEach(id => $(id).disabled = acct || m === "setpw");
  showPicker();
  show("dmLocked", acct); show("dmCancel", acct); show("dmLogout", acct); show("dmSave", !acct);
  $("dmSave").textContent = { login: "Log in", signup: "Save and lock", setpw: "Save new password", account: "" }[m];
  $("dmErr").textContent = ""; $("stPw").value = ""; $("stPw2").value = ""; $("stTick").checked = false;
}
function openAuth(mode) {
  const st = LS.get("student", null);
  if (mode === "account") { $("stName").value = st.name; $("stRoll").value = st.roll; $("stSpec").value = st.spec; addSecOption(st.sec); $("stSec").value = st.sec || ""; }
  else { $("stName").value = ""; $("stRoll").value = ""; $("stSpec").value = ""; $("stSec").value = ""; }
  setMode(mode);
  $("detailsModal").classList.remove("hide");
  if (mode !== "account") {
    setTimeout(() => $("stSec").focus(), 50);
    loadRoster().then(() => { if (authMode === "login" || authMode === "signup") showPicker(); });
    fillPick();
  }
}
function needDetails(then) { if (authNow()) then(); else openAuth("login"); }
$("whoBtn").onclick = () => openAuth(authNow() ? "account" : "login");
function switchTab(m) { const n = $("stName").value, r = $("stRoll").value; setMode(m); if (!pickOn()) { $("stName").value = n; $("stRoll").value = r; } }
$("tabLogin").onclick = () => switchTab("login");
$("tabSignup").onclick = () => switchTab("signup");
$("stSec").addEventListener("change", () => { $("stName").value = ""; $("stRoll").value = ""; if (pickOn()) fillPick(); $("dmErr").textContent = ""; });
$("stPick").addEventListener("change", () => {
  const x = ((ROSTER || {})[$("stSec").value] || []).find(y => y.r === $("stPick").value);
  $("stName").value = x ? x.n : ""; $("stRoll").value = x ? x.r : ""; $("dmErr").textContent = "";
  if (x) setTimeout(() => $(authMode === "signup" ? "stSpec" : "stPw").focus(), 30);
});
$("dmCancel").onclick = () => $("detailsModal").classList.add("hide");
$("dmLogout").onclick = () => { flush(); SS.set("auth", null); $("detailsModal").classList.add("hide"); renderWho(); openAuth("login"); };
$("pwEye").onclick = () => { const t = $("stPw").type === "password"; $("stPw").type = $("stPw2").type = t ? "text" : "password"; $("pwEye").textContent = t ? "Hide" : "Show"; };
["stPw", "stPw2"].forEach(id => ["paste", "drop", "copy", "cut"].forEach(ev => $(id).addEventListener(ev, e => {
  e.preventDefault();
  $("dmErr").textContent = ev === "paste" || ev === "drop" ? "Pasting is not allowed here. Please type your password." : "Copying the password is not allowed.";
})));
$("stRoll").addEventListener("input", () => { const el = $("stRoll"), pos = el.selectionStart, v = el.value.toUpperCase().replace(/[^A-Z0-9\/-]/g, ""); if (v !== el.value) { const cut = el.value.slice(0, pos).toUpperCase().replace(/[^A-Z0-9\/-]/g, "").length; el.value = v; el.setSelectionRange(cut, cut); } });
["stName", "stRoll", "stPw", "stPw2"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") $("dmSave").click(); }));
const PROGRESS_KEYS = ["watch", "pos", "results", "pastes", "inputs", "timer", "codes", "links", "submitted", "where", "queue", "dirty"];
function becomeStudent(st, pw, data) {
  const old = LS.get("student", null);
  if (!old || old.roll !== st.roll) { // someone else used this laptop before: start clean
    PROGRESS_KEYS.forEach(k => localStorage.removeItem("il_" + k));
    Object.assign(WHERE, { v: "home", seg: "before", mock: 0, step: "", vid: "" });
    ["resume", "jd", "resultPaste"].forEach(id => { if ($(id)) $(id).value = ""; });
    renderMock.init = false; segOn = "before";
  }
  LS.set("student", { name: st.name, roll: st.roll, spec: st.spec, sec: st.sec || "", locked: true });
  SS.set("auth", { roll: st.roll, name: st.name, spec: st.spec, sec: st.sec || "", pw });
  return mergeIn(data);
}
async function verify(a) { try { return await fetchState(a); } catch (e) { return { status: "offline" }; } }
$("dmSave").onclick = async () => {
  const name = $("stName").value.trim().replace(/\s+/g, " "), roll = $("stRoll").value.trim().toUpperCase().replace(/\s+/g, ""), spec = $("stSpec").value;
  const pw = $("stPw").value, err = t => { $("dmErr").textContent = t; }, sec = $("stSec").value;
  if (!sec) return err("Please choose your section.");
  if (pickOn() && !$("stPick").value) return err("Please choose your name from the list.");
  if (name.length < 3) return err("Please enter your full name.");
  if (roll.length < 3) return err("Please enter your roll number.");
  if (authMode === "signup" && !spec) return err("Please choose your specialisation.");
  if (!pw) return err("Please enter your password.");
  if (authMode !== "login") {
    if (pw.length < 6) return err("Your password needs at least 6 characters.");
    if (pw !== $("stPw2").value) return err("The two passwords do not match. Please type them again.");
    if (!$("stTick").checked) return err("Please tick the box to confirm.");
  }
  err(""); $("dmSave").disabled = true; const label = $("dmSave").textContent; $("dmSave").textContent = authMode === "login" ? "Checking..." : "Saving...";
  $("dmErr").innerHTML = `<span style="color:#3a4560;font-weight:500">${authMode === "login" ? "Checking your details. This takes a few seconds." : "Creating your account. This takes about 10 seconds, please do not close the page."}</span>`;
  const done = () => { $("dmSave").disabled = false; $("dmSave").textContent = label; $("dmErr").textContent = ""; };
  const code = await pwCode(roll, pw);
  let got = await verify({ roll, name, pw: code });
  if (got.status === "offline" || got.error) { done(); return err("Could not reach the server. Check your internet and try again."); }
  if (got.status === "notlisted") { done(); return err("This name and roll number are not on your trainer's class list for your section. Please tell your trainer."); }
  if (authMode === "login") {
    if (got.status === "new") { done(); return err("No account found for this roll number. If this is your first time, click \"First time? Sign up\"."); }
    if (got.status === "setpw") { done(); setMode("setpw"); $("stName").value = name; $("stRoll").value = roll; return; }
    if (got.status !== "ok") { done(); return err("Your name, roll number or password is not right. Please check and try again."); }
  } else {
    if (authMode === "signup" && got.status !== "new") { done(); return err(got.status === "setpw" ? "This roll number already has an account. Click \"Log in\"." : "This roll number already has an account. Click \"Log in\". If it is not yours, tell your trainer."); }
    if (authMode === "setpw" && got.status !== "setpw") { done(); return err("Please log in again."); }
    const st0 = { roll, name, spec: spec || got.spec || "" };
    await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ auth: { roll, name, pw: code, spec: st0.spec }, events: [{ roll, name, spec: st0.spec, type: "hello", item: authMode, value: 1, at: new Date().toISOString() }] }) }).catch(() => {});
    await new Promise(r => setTimeout(r, 1200));
    got = await verify({ roll, name, pw: code });
    if (got.status !== "ok") { done(); return err("Your account could not be saved. Please try again in a minute."); }
  }
  done();
  const n = becomeStudent({ roll, name: got.name || name, spec: got.spec || spec, sec: got.sec || sec }, code, got.data);
  $("detailsModal").classList.add("hide"); renderWho();
  const first = esc((got.name || name).split(" ")[0]);
  if (authMode === "login" && (n.videos || n.mocks)) toast(`Welcome back, ${first}. Your progress is loaded: ${n.videos} video${n.videos === 1 ? "" : "s"} watched, ${n.mocks} mock${n.mocks === 1 ? "" : "s"} finished.`, 7000);
  else toast(authMode === "login" ? `Welcome back, ${first}.` : `Welcome, ${first}. Your account is ready.`, 5000);
  markDirty(true);
  resumeWhere(false);
};

/* ---------- home ---------- */
function renderHome() {
  const before = C.segments[0].videos, w = LS.get("watch", {});
  const done = before.filter(v => (w[v.id] || 0) >= C.watchedAt).length;
  $("homeRing").style.setProperty("--p", Math.round(done / before.length * 100));
  $("homeRingTxt").textContent = `${done}/${before.length}`;
  $("homeRingSub").textContent = done === before.length ? "Before the interview set complete" : "Before the interview set";
  const res = LS.get("results", {});
  $("homeMocks").innerHTML = [1, 2, 3].map(m => `<div class="mockDot${res[m] ? " done" : ""}"><b>Mock ${m}</b>${res[m] ? `${res[m].total}/40` : "Not yet"}</div>`).join("");
}

/* ---------- learn ---------- */
let segOn = WHERE.seg || "before";
function renderLearn() {
  const w = LS.get("watch", {});
  $("segList").innerHTML = C.segments.map(s => {
    const n = s.videos.length, d = s.videos.filter(v => (w[v.id] || 0) >= C.watchedAt).length;
    return `<button class="seg" role="tab" aria-selected="${s.id === segOn}" data-seg="${s.id}"><b>${esc(s.title)}</b><small>${s.status === "open" ? `${d} of ${n} watched` : esc(s.soonText)}</small>${s.status === "open" ? `<div class="bar"><i style="width:${n ? d / n * 100 : 0}%"></i></div>` : ""}</button>`;
  }).join("") + `<div class="note" style="font-size:14px">Watch the <b>Before the interview</b> videos before Mock 1. They show you what a good answer looks like.</div>`;
  $("segList").querySelectorAll(".seg").forEach(b => b.onclick = () => { segOn = b.dataset.seg; saveWhere({ seg: segOn }); renderLearn(); });
  let s = C.segments.find(x => x.id === segOn); if (!s) { segOn = "before"; s = C.segments.find(x => x.id === segOn); }
  if (s.status !== "open" || !s.videos.length) {
    $("segBody").innerHTML = `<h2>${esc(s.title)}</h2><p class="soft">${esc(s.blurb)}</p><div class="soon"><div class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div><h3>${esc(s.soonText || "Coming soon")}</h3><p class="soft" style="margin:0">These videos will appear here. Keep going with the Before the interview set and your mocks.</p></div>`;
    return;
  }
  $("segBody").innerHTML = `<h2>${esc(s.title)}</h2><p class="soft">${esc(s.blurb)}</p><div class="vgrid">${s.videos.map(v => {
    const p = Math.min(1, w[v.id] || 0), done = p >= C.watchedAt, started = p > 0.02 || (LS.get("pos", {})[v.id] || 0) > 5;
    return `<button class="vcard" data-vid="${v.id}"><div class="thumb" style="background-image:url('videos/${v.id}.jpg')"><span class="badge">${done ? '<span class="pill good">&#10003; Watched</span>' : p > 0.02 ? `<span class="pill acc">${Math.round(p * 100)}% watched</span>` : ""}</span><span class="play"><i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></i></span><span class="dur">${esc(v.mins)}</span>${p > 0.02 ? `<span class="vbar"><i style="width:${p * 100}%"></i></span>` : ""}</div>
    <div class="vbody"><span class="k">Video ${esc(v.n)}</span><h3>${esc(v.title)}</h3><p>${esc(v.desc)}</p><div class="act"><span class="btn ${done ? "ghost" : "acc"} sm">${done ? "Watch again" : started ? "Continue" : "Watch"}</span></div></div></button>`;
  }).join("")}</div>`;
  $("segBody").querySelectorAll(".vcard").forEach(b => b.onclick = () => needDetails(() => openVideo(b.dataset.vid)));
}

/* ---------- player with honest watch tracking (counts real playing time, not skipping) ---------- */
let cur = null, played = 0, lastT = 0, sentMarks = {};
const vid = $("pmVideo");
function openVideo(id) {
  const list = allVideos(), v = list.find(x => x.id === id); if (!v) return;
  cur = v; played = 0; lastT = 0; sentMarks = {}; saveWhere({ vid: v.id });
  $("pmKicker").textContent = `${v.segTitle} · Video ${v.n}`;
  $("pmTitle").textContent = v.title; $("pmDesc").textContent = v.desc;
  const idx = list.findIndex(x => x.id === id); const nx = list[idx + 1];
  $("pmNext").classList.toggle("hide", !nx); $("pmNext").onclick = () => openVideo(nx.id);
  vid.src = `videos/${v.id}.mp4`; vid.poster = `videos/${v.id}.jpg`;
  updStatus();
  $("playerModal").classList.remove("hide");
  vid.play().catch(() => {});
  track("open", v.id, 0);
}
function updStatus() {
  const p = (LS.get("watch", {})[cur.id] || 0);
  $("pmStatus").className = "pill " + (p >= C.watchedAt ? "good" : "acc");
  $("pmStatus").textContent = p >= C.watchedAt ? "\u2713 Watched" : `${Math.round(p * 100)}% watched`;
}
vid.addEventListener("timeupdate", () => {
  if (!cur || !vid.duration) return;
  const t = vid.currentTime, dt = t - lastT; lastT = t;
  if (dt > 0 && dt < 3 && !vid.paused) played += vid.playbackRate > 2 ? dt * 2 / vid.playbackRate : dt; // faster than 2x counts less
  const frac = Math.min(1, played / vid.duration);
  const w = LS.get("watch", {});
  if (frac > (w[cur.id] || 0)) {
    w[cur.id] = Math.round(frac * 1000) / 1000; LS.set("watch", w);
    for (const m of [0.5, C.watchedAt]) if (frac >= m && !sentMarks[m]) { sentMarks[m] = 1; track("watch", cur.id, Math.round(m * 100)); markDirty(); }
    updStatus();
  }
});
vid.addEventListener("seeked", () => { lastT = vid.currentTime; });
vid.addEventListener("loadedmetadata", () => {
  if (!cur || !vid.duration) return;
  const stored = LS.get("watch", {})[cur.id] || 0;
  played = Math.min(stored, 1) * vid.duration; // continue counting from what was already watched
  if (stored >= C.watchedAt) played = 0; // a full rewatch starts fresh
  const pos = LS.get("pos", {})[cur.id] || 0;
  if (pos > 5 && pos < vid.duration - 10) { vid.currentTime = pos; lastT = pos; }
});
let posSaved = 0;
function savePos(force) {
  if (!cur || !vid.duration) return;
  if (!force && Math.abs(vid.currentTime - posSaved) < 4) return;
  posSaved = vid.currentTime; const p = LS.get("pos", {});
  p[cur.id] = vid.currentTime >= vid.duration - 10 ? 0 : Math.round(vid.currentTime); LS.set("pos", p);
  if (force) markDirty(); else LS.set("dirty", 1);
}
vid.addEventListener("timeupdate", () => savePos(false));
vid.addEventListener("pause", () => savePos(true));
window.addEventListener("pagehide", () => savePos(true));
vid.addEventListener("ended", () => {
  const w = LS.get("watch", {});
  if ((w[cur.id] || 0) < C.watchedAt && played / vid.duration >= C.watchedAt - 0.05) { w[cur.id] = 1; LS.set("watch", w); track("watch", cur.id, 100); updStatus(); }
});
function closePlayer() {
  savePos(true); vid.pause(); $("playerModal").classList.add("hide"); saveWhere({ vid: "" });
  if (cur) { const p = LS.get("watch", {})[cur.id] || 0; track("close", cur.id, Math.round(p * 100)); }
  vid.removeAttribute("src"); vid.load(); cur = null; renderLearn(); renderHome();
}
$("pmClose").onclick = closePlayer;
$("playerModal").addEventListener("click", e => { if (e.target.id === "playerModal") closePlayer(); });
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("playerModal").classList.contains("hide")) closePlayer();
  else if (!$("detailsModal").classList.contains("hide") && authMode === "account") $("detailsModal").classList.add("hide");
});

/* ---------- mock room ---------- */
let mock = 1;
const LIMIT_MIN = 120;
const MOCKINFO = {
  1: ["Foundation", "Up to 20 questions. A friendly HR-style round on your resume, motivation and the basics."],
  2: ["Depth", "Up to 20 questions. Deeper resume questions, a short case, and questions on your Mock 1 weak spots."],
  3: ["Final panel", "22 to 25 questions. A real panel with mild pressure. Your final 4-page report compares all three mocks."]
};
function renderMock() {
  const res = LS.get("results", {});
  if (!renderMock.init) { const n = [1, 2, 3].find(m => !res[m]) || 3; mock = [1, 2, 3].includes(WHERE.mock) ? WHERE.mock : n; renderMock.init = true; }
  $("mockPick").innerHTML = [1, 2, 3].map(m => `<button class="mp" aria-pressed="${m === mock}" data-m="${m}"><span class="st">${res[m] ? `<span class="pill good">&#10003; ${res[m].total}/40</span>` : m === mock ? '<span class="pill acc">Selected</span>' : ""}</span><span class="k">Mock ${m} of 3</span><h3>${MOCKINFO[m][0]}</h3><p>${MOCKINFO[m][1]}</p></button>`).join("");
  $("mockPick").querySelectorAll(".mp").forEach(b => b.onclick = () => { mock = Number(b.dataset.m); saveWhere({ mock }); resetReport(); renderMock(); });
  const inp = LS.get("inputs", {});
  if (!$("resume").value && inp.resume) $("resume").value = inp.resume;
  if (!$("jd").value && inp.jd) $("jd").value = inp.jd;
  $("jdAdvice").textContent = mock === 1 ? "Paste the resume you made for one real job, and that job's description. Keep them saved: you will use the same pair in Mock 2."
    : mock === 2 ? "Use the same resume and job description as Mock 1, so your improvement is easy to see. They are filled in from last time if you used this laptop."
    : "Keep the same resume and job description, or switch to a new pair for a different job. Either is fine: the same 4 anchor questions still compare all three mocks fairly.";
  $("jdChangeRow").classList.toggle("hide", mock !== 3);
  const need = mock === 1 ? [] : mock === 2 ? [1] : [1, 2];
  const have = need.filter(m => res[m]), miss = need.filter(m => !res[m]);
  $("earlierBox").classList.toggle("hide", mock === 1);
  $("uploadHint").classList.toggle("hide", !miss.length);
  if (mock > 1) $("earlierBox").innerHTML = (have.length ? `<b>&#10003; Found on this laptop:</b> ${have.map(m => `Mock ${m} result (${res[m].total}/40)`).join(", ")}. It goes into your prompt automatically.` : "") +
    (miss.length ? `${have.length ? "<br>" : ""}<b>Not found on this laptop: ${miss.map(m => `Mock ${m}`).join(" and ")}.</b> When you paste the prompt into Claude, also attach your ${miss.map(m => `Mock ${m}`).join(" and ")} report PDF${miss.length > 1 ? "s" : ""}. Claude reads your earlier results from them.` : "");
  fillMockFields();
  $("sendReport").classList.add("hide"); $("sendMsg").textContent = "";
  $("resultPaste").placeholder = `Paste your Mock ${mock} result from Claude here: the whole block that starts with {"lab": "IL1", "mock": ${mock}, ...`;
  $("sl4").classList.toggle("done", !!res[mock]);
}
$("chatLink").addEventListener("input", () => { const l = LS.get("links", {}); l[mock] = $("chatLink").value.trim(); LS.set("links", l); });
$("resultPaste").addEventListener("input", () => { const p = LS.get("pastes", {}); p[mock] = $("resultPaste").value; LS.set("pastes", p); });
["resume", "jd"].forEach(id => $(id).addEventListener("input", () => { const i = LS.get("inputs", {}); i[id] = $(id).value; LS.set("inputs", i); }));

$("copyPrompt").onclick = () => needDetails(async () => {
  const resume = $("resume").value.trim(), jd = $("jd").value.trim();
  if (resume.length < 200) { $("copyMsg").className = "status warn"; $("copyMsg").textContent = "Please paste your full resume text in Step 2 first."; $("resume").focus(); return; }
  if (jd.length < 150) { $("copyMsg").className = "status warn"; $("copyMsg").textContent = "Please paste the full job description in Step 2 first."; $("jd").focus(); return; }
  const st = LS.get("student", {}), res = LS.get("results", {});
  const earlier = mock === 1 ? [] : (mock === 2 ? [res[1]] : [res[1], res[2]]).filter(Boolean);
  const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", rnd = crypto.getRandomValues(new Uint8Array(6));
  const code = `IL${mock}-` + [...rnd].map(x => ABC[x % ABC.length]).join("");
  const text = window.buildPrompt(mock, { name: st.name, spec: st.spec, resume, jd, earlier, code, jdChanged: mock === 3 && $("jdChanged").checked });
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove();
  }
  $("copyMsg").className = "status " + (ok ? "ok" : "warn");
  $("copyMsg").textContent = ok ? `Mock ${mock} prompt copied. Now click Open Claude, paste it into a new chat and send.` : "Copy did not work in this browser. Please try Google Chrome.";
  if (ok) {
    const codes = LS.get("codes", {}); (codes[mock] = codes[mock] || []).push({ code, at: new Date().toISOString() }); LS.set("codes", codes);
    $("sl3").classList.add("done"); track("prompt", "mock" + mock, codes[mock].length, { code }); markDirty(true);
    const btn = $("copyPrompt"); btn.classList.add("copied"); btn.lastChild.textContent = "Copied!";
    clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove("copied"); btn.lastChild.textContent = "Copy interview prompt"; }, 4000);
    toast(`&#10003; Mock ${mock} interview prompt copied. Now click <b>Open Claude</b>, paste it into a new chat (Ctrl+V or Cmd+V) and send.`, 7000);
  }
});

/* report */
let curResult = null;
// Each mock keeps its own result box and chat link. Anything that belongs to another mock is cleared.
function fillMockFields() {
  const pastes = LS.get("pastes", {}), links = LS.get("links", {}), res = LS.get("results", {});
  const pm = String(pastes[mock] || "").match(/"mock"\s*:\s*(\d)/);
  if (pm && Number(pm[1]) !== mock) { delete pastes[mock]; LS.set("pastes", pastes); }
  const mine = res[mock] && res[mock].chat === links[mock];
  const usedElsewhere = !mine && [1, 2, 3].some(m => m !== mock && res[m] && res[m].chat && res[m].chat === links[mock]);
  if (links[mock] && usedElsewhere) { delete links[mock]; LS.set("links", links); }
  $("resultPaste").value = pastes[mock] || "";
  $("chatLink").value = links[mock] || "";
}
window.addEventListener("pageshow", () => { if (typeof mock !== "undefined") setTimeout(fillMockFields, 0); });
function resetReport() { curResult = null; $("dlReport").classList.add("hide"); $("previewWrap").classList.add("hide"); $("repMsg").textContent = ""; }
$("makeReport").onclick = () => needDetails(async () => {
  let r;
  try { r = window.parseResult($("resultPaste").value); }
  catch (e) { $("repMsg").className = "status warn"; $("repMsg").textContent = e.message; return; }
  if (r.mock !== mock) {
    $("repMsg").className = "status warn";
    $("repMsg").textContent = `This is your Mock ${r.mock} result, but Mock ${mock} is selected at the top. Select Mock ${r.mock} first, or paste your Mock ${mock} result.`;
    return;
  }
  const st = LS.get("student", {}), res = LS.get("results", {});
  const chat = cleanChatLink($("chatLink").value);
  if (!chat) {
    $("repMsg").className = "status warn";
    $("repMsg").textContent = $("chatLink").value.trim() ? "That chat link does not look right. In Claude: Share, change to 'Anyone with the link', Save, then Copy link. It starts with https://claude.ai/share/" : "Please paste your Claude chat link for this mock first (in Claude: Share, change to 'Anyone with the link', Save, then Copy link).";
    $("chatLink").focus(); return;
  }
  const other = [1, 2, 3].find(m => m !== r.mock && res[m] && res[m].chat === chat);
  if (other) {
    $("repMsg").className = "status warn";
    $("repMsg").textContent = `This is the same chat link you gave for Mock ${other}. Each mock is a new Claude chat, so it has its own link. In this mock's chat, click Share, choose 'Anyone with the link', Save, then Copy link.`;
    return;
  }
  const att = (LS.get("codes", {})[r.mock] || []).find(x => x.code === r.code);
  if (!att) {
    $("repMsg").className = "status warn";
    $("repMsg").textContent = r.code ? `This result's mock code (${r.code}) does not match any Mock ${r.mock} prompt you copied from this page. Copy the prompt from Step 3, do the interview in a new Claude chat, and paste that result.` : `This result has no mock code. Copy the prompt from Step 3, do the interview in a new Claude chat, and paste that result.`;
    return;
  }
  const mins = Math.max(0, Math.round((Date.now() - new Date(att.at).getTime()) / 60000));
  const madeBefore = !!(res[r.mock] && res[r.mock].reported === r.code);
  if (mins > LIMIT_MIN && !madeBefore) { // one sitting: a result pasted more than 2 hours after copying the prompt is not accepted
    $("repMsg").className = "status warn";
    $("repMsg").textContent = `This result came ${mins >= 180 ? Math.floor(mins / 60) + " hours" : mins + " minutes"} after you copied the Mock ${r.mock} prompt. Each mock must be done in one sitting and pasted here within 2 hours. Please copy a fresh prompt from Step 3 and do Mock ${r.mock} again from the start, in a new Claude chat.`;
    track("late", "mock" + r.mock, mins, { code: r.code });
    return;
  }
  const info = { name: st.name, roll: st.roll, spec: st.spec, date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) };
  await window.reportFontsReady();
  const stage = $("reportStage");
  const local = {}; if (r.mock === 3) { if (res[1]) local[1] = res[1]; if (res[2]) local[2] = res[2]; }
  window.renderReport(r, info, local, stage);
  // on-screen preview: a scaled copy of the same pages
  const inner = $("previewInner"); inner.innerHTML = stage.innerHTML;
  stage.querySelectorAll("canvas").forEach((c, i) => { const d = inner.querySelectorAll("canvas")[i]; d.getContext("2d").drawImage(c, 0, 0); });
  inner.querySelectorAll(".rp").forEach(p => p.classList.add("rpage"));
  $("previewWrap").classList.remove("hide");
  const fit = () => { const w = $("previewWrap").clientWidth - 44; const s = Math.min(1, w / 794); inner.style.transform = `scale(${s})`; inner.style.width = "794px"; inner.style.height = (inner.scrollHeight * s) + "px"; };
  inner.style.height = ""; fit(); window.onresize = fit;
  const already = !!(res[r.mock] && res[r.mock].reported === r.code); // count each attempt once, even if the report is made again
  r.made_at = new Date().toISOString(); r.reported = r.code; r.chat = chat; res[r.mock] = r; LS.set("results", res); markDirty(true);
  curResult = { r, info };
  $("dlReport").classList.remove("hide");
  $("repMsg").className = "status ok";
  $("repMsg").textContent = `Your Mock ${r.mock} report is ready: ${r.total}/40. Check it below, then click Submit to trainer.`;
  $("sl4").classList.add("done");
  if (!already) {
    track("mock", "mock" + r.mock, r.total, { mins, code: r.code, prompt_at: att.at, questions: r.questions_asked, typed: r.integrity.typed, ai: r.integrity.ai_like, help: r.integrity.help_requests, note: r.integrity.note, scores: Object.fromEntries(Object.entries(r.scores).map(([k, v]) => [k, v[0]])) });
  }
  renderHome(); renderMock();
  const subd = (LS.get("submitted", {})[r.mock] === r.code);
  setSubmitBtn(subd);
  $("sendMsg").className = "status " + (subd ? "ok" : "warn");
  $("sendMsg").textContent = subd ? `✓ This Mock ${r.mock} report is already submitted to your trainer.` : `Not submitted yet. Click "Submit to trainer" to send your report and chat link.`;
});
function setSubmitBtn(done) {
  const b = $("sendReport"); b.classList.remove("hide"); b.disabled = !!done; b.classList.toggle("sent", !!done);
  b.lastChild.textContent = done ? "Submitted ✓" : "Submit to trainer";
}
function cleanChatLink(v) {
  const m = String(v || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?claude\.ai\/share\/([A-Za-z0-9-]{8,80})\/?(?:[?#].*)?$/);
  return m ? "https://claude.ai/share/" + m[1] : "";
}
// Send the PDF + chat link to the trainer's tracker (saved in the trainer's Google Drive), then check it arrived.
let sending = false;
async function sendReport() {
  if (!curResult || sending) return;
  const a = authNow(), r = curResult.r;
  if (!C.trackUrl || !a) return;
  sending = true; $("sendReport").disabled = true;
  const say = (cls, t) => { $("sendMsg").className = "status " + cls; $("sendMsg").textContent = t; };
  say("", "Submitting your report and chat link. Please keep this page open, it takes about 10 to 20 seconds...");
  try {
    if (!curResult.pdf) curResult.pdf = await window.buildReportPdf($("reportStage"), r, curResult.info);
    const pdf64 = curResult.pdf.output("datauristring").split(",")[1];
    const body = JSON.stringify({ auth: { roll: a.roll, name: a.name, pw: a.pw }, upload: { mock: r.mock, code: r.code, chat: r.chat, total: r.total, file: window.reportFileName(r, curResult.info), pdf: pdf64 } });
    let ok = false;
    for (let i = 0; i < 2 && !ok; i++) {
      await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body }).catch(() => {});
      for (let k = 0; k < 4 && !ok; k++) {
        const got = await fetchState(a).catch(() => null);
        ok = !!(got && got.saved && got.saved[r.mock] === r.code);
        if (!ok) await new Promise(x => setTimeout(x, 2500));
      }
    }
    if (ok) {
      const sb = LS.get("submitted", {}); sb[r.mock] = r.code; LS.set("submitted", sb);
      setSubmitBtn(true);
      say("ok", `✓ Submitted: your Mock ${r.mock} report and chat link reached your trainer. Also click Download PDF to keep your own copy.`);
      $("smText").textContent = `Your Mock ${r.mock} report (${r.total}/40) and Claude chat link have reached your trainer, ${new Date().toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. Mock code ${r.code}.`;
      $("subModal").classList.remove("hide"); $("smOk").focus();
    } else { setSubmitBtn(false); say("warn", "Not submitted yet (slow or no internet). Check your connection and click \"Submit to trainer\" again."); }
  } catch (e) {
    setSubmitBtn(false); say("warn", "Not submitted (" + e.message + "). Click \"Submit to trainer\" again.");
  }
  sending = false;
}
$("sendReport").onclick = () => sendReport();
$("smOk").onclick = () => $("subModal").classList.add("hide");
$("dlReport").onclick = async () => {
  if (!curResult) return;
  $("dlReport").disabled = true; $("repMsg").className = "status"; $("repMsg").textContent = "Making your PDF. This takes a few seconds...";
  try { if (!curResult.pdf) curResult.pdf = await window.buildReportPdf($("reportStage"), curResult.r, curResult.info); await window.downloadReport($("reportStage"), curResult.r, curResult.info, curResult.pdf); $("repMsg").className = "status ok"; $("repMsg").textContent = "Downloaded. Find it in your Downloads folder. Keep it: Claude may ask for it in your next mock."; }
  catch (e) { $("repMsg").className = "status warn"; $("repMsg").textContent = "The PDF could not be made in this browser. Please use Google Chrome on a laptop. (" + e.message + ")"; }
  $("dlReport").disabled = false;
};

let stepTimer = 0;
window.addEventListener("scroll", () => {
  if (WHERE.v !== "mock") return;
  clearTimeout(stepTimer); stepTimer = setTimeout(() => {
    let best = "", bestD = 1e9;
    document.querySelectorAll(".mstep").forEach(el => { const d = Math.abs(el.getBoundingClientRect().top - 90); if (d < bestD) { bestD = d; best = el.id; } });
    if (best) saveWhere({ step: best });
  }, 300);
}, { passive: true });

/* ---------- start ---------- */
function resumeWhere(greet) {
  const st = LS.get("student", null); if (!st) return;
  const v = WHERE.v || "home";
  go(v, false); history.replaceState(null, "", "#" + v);
  if (v === "mock" && WHERE.step && WHERE.step !== "ms1") { const el = $(WHERE.step); if (el) setTimeout(() => el.scrollIntoView({ block: "start" }), 60); }
  const lv = WHERE.vid && allVideos().find(x => x.id === WHERE.vid);
  const pos = lv ? (LS.get("pos", {})[lv.id] || 0) : 0;
  if (lv && pos > 5) {
    const t = toast(`${greet ? `Welcome back, ${esc(st.name.split(" ")[0])}. ` : ""}<button class="btn acc sm" id="tCont" style="margin-left:8px">Continue Video ${esc(lv.n)} from ${Math.floor(pos / 60)}:${String(pos % 60).padStart(2, "0")}</button>`, 12000);
    t.querySelector("#tCont").onclick = () => { t.classList.add("hide"); if (WHERE.v !== "learn") go("learn"); openVideo(lv.id); };
  }
}
renderWho();
(function start() {
  const h = location.hash.slice(1), a = authNow();
  const keep = Object.assign({}, WHERE);
  go(["home", "learn", "mock"].includes(h) ? h : "home", false);
  if (!a) { Object.assign(WHERE, keep); LS.set("where", WHERE); openAuth("login"); return; } // every new visit starts with log in
  fetchState(a).then(got => {
    if (got && got.status === "ok") { mergeIn(got.data); if (WHERE.v === "home") renderHome(); if (WHERE.v === "learn" && !cur) renderLearn(); if (WHERE.v === "mock") renderMock(); markDirty(); }
    else if (got && (got.status === "badpw" || got.status === "taken" || got.status === "setpw")) { SS.set("auth", null); renderWho(); openAuth("login"); }
  }).catch(() => {});
  if (!["home", "learn", "mock"].includes(h)) resumeWhere(true);
})();
})();
