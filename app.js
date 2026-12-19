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
  return { roll: st.roll, name: st.name, data: { watch: LS.get("watch", {}), pos: LS.get("pos", {}), tries: LS.get("tries", {}), frozen: LS.get("frozen", {}), sub3: LS.get("sub3", null) } };
}
function markDirty(now) { LS.set("dirty", 1); clearTimeout(markDirty.h); markDirty.h = setTimeout(flush, now ? 50 : 4000); }
function mergeTries(a, b) { // union by mock code; a finished try beats an open one, an open one beats a skipped one
  const rank = x => x.status === "done" && x.r ? 3 : x.status === "flagged" ? 2.5 : x.status === "open" ? 2 : 1, out = {};
  [1, 2, 3].forEach(m => {
    const list = (Array.isArray(a[m]) ? a[m] : []).slice();
    (Array.isArray(b && b[m]) ? b[m] : []).forEach(x => { if (!x || !x.code) return; const i = list.findIndex(y => y.code === x.code); if (i < 0) list.push(x); else if (rank(x) > rank(list[i])) list[i] = x; });
    list.sort((p, q) => String(p.at).localeCompare(String(q.at))); list.forEach((x, i) => { x.n = i + 1; });
    out[m] = list.slice(0, 5);
  });
  return out;
}
function mergeIn(d) {
  if (!d) return { videos: 0, mocks: 0 };
  const w = LS.get("watch", {}), pos = LS.get("pos", {});
  Object.keys(d.watch || {}).forEach(k => { w[k] = Math.max(Number(w[k]) || 0, Number(d.watch[k]) || 0); });
  Object.keys(d.pos || {}).forEach(k => { if (!(k in pos)) pos[k] = d.pos[k]; });
  const tries = mergeTries(LS.get("tries", {}), d.tries || {}), fz = LS.get("frozen", {});
  Object.keys(d.frozen || {}).forEach(m => { if (d.frozen[m]) fz[m] = true; });
  LS.set("watch", w); LS.set("pos", pos); LS.set("tries", tries); LS.set("frozen", fz);
  if (d.sub3 && !LS.get("sub3", null)) LS.set("sub3", d.sub3);
  return { videos: Object.values(w).filter(v => v >= C.watchedAt).length, mocks: [1, 2, 3].reduce((n, m) => n + tries[m].filter(x => x.status === "done").length, 0) };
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
  return { q, state, body: JSON.stringify({ epoch: LS.get("epoch", ""), auth: { roll: a.roll, name: a.name, pw: a.pw }, events: q, state }) };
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
window.addEventListener("popstate", () => { go(location.hash.slice(1), false); });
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
const PROGRESS_KEYS = ["prompts", "watch", "pos", "tries", "frozen", "sub3", "link3", "pastes", "inputs", "where", "queue", "dirty", "results", "codes", "links", "submitted", "timer"];
/* the trainer started fresh (new data generation): wipe this browser's old progress so it is never sent back */
function epochCheck(got) {
  if (!got || !got.epoch || got.epoch === LS.get("epoch", "")) return false;
  const had = LS.get("epoch", "") !== "" || LS.get("student", null);
  PROGRESS_KEYS.concat(["student"]).forEach(k => localStorage.removeItem("il_" + k));
  LS.set("epoch", got.epoch);
  return !!had;
}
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
  epochCheck(got);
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
    await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ epoch: LS.get("epoch", ""), auth: { roll, name, pw: code, spec: st0.spec }, events: [{ roll, name, spec: st0.spec, type: "hello", item: authMode, value: 1, at: new Date().toISOString() }] }) }).catch(() => {});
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
  const tr = LS.get("tries", {}), sub = LS.get("sub3", null);
  $("homeMocks").innerHTML = [1, 2, 3].map(m => { const d = (tr[m] || []).filter(x => x.status === "done" && x.r), best = d.length ? Math.max(...d.map(x => x.r.total)) : null; return `<div class="mockDot${d.length ? " done" : ""}"><b>Level ${m}</b>${m === 3 && sub ? `&#9989; ${sub.total}/40` : best != null ? `Best ${best}/40` : "Not yet"}<small>${d.length} of 5 tries</small></div>`; }).join("");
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

/* ---------- mock room (v2: 3 levels, up to 5 tries each) ---------- */
const MAXTRY = 5, LIMIT_MIN = 120;
const MOCKINFO = {
  1: { name: "Foundation", kind: "Practice", q: "12 to 15 questions", icon: "&#127793;", blurb: "A friendly HR round on your resume and the basics." },
  2: { name: "Depth", kind: "Practice", q: "12 to 15 questions", icon: "&#128269;", blurb: "Deeper questions, a short case, and your Mock 1 next steps." },
  3: { name: "Final panel", kind: "Final", q: "16 to 20 questions", icon: "&#127942;", blurb: "A real panel with mild pressure. You submit one report." }
};
let mock = 1, flow = 1, viewing = null;
const getT = () => { const t = LS.get("tries", {}); [1, 2, 3].forEach(m => { if (!Array.isArray(t[m])) t[m] = []; }); return t; };
const saveT = t => { LS.set("tries", t); markDirty(true); };
const doneOf = (t, m) => t[m].filter(x => x.status === "done" && x.r);
const allDone = t => [1, 2, 3].flatMap(m => doneOf(t, m).sort((a, b) => a.n - b.n).map(x => Object.assign({ m }, x)));
function stateOf(m, t, fz, sub) {
  if (m > 1 && !doneOf(t, m - 1).length) return "locked";
  if (m === 3 && sub) return "submitted";
  if (fz[m]) return "frozen";
  if (t[m].length >= MAXTRY && !t[m].some(x => x.status === "open")) return "full";
  return "open";
}
/* every next step from earlier tries; each later try re-checks them (same id), last status wins */
function applyTry(steps, x) {
  (x.r.checks || []).forEach(c => { const s = steps.find(z => z.id === c.id); if (s) { s.status = c.status; s.checked = (s.checked || 0) + 1; } });
  (x.r.lifts || []).forEach(l => steps.push({ id: "S" + (steps.length + 1), from: `M${x.m} T${x.n}`, step: l.fix, area: l.area, status: "new", checked: 0 }));
}
function before(t, m, n) { const out = []; for (const x of allDone(t)) { if (x.m > m || (x.m === m && x.n >= n)) break; out.push(x); } return out; }
function stepsBefore(t, m, n) { const steps = []; before(t, m, n).forEach(x => applyTry(steps, x)); return steps; }
function promptData(t, m, n) {
  const prior = before(t, m, n), steps = stepsBefore(t, m, n).filter(s => s.status !== "fixed").slice(-8);
  const asked = [...new Set(prior.flatMap(x => x.r.asked || []))].slice(-70);
  const earlier = prior.map(x => ({ id: `M${x.m} T${x.n}`, total: x.r.total, scores: Object.fromEntries(IL2.KEYS.map(k => [k, x.r.scores[k].s])) }));
  const lt = prior[prior.length - 1];
  const last = lt ? { id: `Mock ${lt.m} Try ${lt.n}`, total: lt.r.total,
    best: (lt.r.strengths || []).map(z => `${IL2.NAME[z.area] || z.area}: ${z.why}${z.q ? " (" + z.q + ")" : ""}`).slice(0, 2),
    work: (lt.r.lifts || []).map(z => `${IL2.NAME[z.area] || z.area}: ${z.fix}`).slice(0, 3) } : null;
  return { steps: steps.map(s => ({ id: s.id, from: s.from, step: s.step, area: s.area })), asked, earlier, last };
}
function reportCtx(t, m, n) {
  const prior = before(t, m, n), last = prior[prior.length - 1];
  const ctx = { prev: last ? Object.fromEntries(IL2.KEYS.map(k => [k, last.r.scores[k].s])) : null, prevTotal: last ? last.r.total : null };
  const me = t[m].find(x => x.n === n);
  if (m === 3 && me && me.r) {
    const upto = prior.concat([Object.assign({ m }, me)]);
    const steps = []; upto.forEach(x => applyTry(steps, x));
    const checkable = steps.filter(s => s.from !== `M3 T${n}`);
    const first = upto[0], sc = x => Object.fromEntries(IL2.KEYS.map(k => [k, x.r.scores[k].s]));
    let best = IL2.KEYS[0], gain = -9;
    IL2.KEYS.forEach(k => { const g = me.r.scores[k].s - first.r.scores[k].s; if (g > gain) { gain = g; best = k; } });
    ctx.history = {
      tries: upto.map(x => ({ mock: x.m, total: x.r.total, scores: sc(x), submitted: x === upto[upto.length - 1] })),
      used: { 1: doneOf(t, 1).length, 2: doneOf(t, 2).length, 3: upto.filter(x => x.m === 3).length },
      checks_fixed: checkable.filter(s => s.status === "fixed").length, checks_total: checkable.length,
      most_gain: best, most_gain_txt: `${first.r.scores[best].s} \u2192 ${me.r.scores[best].s} out of 5`
    };
    ctx.kind = `MOCK 3 \u00b7 TRY ${n} OF 5`;
  }
  return ctx;
}

/* ---------- small pop-ups: confirm, busy spinner, confetti ---------- */
function ask(o) {
  return new Promise(res => {
    const m = $("cfModal");
    $("cfIcon").innerHTML = o.icon || "&#10067;"; $("cfTitle").textContent = o.title; $("cfText").innerHTML = o.text;
    $("cfOk").textContent = o.ok || "OK"; $("cfAlt").textContent = o.alt || ""; $("cfAlt").classList.toggle("hide", !o.alt);
    $("cfNo").textContent = o.cancel || "Cancel"; $("cfNo").classList.toggle("hide", o.cancel === false);
    const done = v => { m.classList.add("hide"); $("cfOk").onclick = $("cfAlt").onclick = $("cfNo").onclick = null; res(v); };
    $("cfOk").onclick = () => done("ok"); $("cfAlt").onclick = () => done("alt"); $("cfNo").onclick = () => done("cancel");
    m.classList.remove("hide"); $("cfOk").focus();
  });
}
function busy(text) { $("busyText").textContent = text || ""; $("busy").classList.toggle("hide", !text); }
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  const cols = ["#e3b04b", "#14295e", "#12805c", "#3b6fd8", "#d9822b", "#f2c9a0"];
  for (let i = 0; i < 70; i++) { const s = document.createElement("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = cols[i % cols.length]; s.style.animationDelay = Math.random() * 0.6 + "s"; s.style.animationDuration = 1.8 + Math.random() * 1.4 + "s"; s.style.setProperty("--x", (Math.random() * 160 - 80) + "px"); s.style.setProperty("--r", (Math.random() * 720 - 360) + "deg"); box.appendChild(s); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3800);
}
$("cfModal").addEventListener("keydown", e => { if (e.key === "Escape" && !$("cfNo").classList.contains("hide")) $("cfNo").click(); });

/* ---------- badges ---------- */
function badges(t) {
  const d = allDone(t), b = [];
  if (d.length) b.push(["&#127897;", "First interview"]);
  if (doneOf(t, 1).length) b.push(["&#128275;", "Level 2 unlocked"]);
  if (d.some((x, i) => i && x.r.total - d[i - 1].r.total >= 3)) b.push(["&#128640;", "Big jump (+3)"]);
  if (d.some(x => (x.r.checks || []).some(c => c.status === "fixed"))) b.push(["&#128295;", "Feedback fixer"]);
  if (d.some(x => x.r.total >= 29)) b.push(["&#11088;", "Strong (29+)"]);
  if (LS.get("sub3", null)) b.push(["&#127942;", "Final submitted"]);
  return b;
}

/* ---------- render ---------- */
const DOTS = (list, cur) => Array.from({ length: MAXTRY }, (_, i) => { const x = list[i]; return `<i class="${x ? (x.status === "done" ? "f" : x.status === "open" ? "o" : "s") : ""}${cur && x && x.n === cur ? " c" : ""}" title="${x ? `Try ${x.n}: ${x.status === "done" ? x.r.total + "/40" : x.status === "open" ? "in progress" : x.status === "flagged" ? "could not be verified" : "not finished"}` : "not used"}"></i>`; }).join("");
function renderMock() {
  const t = getT(), fz = LS.get("frozen", {}), sub = LS.get("sub3", null);
  if (!renderMock.init) { mock = [3, 2, 1].find(m => stateOf(m, t, fz, sub) !== "locked") || 1; if ([1, 2, 3].includes(WHERE.mock) && stateOf(WHERE.mock, t, fz, sub) !== "locked") mock = WHERE.mock; renderMock.init = true; }
  $("badges").innerHTML = badges(t).map(([i, n]) => `<span class="badge">${i} ${n}</span>`).join("");
  $("levelMap").innerHTML = [1, 2, 3].map(m => {
    const s = stateOf(m, t, fz, sub), d = doneOf(t, m), best = d.length ? Math.max(...d.map(x => x.r.total)) : null;
    const tag = s === "locked" ? "&#128274; Locked" : s === "frozen" || s === "full" ? "&#10052; Closed" : s === "submitted" ? "&#9989; Submitted" : d.length ? "&#9654; Open" : "&#10024; Ready";
    return `${m > 1 ? `<span class="lvPath${s === "locked" ? "" : " on"}" aria-hidden="true"></span>` : ""}<button class="lvNode ${s}${m === mock ? " sel" : ""}" data-m="${m}" ${s === "locked" ? 'aria-disabled="true"' : ""}><span class="lvIcon">${MOCKINFO[m].icon}</span><span class="lvK">Level ${m} · ${MOCKINFO[m].kind}</span><b>${MOCKINFO[m].name}</b><span class="lvTag">${tag}</span><span class="tryDots">${DOTS(t[m])}</span><span class="lvBest">${best != null ? `Best ${best}/40` : s === "locked" ? `Finish 1 try of Level ${m - 1}` : "No report yet"}</span></button>`;
  }).join("");
  $("levelMap").querySelectorAll(".lvNode").forEach(b => b.onclick = () => {
    const m = Number(b.dataset.m);
    if (stateOf(m, getT(), LS.get("frozen", {}), LS.get("sub3", null)) === "locked") { toast(`&#128274; Level ${m} opens after you finish at least one report in Level ${m - 1}.`, 5000); return; }
    mock = m; saveWhere({ mock }); renderMock();
  });
  const s = stateOf(mock, t, fz, sub), list = t[mock], open = list.find(x => x.status === "open");
  const nextN = list.length + 1, I = MOCKINFO[mock];
  $("mrTop").innerHTML = `<div><span class="lvK">Level ${mock} · ${I.kind}</span><h2>${I.icon} Mock ${mock}: ${I.name}</h2><p class="soft">${I.blurb}</p></div><div class="chips"><span class="chip">&#10067; ${I.q}</span><span class="chip">&#128257; ${list.length} of ${MAXTRY} tries used</span><span class="chip">${mock === 3 ? "&#128228; You submit 1 report" : "&#127891; Practice: nothing is sent"}</span></div>`;
  const closed = s === "frozen" || s === "full" || s === "submitted";
  $("mrLocked").classList.toggle("hide", !closed);
  $("mrLocked").innerHTML = s === "submitted" ? `&#9989; <b>Mock 3 is submitted.</b> Your trainer has your final report. You can still view and download every try below.`
    : s === "frozen" ? `&#10052; <b>Mock ${mock} is closed</b> because you started Mock ${mock + 1}. Your reports stay below to view and download.`
    : s === "full" ? `&#127937; <b>All 5 tries used.</b> ${mock < 3 ? `Move on to Mock ${mock + 1}.` : "Choose your best try below and submit it."}` : "";
  document.querySelectorAll(".flowTabs, .flowPane").forEach(e => e.classList.toggle("hide", closed));
  if (!closed) setFlow(flow);
  $("tryBanner").innerHTML = `<span class="tryDots big">${DOTS(list, open ? open.n : 0)}</span><b>${open ? `Try ${open.n} of ${MAXTRY} is in progress` : `This will be Try ${nextN} of ${MAXTRY}`}</b>`;
  $("jdChangeRow").classList.toggle("hide", mock !== 3);
  const inp = LS.get("inputs", {});
  if (!$("resume").value && inp.resume) $("resume").value = inp.resume;
  if (!$("jd").value && inp.jd) $("jd").value = inp.jd;
  // tries gallery
  $("triesHead").textContent = list.length ? `Your Mock ${mock} tries` : `Your Mock ${mock} tries will appear here`;
  $("tries").innerHTML = list.length ? list.map(x => {
    const d = x.status === "done" && x.r, prev = d ? reportCtx(t, mock, x.n).prevTotal : null, diff = d && prev != null ? x.r.total - prev : null;
    const when = new Date(x.made_at || x.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    return `<div class="tryCard ${x.status}${sub && sub.code === x.code ? " subd" : ""}"><span class="tn">Try ${x.n}</span>${d ? `<b class="ts">${x.r.total}<small>/40</small></b>${diff != null ? `<span class="td ${diff >= 0 ? "up" : "down"}">${diff > 0 ? "&#9650; " + diff : diff < 0 ? "&#9660; " + -diff : "="}</span>` : ""}<span class="tw">${when}</span><span class="tb"><button class="btn sm" data-view="${x.n}">View</button><button class="btn sm ghost" data-pdf="${x.n}" aria-label="Download PDF of try ${x.n}">PDF</button></span>${sub && sub.code === x.code ? '<span class="tsub">&#9989; Submitted</span>' : ""}`
      : x.status === "open" ? `<b class="ts dim">&#9203;</b><span class="tw">Started ${when}</span><span class="tb"><button class="btn sm acc" data-goflow="3">Paste result</button></span>` : x.status === "flagged" ? `<b class="ts dim">&#9888;&#65039;</b><span class="tw">Could not be verified: the prompt or the result was changed</span>` : `<b class="ts dim">&mdash;</b><span class="tw">Not finished (replaced by a newer try)</span>`}</div>`;
  }).join("") : `<p class="soft" style="margin:0">Each try gives you a report. You can look back at every one and download it.</p>`;
  $("tries").querySelectorAll("[data-view]").forEach(b => b.onclick = () => openReport(mock, Number(b.dataset.view)));
  $("tries").querySelectorAll("[data-pdf]").forEach(b => b.onclick = () => downloadPdf(mock, Number(b.dataset.pdf), b));
  $("tries").querySelectorAll("[data-goflow]").forEach(b => b.onclick = () => { setFlow(3); $("mrPanel").scrollIntoView({ behavior: "smooth", block: "start" }); });
  renderSubmit(t, s, sub);
}
function setFlow(f) {
  flow = f;
  document.querySelectorAll(".flowTabs button").forEach(b => { b.setAttribute("aria-selected", String(Number(b.dataset.f) === f)); });
  [1, 2, 3].forEach(i => $("fp" + i).classList.toggle("on", i === f));
  const inp = LS.get("inputs", {}), ready = (inp.resume || "").trim().length >= 200 && (inp.jd || "").trim().length >= 150;
  $("ft1").classList.toggle("done", ready);
  saveWhere({ step: "f" + f });
}
document.querySelectorAll(".flowTabs button").forEach(b => b.onclick = () => setFlow(Number(b.dataset.f)));
document.querySelectorAll("[data-next]").forEach(b => b.onclick = () => { setFlow(Number(b.dataset.next)); $("mrPanel").scrollIntoView({ behavior: "smooth", block: "start" }); });
["resume", "jd"].forEach(id => $(id).addEventListener("input", () => { const i = LS.get("inputs", {}); i[id] = $(id).value; LS.set("inputs", i); }));
$("resultPaste").addEventListener("input", () => { const p = LS.get("pastes", {}); p[mock] = $("resultPaste").value; LS.set("pastes", p); });

/* ---------- step 2: copy the prompt (each new copy = one try) ---------- */
function newCode(m) { const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", rnd = crypto.getRandomValues(new Uint8Array(6)); return `IL${m}-` + [...rnd].map(x => ABC[x % ABC.length]).join(""); }
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove(); return ok;
  }
}
$("copyPrompt").onclick = () => needDetails(async () => {
  const say = (c, x) => { $("copyMsg").className = "status " + c; $("copyMsg").textContent = x; };
  const resume = $("resume").value.trim(), jd = $("jd").value.trim();
  if (resume.length < 200) { say("warn", "Please paste your full resume text in Prepare first."); setFlow(1); $("resume").focus(); return; }
  if (jd.length < 150) { say("warn", "Please paste the full job description in Prepare first."); setFlow(1); $("jd").focus(); return; }
  let t = getT(); const fz = LS.get("frozen", {}), sub = LS.get("sub3", null), s = stateOf(mock, t, fz, sub);
  if (s !== "open") { say("warn", s === "locked" ? `Finish one Mock ${mock - 1} report first.` : `Mock ${mock} is closed.`); return; }
  const list = t[mock], open = list.find(x => x.status === "open");
  let reuse = null;
  if (open) {
    const mins = (Date.now() - Date.parse(open.at)) / 60000;
    if (mins < LIMIT_MIN) {
      const c = await ask({ icon: "&#128257;", title: `Try ${open.n} is still open`, text: `Did you lose the prompt? Copy <b>Try ${open.n}</b> again. Or start <b>Try ${open.n + 1}</b> fresh: that uses one more of your 5 tries.`, ok: `Copy Try ${open.n} again`, alt: list.length < MAXTRY ? `Start Try ${open.n + 1}` : "", cancel: "Cancel" });
      if (c === "cancel") return;
      if (c === "ok") reuse = open;
    }
  }
  if (!reuse && list.length >= MAXTRY) { say("warn", `All ${MAXTRY} tries of Mock ${mock} are used.`); return; }
  if (!reuse && mock > 1 && !fz[mock - 1]) {
    const c = await ask({ icon: "&#128274;", title: `Start Mock ${mock}?`, text: `Once you copy this prompt, <b>Mock ${mock - 1} closes for good</b> (you used ${t[mock - 1].length} of ${MAXTRY} tries). Your Mock ${mock - 1} reports stay here to view and download.`, ok: `Yes, start Mock ${mock}`, cancel: "Not yet" });
    if (c !== "ok") return;
  }
  t = getT();
  const n = reuse ? reuse.n : t[mock].length + 1, code = reuse ? reuse.code : newCode(mock);
  const pd = promptData(t, mock, n), st = LS.get("student", {});
  const jdc = mock === 3 && $("jdChanged").checked;
  const fresh = jdc && !t[3].some(y => y.n < n && y.fresh);
  const text = window.buildPrompt(mock, Object.assign({ name: st.name, sec: st.sec, roll: st.roll, spec: st.spec, resume, jd, code, tryNo: n, jdChanged: jdc, freshProfile: reuse ? !!reuse.fresh : fresh }, pd));
  const ok = await copyText(text);
  if (!ok) { say("warn", "Copy did not work in this browser. Please try Google Chrome."); return; }
  { const pr = LS.get("prompts", {}); pr[code] = text; const keys = Object.keys(pr); while (keys.length > 16) delete pr[keys.shift()]; LS.set("prompts", pr); } // exact prompt kept on this laptop for the trainer's chat check
  if (!reuse) {
    t[mock].forEach(x => { if (x.status === "open") x.status = "skipped"; });
    t[mock].push({ n, code, at: new Date().toISOString(), status: "open", steps: pd.steps, fresh: fresh || undefined });
    saveT(t);
    if (mock > 1) { const f = LS.get("frozen", {}); for (let m = 1; m < mock; m++) f[m] = true; LS.set("frozen", f); markDirty(true); }
    track("prompt", "mock" + mock, n, { code });
  }
  say("ok", `Try ${n} prompt copied. Open Claude, paste it in a new chat and send.`);
  const btn = $("copyPrompt"); btn.classList.add("copied"); btn.lastChild.textContent = "Copied!";
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove("copied"); btn.lastChild.textContent = "Copy interview prompt"; }, 4000);
  toast(`&#10003; Mock ${mock} · Try ${n} prompt copied. Click <b>Open Claude</b>, paste it (Ctrl+V or Cmd+V) and send.`, 7000);
  renderMock();
});

/* ---------- step 3: make the report ---------- */
$("makeReport").onclick = () => needDetails(async () => {
  const say = (c, x) => { $("repMsg").className = "status " + c; $("repMsg").textContent = x; };
  let r, raw;
  try { raw = IL2.extract($("resultPaste").value); r = IL2.parse($("resultPaste").value); } catch (e) { say("warn", e.message); return; }
  if (r.lab !== "IL3") { say("warn", "This result comes from an older version of the interview prompt. Please copy a fresh prompt from this page and do the interview again."); return; }
  if (r.mock !== mock) { say("warn", `This is a Mock ${r.mock} result, but you are in Mock ${mock}. Tap Level ${r.mock} on the map first.`); return; }
  const t = getT(), x = t[mock].find(y => y.code === r.code);
  if (!x) { say("warn", r.code ? `This result's mock code (${r.code}) does not match any Mock ${mock} prompt copied on this page. Copy the prompt in step 2 and do the interview in a new Claude chat.` : "This result has no mock code. Copy the prompt in step 2 and do the interview in a new Claude chat."); return; }
  if (x.status === "done") { say("ok", `This is your Try ${x.n} report (${x.r.total}/40).`); openReport(mock, x.n); return; }
  if (x.status === "flagged") { say("warn", `Try ${x.n} could not be verified, so it cannot count. Copy a fresh prompt in step 2 and paste it into Claude without changing anything.`); return; }
  if (x.status === "skipped") { say("warn", `This result belongs to Try ${x.n}, which was replaced when you started a newer try. Paste the result of your latest try.`); return; }
  const fz = LS.get("frozen", {}); if (fz[mock] || (mock === 3 && LS.get("sub3", null))) { say("warn", `Mock ${mock} is closed, so new results cannot be added.`); return; }
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(x.at)) / 60000));
  if (mins > LIMIT_MIN) {
    say("warn", `This result came ${mins >= 180 ? Math.floor(mins / 60) + " hours" : mins + " minutes"} after you copied the prompt. Each try must be finished in one sitting, within 2 hours. Copy a fresh prompt in step 2 and start again.`);
    track("late", "mock" + mock, mins, { code: r.code }); return;
  }
  const vf = window.ILCheck.verify(raw, { mock, tryNo: x.n, code: x.code, steps: x.steps || [] });
  if (vf.level === "red") {
    x.status = "flagged"; x.flag = { at: new Date().toISOString(), why: vf.red.concat(vf.orange).slice(0, 8) }; saveT(t);
    track("flag", "mock" + mock, x.n, { code: x.code, n: x.n, why: x.flag.why.join(" | ").slice(0, 900) });
    const p = LS.get("pastes", {}); delete p[mock]; LS.set("pastes", p); $("resultPaste").value = "";
    renderMock();
    ask({ icon: "&#9888;&#65039;", title: "This report could not be verified", text: `Try ${x.n} does not match the prompt this page gave you, so it cannot count. Your trainer can see why. Please copy a fresh prompt in step 2, paste it into a new Claude chat <b>without changing anything</b>, and do the interview again.`, ok: "OK", cancel: false });
    return;
  }
  busy("Making your report...");
  await new Promise(z => setTimeout(z, 350));
  const snap = x.steps || [];
  r.checks = r.checks.map(c => { const s = snap.find(z => z.id === c.id); return s ? Object.assign(c, { from: s.from, step: s.step }) : null; }).filter(Boolean);
  r.attempt = x.n; x.r = r; x.status = "done"; x.made_at = new Date().toISOString(); x.mins = mins;
  if (vf.level === "orange") x.check = { level: "orange", why: vf.orange.slice(0, 8) };
  saveT(t);
  const ctx = reportCtx(t, mock, x.n);
  track("try", "mock" + mock, r.total, { code: r.code, n: x.n, mins, prompt_at: x.at, questions: r.questions_asked, typed: r.integrity.typed, ai: r.integrity.ai_like, help: r.integrity.help_requests, note: r.integrity.note, check: vf.level, check_why: vf.orange.join(" | ").slice(0, 900), scores: Object.fromEntries(IL2.KEYS.map(k => [k, r.scores[k].s])) });
  const p = LS.get("pastes", {}); delete p[mock]; LS.set("pastes", p); $("resultPaste").value = "";
  busy("");
  say("ok", `Try ${x.n} report ready: ${r.total}/40.`);
  renderMock(); renderHome();
  openReport(mock, x.n);
  const up = ctx.prevTotal == null || r.total > ctx.prevTotal;
  if (up) confetti();
  if (x.n === 1 && mock < 3) toast(`&#128275; ${mock === 1 ? "Level 2 is now open. " : "Level 3 is now open. "}You can also try Mock ${mock} again (up to 5 tries).`, 8000);
});

