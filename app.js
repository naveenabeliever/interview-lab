/* Interview Lab app: navigation, student details, videos with watch tracking, Mock Room. */
(function () {
const $ = id => document.getElementById(id);
const C = window.CONFIG;
const LS = {
  get(k, d) { try { const v = localStorage.getItem("il_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("il_" + k, JSON.stringify(v)); } catch (e) {} }
};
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
async function flush() {
  if (flushing || !C.trackUrl) return;
  const q = LS.get("queue", []); if (!q.length) return;
  flushing = true;
  try {
    await fetch(C.trackUrl, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ events: q }) });
    LS.set("queue", LS.get("queue", []).slice(q.length));
  } catch (e) { /* offline: keep the queue and try again later */ }
  flushing = false;
}
window.addEventListener("online", flush);
setTimeout(flush, 1500);

/* ---------- navigation ---------- */
function go(v, push = true) {
  if (!["home", "learn", "mock"].includes(v)) v = "home";
  document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  document.querySelectorAll(".nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === v ? "true" : "false"));
  if (push && location.hash !== "#" + v) history.pushState(null, "", "#" + v);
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
  const st = LS.get("student", null);
  $("whoAv").innerHTML = AVATAR;
  $("whoName").textContent = st ? `${st.name.split(" ")[0]} · ${st.roll}` : "Add your details";
}
function askDetails(then) {
  const st = LS.get("student", {}) || {};
  $("stName").value = st.name || ""; $("stRoll").value = st.roll || ""; $("stSpec").value = st.spec || "";
  $("dmErr").textContent = ""; afterDetails = then || null;
  $("detailsModal").classList.remove("hide"); setTimeout(() => $("stName").focus(), 50);
}
function needDetails(then) { if (LS.get("student", null)) then(); else askDetails(then); }
$("whoBtn").onclick = () => askDetails();
$("dmCancel").onclick = () => $("detailsModal").classList.add("hide");
$("dmSave").onclick = () => {
  const name = $("stName").value.trim().replace(/\s+/g, " "), roll = $("stRoll").value.trim().toUpperCase().replace(/\s+/g, ""), spec = $("stSpec").value;
  if (name.length < 3) return $("dmErr").textContent = "Please enter your full name.";
  if (roll.length < 3) return $("dmErr").textContent = "Please enter your roll number.";
  if (!spec) return $("dmErr").textContent = "Please choose your specialisation.";
  const old = LS.get("student", null);
  LS.set("student", { name, roll, spec });
  $("detailsModal").classList.add("hide"); renderWho();
  if (!old || old.roll !== roll || old.name !== name) track("hello", "site", 1);
  const f = afterDetails; afterDetails = null; if (f) f();
  renderHome();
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
let segOn = "before";
function renderLearn() {
  const w = LS.get("watch", {});
  $("segList").innerHTML = C.segments.map(s => {
    const n = s.videos.length, d = s.videos.filter(v => (w[v.id] || 0) >= C.watchedAt).length;
    return `<button class="seg" role="tab" aria-selected="${s.id === segOn}" data-seg="${s.id}"><b>${esc(s.title)}</b><small>${s.status === "open" ? `${d} of ${n} watched` : esc(s.soonText)}</small>${s.status === "open" ? `<div class="bar"><i style="width:${n ? d / n * 100 : 0}%"></i></div>` : ""}</button>`;
  }).join("") + `<div class="note" style="font-size:14px">Watch the <b>Before the interview</b> videos before Mock 1. They show you what a good answer looks like.</div>`;
  $("segList").querySelectorAll(".seg").forEach(b => b.onclick = () => { segOn = b.dataset.seg; renderLearn(); });
  const s = C.segments.find(x => x.id === segOn);
  if (s.status !== "open" || !s.videos.length) {
    $("segBody").innerHTML = `<h2>${esc(s.title)}</h2><p class="soft">${esc(s.blurb)}</p><div class="soon"><div class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div><h3>${esc(s.soonText || "Coming soon")}</h3><p class="soft" style="margin:0">These videos will appear here. Keep going with the Before the interview set and your mocks.</p></div>`;
    return;
  }
  $("segBody").innerHTML = `<h2>${esc(s.title)}</h2><p class="soft">${esc(s.blurb)}</p><div class="vgrid">${s.videos.map(v => {
    const p = Math.min(1, w[v.id] || 0), done = p >= C.watchedAt;
    return `<button class="vcard" data-vid="${v.id}"><div class="thumb" style="background-image:url('videos/${v.id}.jpg')"><span class="badge">${done ? '<span class="pill good">&#10003; Watched</span>' : p > 0.02 ? `<span class="pill acc">${Math.round(p * 100)}% watched</span>` : ""}</span><span class="play"><i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></i></span><span class="dur">${esc(v.mins)}</span>${p > 0.02 ? `<span class="vbar"><i style="width:${p * 100}%"></i></span>` : ""}</div>
    <div class="vbody"><span class="k">Video ${esc(v.n)}</span><h3>${esc(v.title)}</h3><p>${esc(v.desc)}</p><div class="act"><span class="btn ${done ? "ghost" : "acc"} sm">${done ? "Watch again" : p > 0.02 ? "Continue" : "Watch"}</span></div></div></button>`;
  }).join("")}</div>`;
  $("segBody").querySelectorAll(".vcard").forEach(b => b.onclick = () => needDetails(() => openVideo(b.dataset.vid)));
}

/* ---------- player with honest watch tracking (counts real playing time, not skipping) ---------- */
let cur = null, played = 0, lastT = 0, sentMarks = {};
const vid = $("pmVideo");
function openVideo(id) {
  const list = allVideos(), v = list.find(x => x.id === id); if (!v) return;
  cur = v; played = 0; lastT = 0; sentMarks = {};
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
    for (const m of [0.5, C.watchedAt]) if (frac >= m && !sentMarks[m]) { sentMarks[m] = 1; track("watch", cur.id, Math.round(m * 100)); }
    updStatus();
  }
});
vid.addEventListener("seeked", () => { lastT = vid.currentTime; });
vid.addEventListener("ended", () => {
  const w = LS.get("watch", {});
  if ((w[cur.id] || 0) < C.watchedAt && played / vid.duration >= C.watchedAt - 0.05) { w[cur.id] = 1; LS.set("watch", w); track("watch", cur.id, 100); updStatus(); }
});
function closePlayer() {
  vid.pause(); $("playerModal").classList.add("hide");
  if (cur) { const p = LS.get("watch", {})[cur.id] || 0; track("close", cur.id, Math.round(p * 100)); }
  vid.removeAttribute("src"); vid.load(); cur = null; renderLearn(); renderHome();
}
$("pmClose").onclick = closePlayer;
$("playerModal").addEventListener("click", e => { if (e.target.id === "playerModal") closePlayer(); });
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("playerModal").classList.contains("hide")) closePlayer();
  else if (!$("detailsModal").classList.contains("hide")) $("detailsModal").classList.add("hide");
});

/* ---------- mock room ---------- */
let mock = 1;
const MOCKINFO = {
  1: ["Foundation", "Up to 20 questions, about 25 to 35 minutes. A friendly HR-style round on your resume, motivation and the basics."],
  2: ["Depth", "Up to 20 questions, about 25 to 35 minutes. Deeper resume questions, a short case, and questions on your Mock 1 weak spots."],
  3: ["Final panel", "22 to 25 questions, about 35 to 45 minutes. A real panel with mild pressure. Your final 4-page report compares all three mocks."]
};
const MOCKTIME = { 1: "25 to 35", 2: "25 to 35", 3: "35 to 45" };
function renderMock() {
  const res = LS.get("results", {});
  if (!renderMock.init) { const n = [1, 2, 3].find(m => !res[m]) || 3; mock = n; renderMock.init = true; }
  $("mockPick").innerHTML = [1, 2, 3].map(m => `<button class="mp" aria-pressed="${m === mock}" data-m="${m}"><span class="st">${res[m] ? `<span class="pill good">&#10003; ${res[m].total}/40</span>` : m === mock ? '<span class="pill acc">Selected</span>' : ""}</span><span class="k">Mock ${m} of 3</span><h3>${MOCKINFO[m][0]}</h3><p>${MOCKINFO[m][1]}</p></button>`).join("");
  $("mockPick").querySelectorAll(".mp").forEach(b => b.onclick = () => { mock = Number(b.dataset.m); resetReport(); renderMock(); });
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
  const pastes = LS.get("pastes", {});
  $("resultPaste").value = pastes[mock] || "";
  $("resultPaste").placeholder = `Paste your Mock ${mock} result from Claude here: the whole block that starts with {"lab": "IL1", "mock": ${mock}, ...`;
  const span = MOCKTIME[mock];
  $("sitTime").textContent = `${span} minutes, in one sitting.`;
  const t = LS.get("timer", {})[mock];
  if (!tRun) $("tNote").textContent = t ? `Saved: ${fmt(t.secs)} minutes. This time is printed on your report.` : `Start when you say "Ready". Expect about ${span} minutes for Mock ${mock}.`;
  showTime(t ? t.secs : 0);
  $("tStart").disabled = !!(tRun); $("tStop").disabled = !tRun;
  $("sl4").classList.toggle("done", !!res[mock]);
}
$("resultPaste").addEventListener("input", () => { const p = LS.get("pastes", {}); p[mock] = $("resultPaste").value; LS.set("pastes", p); });
["resume", "jd"].forEach(id => $(id).addEventListener("input", () => { const i = LS.get("inputs", {}); i[id] = $(id).value; LS.set("inputs", i); }));

$("copyPrompt").onclick = () => needDetails(async () => {
  const resume = $("resume").value.trim(), jd = $("jd").value.trim();
  if (resume.length < 200) { $("copyMsg").className = "status warn"; $("copyMsg").textContent = "Please paste your full resume text in Step 2 first."; $("resume").focus(); return; }
  if (jd.length < 150) { $("copyMsg").className = "status warn"; $("copyMsg").textContent = "Please paste the full job description in Step 2 first."; $("jd").focus(); return; }
  const st = LS.get("student", {}), res = LS.get("results", {});
  const earlier = mock === 1 ? [] : (mock === 2 ? [res[1]] : [res[1], res[2]]).filter(Boolean);
  const text = window.buildPrompt(mock, { name: st.name, spec: st.spec, resume, jd, earlier, jdChanged: mock === 3 && $("jdChanged").checked });
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove();
  }
  $("copyMsg").className = "status " + (ok ? "ok" : "warn");
  $("copyMsg").textContent = ok ? `Mock ${mock} prompt copied. Now click Open Claude, paste it into a new chat and send.` : "Copy did not work in this browser. Please try Google Chrome.";
  if (ok) { $("sl3").classList.add("done"); track("prompt", "mock" + mock, 1); }
});