/* ---------- report viewer + PDF ---------- */
function studentInfo() { const st = LS.get("student", {}); return { name: st.name || "", roll: st.roll || "", sec: st.sec || "" }; }
function openReport(m, n) {
  const t = getT(), x = t[m].find(y => y.n === n); if (!x || !x.r) return;
  viewing = { m, n };
  $("rvTitle").textContent = `Mock ${m} · Try ${n} · ${x.r.total}/40`;
  IL2.render($("rvBody"), x.r, reportCtx(t, m, n));
  $("rvModal").classList.remove("hide"); $("rvBody").scrollTop = 0; $("rvClose").focus();
  document.body.classList.add("noscroll");
}
function closeReport() { $("rvModal").classList.add("hide"); document.body.classList.remove("noscroll"); viewing = null; }
$("rvClose").onclick = closeReport;
$("rvModal").addEventListener("keydown", e => { if (e.key === "Escape" && !document.getElementById("rvPop")?.classList.contains("on")) closeReport(); });
async function makePdf(m, n) {
  const t = getT(), x = t[m].find(y => y.n === n);
  return IL2.pdf(x.r, studentInfo(), reportCtx(t, m, n));
}
async function downloadPdf(m, n, btn) {
  if (btn) btn.disabled = true; busy("Making your PDF...");
  try {
    const doc = await makePdf(m, n), si = studentInfo();
    doc.save(`Mock${m}_Try${n}_` + IL2.fileName(si));
    busy(""); toast("&#10003; PDF downloaded. Find it in your Downloads folder.", 5000);
  } catch (e) { busy(""); ask({ icon: "&#9888;&#65039;", title: "PDF not made", text: "The PDF could not be made in this browser. Please try Google Chrome. (" + esc(e.message) + ")", ok: "OK", cancel: false }); }
  if (btn) btn.disabled = false;
}
$("rvPdf").onclick = () => viewing && downloadPdf(viewing.m, viewing.n, $("rvPdf"));