/* timer */
let tRun = null, tBase = 0, tStartAt = 0;
function fmt(s) { s = Math.round(s); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }
function showTime(s) { $("tDisp").textContent = fmt(s); }
$("tStart").onclick = () => {
  tBase = 0; tStartAt = Date.now();
  tRun = setInterval(() => showTime((Date.now() - tStartAt) / 1000), 500);
  $("tStart").disabled = true; $("tStop").disabled = false; $("tNote").textContent = "Timer running. Stop it when Claude says the interview has ended.";
};
$("tStop").onclick = () => {
  clearInterval(tRun); tRun = null;
  const secs = Math.round((Date.now() - tStartAt) / 1000);
  const t = LS.get("timer", {}); t[mock] = { secs, at: new Date().toISOString() }; LS.set("timer", t);
  showTime(secs); $("tStart").disabled = false; $("tStop").disabled = true;
  $("tNote").textContent = `Saved: ${fmt(secs)} minutes. This time is printed on your report.`;
};

/* report */
let curResult = null;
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
  const st = LS.get("student", {}), res = LS.get("results", {}), t = LS.get("timer", {})[r.mock];
  const info = { name: st.name, roll: st.roll, spec: st.spec, date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), time: t ? `${Math.round(t.secs / 60)} min` : "" };
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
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
  res[r.mock] = r; LS.set("results", res);
  curResult = { r, info };
  $("dlReport").classList.remove("hide");
  $("repMsg").className = "status ok";
  $("repMsg").textContent = `Your Mock ${r.mock} report is ready: ${r.total}/40. Check it below, then click Download PDF.`;
  $("sl4").classList.add("done");
  track("mock", "mock" + r.mock, r.total, { mins: t ? Math.round(t.secs / 60) : null, questions: r.questions_asked, typed: r.typed_suspected });
  renderHome(); renderMock();
});
$("dlReport").onclick = async () => {
  if (!curResult) return;
  $("dlReport").disabled = true; $("repMsg").className = "status"; $("repMsg").textContent = "Making your PDF. This takes a few seconds...";
  try { await window.downloadReport($("reportStage"), curResult.r, curResult.info); $("repMsg").className = "status ok"; $("repMsg").textContent = "Downloaded. Find it in your Downloads folder, and upload it where your trainer asks."; }
  catch (e) { $("repMsg").className = "status warn"; $("repMsg").textContent = "The PDF could not be made in this browser. Please use Google Chrome on a laptop. (" + e.message + ")"; }
  $("dlReport").disabled = false;
};

/* ---------- start ---------- */
renderWho();
go(location.hash.slice(1) || "home", false);
})();