/* ---------- Mock 3: pick one try and submit it ---------- */
let pick3 = null;
function cleanChatLink(v) {
  const m = String(v || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?claude\.ai\/share\/([A-Za-z0-9-]{8,80})\/?(?:[?#].*)?$/);
  return m ? "https://claude.ai/share/" + m[1] : "";
}
function renderSubmit(t, s, sub) {
  const card = $("submitCard"), d = doneOf(t, 3);
  card.classList.toggle("hide", mock !== 3 || !d.length);
  if (mock !== 3 || !d.length) return;
  if (sub) {
    $("subBody").innerHTML = `<div class="subDone"><span class="big">&#9989;</span><div><b>Submitted: Try ${sub.n}, ${sub.total}/40</b><p class="soft" style="margin:2px 0 0">${new Date(sub.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · saved for your trainer as ${esc(sub.file || "")}</p></div></div>`;
    return;
  }
  if (!pick3 || !d.some(x => x.n === pick3)) pick3 = d.reduce((a, b) => (b.r.total >= a.r.total ? b : a)).n;
  $("subBody").innerHTML = `<p class="soft" style="margin:0 0 10px">Tick the one try you want your trainer to see. Then paste that try's chat link.</p>
    <div class="pickRow" role="radiogroup" aria-label="Choose a try">${d.map(x => `<button class="pick${x.n === pick3 ? " on" : ""}" role="radio" aria-checked="${x.n === pick3}" data-n="${x.n}"><span class="tick">&#10003;</span>Try ${x.n}<b>${x.r.total}/40</b></button>`).join("")}</div>
    <div class="howShare"><span>In that Claude chat:</span><span class="chip">1 Share</span><span class="chip">2 Anyone with the link</span><span class="chip">3 Save</span><span class="chip">4 Copy link</span></div>
    <input id="chatLink" type="url" autocomplete="off" spellcheck="false" placeholder="https://claude.ai/share/..." value="${esc(LS.get("link3", ""))}">
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:12px"><button class="btn acc" id="sendReport"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>Submit to trainer</button></div>
    <p class="status" id="sendMsg" aria-live="polite"></p>`;
  $("subBody").querySelectorAll(".pick").forEach(b => b.onclick = () => { pick3 = Number(b.dataset.n); renderSubmit(getT(), s, null); });
  $("chatLink").addEventListener("input", () => LS.set("link3", $("chatLink").value.trim()));
  $("sendReport").onclick = () => sendFinal();
}
let sending = false;
async function sendFinal() {
  if (sending) return;
  const a = authNow(); if (!a || !C.trackUrl) { needDetails(() => {}); return; }
  const say = (c, x) => { $("sendMsg").className = "status " + c; $("sendMsg").textContent = x; };
  const t = getT(), x = t[3].find(y => y.n === pick3 && y.status === "done");
  if (!x) return;
  const chat = cleanChatLink($("chatLink").value);
  if (!chat) { say("warn", $("chatLink").value.trim() ? "That link does not look right. It starts with https://claude.ai/share/" : "Please paste the Claude chat link of this try first."); $("chatLink").focus(); return; }
  const c = await ask({ icon: "&#128228;", title: `Submit Try ${x.n} (${x.r.total}/40)?`, text: "You can submit only once. After this, Mock 3 closes. Make sure the chat link is from this same try.", ok: "Yes, submit", cancel: "Not yet" });
  if (c !== "ok") return;
  sending = true; busy("Sending your final report to your trainer. Keep this page open (about 10 to 20 seconds)...");
  try {
    const si = studentInfo(), doc = await makePdf(3, x.n), file = IL2.fileName(si);
    const pdf64 = doc.output("datauristring").split(",")[1];
    const d = allDone(t);
    const journey = d.map(y => ({ m: y.m, n: y.n, total: y.r.total }));
    const body = JSON.stringify({ epoch: LS.get("epoch", ""), auth: { roll: a.roll, name: a.name, pw: a.pw }, final: { n: x.n, code: x.code, chat, total: x.r.total, questions: x.r.questions_asked, checks: (() => { const h = reportCtx(t, 3, x.n).history; return { fixed: h.checks_fixed, total: h.checks_total }; })(), scores: Object.fromEntries(IL2.KEYS.map(k => [k, x.r.scores[k].s])), integrity: x.r.integrity, mins: x.mins || 0, trainer: x.r.trainer, journey, file, pdf: pdf64, check: x.check ? x.check.level : "green", check_why: x.check ? x.check.why.join(" | ") : "", prompt: (LS.get("prompts", {})[x.code] || "").slice(0, 120000), flagged: t[3].filter(y => y.status === "flagged").length + t[1].filter(y => y.status === "flagged").length + t[2].filter(y => y.status === "flagged").length } });
    let ok = false;
    for (let i = 0; i < 2 && !ok; i++) {
      await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body }).catch(() => {});
      for (let k = 0; k < 5 && !ok; k++) {
        const got = await fetchState(a).catch(() => null);
        ok = !!(got && got.final && got.final.code === x.code);
        if (!ok) await new Promise(z => setTimeout(z, 2500));
      }
    }
    busy("");
    if (ok) {
      const sub = { n: x.n, code: x.code, total: x.r.total, at: new Date().toISOString(), file };
      LS.set("sub3", sub); markDirty(true);
      renderMock(); renderHome(); confetti();
      ask({ icon: "&#127942;", title: "Submitted!", text: `Your final report (Try ${x.n}, ${x.r.total}/40) and chat link reached your trainer. Well done on finishing the journey.`, ok: "OK", cancel: false });
    } else say("warn", "Not submitted yet (slow or no internet). Check your connection and click Submit again.");
  } catch (e) { busy(""); say("warn", "Not submitted (" + e.message + "). Click Submit again."); }
  sending = false;
}

/* ---------- start ---------- */
function resumeWhere(greet) {
  const st = LS.get("student", null); if (!st) return;
  const v = WHERE.v || "home";
  go(v, false); history.replaceState(null, "", "#" + v);
  if (v === "mock" && /^f[123]$/.test(WHERE.step || "")) setFlow(Number(WHERE.step[1]));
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
    if (epochCheck(got) || (got && got.status === "new")) { SS.set("auth", null); location.reload(); return; }
    if (got && got.status === "ok") { mergeIn(got.data); if (WHERE.v === "home") renderHome(); if (WHERE.v === "learn" && !cur) renderLearn(); if (WHERE.v === "mock") renderMock(); markDirty(); }
    else if (got && (got.status === "badpw" || got.status === "taken" || got.status === "setpw")) { SS.set("auth", null); renderWho(); openAuth("login"); }
  }).catch(() => {});
  if (!["home", "learn", "mock"].includes(h)) resumeWhere(true);
})();
})();
