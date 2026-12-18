/* Interview Lab report v2: reads Claude's result (lab "IL2"), shows it on screen with tap-for-why pop-ups,
   and draws the PDF with reportpdf.js (vector drawing, no screenshots, nothing cut). */
(function () {
const AREAS = [
  ["impression", "First impression"], ["structure", "Structure and clarity"], ["evidence", "Evidence from your profile"],
  ["technical", "Technical basics"], ["fluency", "Fluency and language"], ["composure", "Composure"],
  ["fit", "Job and company fit"], ["closing", "Closing and questions"]
];
const KEYS = AREAS.map(a => a[0]);
const NAME = Object.fromEntries(AREAS);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const str = (v, max) => { let t = v == null ? "" : String(Array.isArray(v) ? v.join(", ") : typeof v === "object" ? (v.text || v.title || "") : v).replace(/\s+/g, " ").trim(); if (max && t.length > max) t = t.slice(0, max); return t; };
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const arr = v => Array.isArray(v) ? v : [];
const areaKey = a => { const t = String(a || "").toLowerCase(); return KEYS.find(k => t.includes(k)) || (t.includes("job") ? "fit" : t.includes("clos") || t.includes("question") ? "closing" : t.includes("impress") || t.includes("open") ? "impression" : t.includes("language") || t.includes("grammar") ? "fluency" : t.includes("calm") ? "composure" : t.includes("tech") ? "technical" : t.includes("example") || t.includes("number") ? "evidence" : "structure"); };
const fitOf = f => { f = String(f || "").toLowerCase(); return f.startsWith("on") || f === "yes" ? "on" : f.startsWith("off") || f === "no" ? "off" : "partly"; };
const statusOf = s => { s = String(s || "").toLowerCase().replace(/[^a-z]/g, ""); return s.startsWith("fix") ? "fixed" : s.startsWith("bet") || s.startsWith("impr") ? "better" : "notyet"; };

function extract(text) {
  let t = String(text || "").trim();
  if (!t) throw new Error("The box is empty. In Claude, click Copy on the result box at the end, then paste it here.");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("This does not look like the result box. Copy the whole box from Claude: it starts with { and ends with }.");
  let j = t.slice(a, b + 1);
  try { return JSON.parse(j); } catch (e) {}
  j = j.replace(/,\s*([}\]])/g, "$1").replace(/[\u0000-\u0019]+/g, " ");
  try { return JSON.parse(j); } catch (e) {}
  if (!/"lab"/.test(j)) j = j.replace(/[\u201c\u201d]/g, '"'); // the whole block was written with curly quotes
  try { return JSON.parse(j); } catch (e) {
    throw new Error("Part of the result is missing or broken, so it cannot be read. Copy the whole box again with Claude's Copy button. If it still fails, ask Claude: \"Please write the result block again, exactly as before.\"");
  }
}

/* turns Claude's result into a clean object the report can always draw */
function parse(text) {
  const x = extract(text);
  if (x.lab === "IL1") throw new Error("This result comes from the old version of the interview prompt. Please copy a fresh prompt from this page and do the interview again.");
  if (x.lab !== "IL2" && x.lab !== "IL3") throw new Error("This is not an Interview Lab result. Copy the result box from the Claude chat where you pasted this page's prompt.");
  const mock = num(x.mock, 0, 9, 0);
  if (![1, 2, 3].includes(mock)) throw new Error("The result does not say which mock it is. Copy the whole result box again.");
  const sc = x.scores || {}, scores = {};
  for (const k of KEYS) {
    let v = sc[k];
    if (v == null) throw new Error(`The result is incomplete (no score for ${NAME[k]}). Ask Claude: "Please write the full result block again."`);
    if (Array.isArray(v)) v = { s: v[0], why: v[1] };
    if (typeof v !== "object") v = { s: v };
    scores[k] = { s: num(v.s != null ? v.s : v.score, 1, 5, 3), why: str(v.why || v.reason, 600) || "No reason given.", q: str(v.q || v.quote || v.ev, 600), five: str(v.five, 600) };
  }
  const total = KEYS.reduce((t, k) => t + scores[k].s, 0);
  const sg = x.signals || {};
  const answers = arr(x.answers).slice(0, 40).map((a, i) => Array.isArray(a) ? { n: i + 1, words: num(a[1], 0, 2000, 0), fit: fitOf(a[2]), topic: str(a[3], 80) } : { n: num(a.n, 1, 99, i + 1), words: num(a.words, 0, 2000, 0), fit: fitOf(a.fit), topic: str(a.topic || a.q, 80), note: str(a.note, 200), star: str(a.star, 4).toUpperCase().replace(/[^STAR]/g, ""), pf: a.point_first === true ? 1 : a.point_first === false ? 0 : null, num: a.number === true ? 1 : a.number === false ? 0 : null, unv: str(a.unverified, 120) });
  const avg = answers.length ? Math.round(answers.reduce((t, a) => t + a.words, 0) / answers.length) : 0;
  const r = {
    lab: x.lab, mock, attempt: num(x.try != null ? x.try : x.attempt, 1, 5, 1), code: str(x.code, 20).toUpperCase(),
    student: str(x.student, 80), role: str(x.role, 120), company: str(x.company, 120),
    total, scores,
    headline: str(x.headline, 300) || "Your interview, scored area by area.",
    summary: str(x.summary, 900),
    strengths: arr(x.strengths).slice(0, 2).map(s => ({ area: areaKey(s.area), q: str(s.q || s.quote, 600), why: str(s.why, 600) })).filter(s => s.q || s.why),
    lifts: arr(x.lifts).slice(0, 3).map(l => ({ area: areaKey(l.area), q: str(l.q || l.quote, 600), fix: str(l.fix, 600), rewrite: str(l.rewrite || l.better, 900), drill: str(l.drill, 600) })).filter(l => l.fix),
    checks: arr(x.checks).slice(0, 12).map(c => ({ id: str(c.id, 8).toUpperCase(), from: str(c.from, 20), step: str(c.step, 400), status: statusOf(c.status), q: str(c.q || c.evidence, 600) })),
    signals: {
      filler_per100: num(sg.filler_per100, 0, 99, 0), top_fillers: str(sg.top_fillers, 120) || "none counted",
      avg_words: num(sg.avg_words, 0, 2000, avg) || avg, target_words: "80 to 180", band_lo: 80, band_hi: 180,
      numbers: num(sg.numbers, 0, 99, 0), answers: num(sg.answers, 0, 99, answers.length) || answers.length,
      star: num(sg.star, 0, 99, 0), behavioural: num(sg.behavioural, 0, 99, 0),
      hedges: num(sg.hedges, 0, 99, 0), hedge_example: str(sg.hedge_example, 60) || "none", closing_q: num(sg.closing_q, 0, 20, 0)
    },
    answers,
    language: arr(x.language).slice(0, 5).map(l => ({ said: str(l.said, 300), better: str(l.better, 300), times: num(l.times, 0, 99, 0) })).filter(l => l.said && l.better),
    greeting: x.greeting ? { said: str(x.greeting.said, 200), note: str(x.greeting.note, 200) } : null,
    exit: x.exit ? { said: str(x.exit.said, 200), note: str(x.exit.note, 200) } : null,
    tips: arr(x.tips).slice(0, 3).map(t => typeof t === "object" && t ? str((t.title ? t.title + ": " : "") + (t.text || ""), 500) : str(t, 500)).filter(Boolean),
    asked: arr(x.asked).slice(0, 30).map(q => str(q, 120)).filter(Boolean),
    integrity: { typed: num((x.integrity || {}).typed, 0, 99, 0), ai_like: num((x.integrity || {}).ai_like, 0, 99, 0), help_requests: num((x.integrity || {}).help_requests, 0, 99, 0), note: str((x.integrity || {}).note, 300) },
    questions_asked: answers.length
  };
  if (r.signals.behavioural < r.signals.star) r.signals.behavioural = r.signals.star;
  if (mock === 3) { const t = x.trainer || {}; r.trainer = { started: str(t.started, 400), ended: str(t.ended, 400), still: str(t.still, 400) }; }
  return r;
}

/* ---------- on-screen report ---------- */
const COL = ["#9aa3b8", "#7f97d6", "#3b6fd8", "#2f8f6b", "#12805c"], scol = s => COL[Math.max(1, Math.min(5, s)) - 1];
const FC = { on: "#12805c", partly: "#e2b93b", off: "#d9822b" };
const ST = { fixed: ["Fixed", "#12805c"], better: ["Better", "#3b6fd8"], notyet: ["Not yet", "#d9822b"] };
function level(t) { return t >= 35 ? ["Interview-ready", "#12805c"] : t >= 29 ? ["Strong", "#2a7a3f"] : t >= 21 ? ["Getting there", "#c47f12"] : ["Building", "#3b6fd8"]; }
function pop(title, right, rc, parts) {
  let p = document.getElementById("rvPop");
  if (!p) {
    p = document.createElement("div"); p.id = "rvPop"; p.className = "rvShade";
    p.innerHTML = '<div class="rvPop" role="dialog" aria-modal="true" aria-labelledby="rvPt"><h3><span id="rvPt"></span><span id="rvPs"></span></h3><div id="rvPb"></div><button class="btn acc" id="rvPx" style="width:100%;margin-top:16px">Got it</button></div>';
    document.body.appendChild(p);
    const close = () => { p.classList.remove("on"); if (pop.last) pop.last.focus(); };
    p.addEventListener("click", e => { if (e.target === p || e.target.id === "rvPx") close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && p.classList.contains("on")) close(); });
  }
  pop.last = document.activeElement;
  p.querySelector("#rvPt").textContent = title; const ps = p.querySelector("#rvPs"); ps.textContent = right; ps.style.color = rc || "";
  p.querySelector("#rvPb").innerHTML = parts.filter(x => x[1]).map(([k, v, cls]) => `<div class="rvK">${esc(k)}</div><blockquote class="${cls || ""}">${esc(v)}</blockquote>`).join("");
  p.classList.add("on"); p.querySelector("#rvPx").focus();
}
function ring(total) {
  const [lv, col] = level(total), C = 2 * Math.PI * 50;
  return `<div class="rvRing"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="#e3e7f0" stroke-width="12"/><circle class="v" cx="60" cy="60" r="50" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="0 ${C}" data-d="${total / 40 * C} ${C}"/></svg><div><b>${total}</b><small>out of 40</small></div></div>`;
}
/* ctx: { prevTotal, prev (area scores), tryNo, used } */
function render(el, r, ctx) {
  ctx = ctx || {};
  const [lv, lcol] = level(r.total);
  const diff = ctx.prevTotal != null ? r.total - ctx.prevTotal : null;
  const dots = [1, 2, 3, 4, 5].map(i => `<i class="${i < r.attempt ? "f" : i === r.attempt ? "c" : ""}"></i>`).join("");
  const h = [];
  h.push(`<section class="rvCard rvTop">${ring(r.total)}<div style="flex:1 1 280px"><span class="rvPill" style="background:${lcol}1f;color:${lcol}">${lv}</span>${diff != null ? ` <span class="rvPill" style="background:${diff >= 0 ? "#e2f4ec" : "#fdeee0"};color:${diff >= 0 ? "#12805c" : "#b5651d"}">${diff > 0 ? `&#9650; Up ${diff}` : diff < 0 ? `&#9660; Down ${-diff}` : "Same"} from your last try</span>` : ""}<h2>${esc(r.headline)}</h2><p class="rvSub">${esc(r.summary)}</p><div class="rvDots" aria-label="Try ${r.attempt} of 5">${dots}<span>Mock ${r.mock} · Try ${r.attempt} of 5</span></div></div></section>`);
  h.push(`<section class="rvCard"><h3>Your 8 areas</h3><p class="rvSub">Tap any bar to see why.</p><div class="rvAreas">${AREAS.map(([k, n]) => { const a = r.scores[k], p = ctx.prev && ctx.prev[k]; return `<button class="rvRow" data-k="${k}" aria-label="${esc(n)}, ${a.s} out of 5. Show why"><span class="rvLab">${esc(n)}</span><span class="rvTr"><i style="background:${scol(a.s)}" data-w="${a.s * 20}"></i>${p ? `<b style="left:${p * 20}%" title="last try: ${p}"></b>` : ""}</span><span class="rvSc" style="color:${scol(a.s)}">${a.s}/5</span><span class="rvQ">?</span></button>`; }).join("")}</div>${ctx.prev ? '<p class="rvSub" style="margin:8px 0 0">The thin dark line on a bar marks your last try.</p>' : ""}</section>`);
  if (r.strengths.length) h.push(`<section class="rvCard"><h3>&#11088; What is already working</h3><div class="rvGrid">${r.strengths.map(s => `<div class="rvGood"><b>${esc(NAME[s.area])}</b><blockquote>${esc(s.q)}</blockquote><p>${esc(s.why)}</p></div>`).join("")}</div></section>`);
  if (r.greeting || r.exit) h.push(`<section class="rvCard"><h3>&#128075; Your first and last impression</h3><p class="rvSub">How you walked in and how you left.</p><div class="rvGrid">${[["Walking in", r.greeting], ["Leaving", r.exit]].filter(z => z[1]).map(([t, g]) => `<div class="rvImp"><b>${t}</b><blockquote>${esc(g.said ? "\u201c" + g.said + "\u201d" : "(nothing said)")}</blockquote><p>${esc(g.note)}</p></div>`).join("")}</div></section>`);
  if (r.lifts.length) h.push(`<section class="rvCard"><h3>&#127919; Your next ${r.lifts.length === 1 ? "step" : r.lifts.length + " steps"}</h3><p class="rvSub">Your next interview checks each one.</p>${r.lifts.map((l, i) => `<div class="rvStep"><span class="rvN">${i + 1}</span><div><b>${esc(NAME[l.area])}</b>${l.q ? `<p class="rvQt">${esc(l.q)}</p>` : ""}<p><b>Fix:</b> ${esc(l.fix)}</p>${l.rewrite ? `<p class="rvSay"><b>Try saying:</b> ${esc(l.rewrite)}</p>` : ""}${l.drill ? `<p class="rvDrill">&#9201; <b>10-minute drill:</b> ${esc(l.drill)}</p>` : ""}</div></div>`).join("")}</section>`);
  if (r.checks.length) { const f = r.checks.filter(c => c.status === "fixed").length; h.push(`<section class="rvCard"><h3>&#9989; Feedback check <span class="rvPill" style="background:#e2f4ec;color:#12805c">${f} of ${r.checks.length} fixed</span></h3><p class="rvSub">Every next step from your earlier tries, checked again.</p>${r.checks.map(c => `<div class="rvChk"><span class="rvPill" style="background:${ST[c.status][1]}1f;color:${ST[c.status][1]}">${ST[c.status][0]}</span><div><b>${esc(c.step)}</b> <small>${esc(c.from)}</small><p>${esc(c.q)}</p></div></div>`).join("")}</section>`); }
  const s = r.signals;
  h.push(`<section class="rvCard"><h3>&#128202; Your interview in numbers</h3><div class="rvTiles">${[
    [s.filler_per100, "fillers per 100 words", s.top_fillers, s.filler_per100 <= 3],
    [s.avg_words, "words per answer", "aim for 80 to 180", s.avg_words >= 80 && s.avg_words <= 180],
    [`${s.numbers}/${s.answers}`, "answers with a number", "facts and figures convince", s.answers && s.numbers / s.answers >= 0.4],
    [`${s.star}/${s.behavioural}`, "stories with a result", "situation, action, result", s.behavioural && s.star / s.behavioural >= 0.7],
    [s.hedges, "unsure phrases", s.hedges ? `like "${s.hedge_example}"` : "none", s.hedges <= 2],
    [s.closing_q, "questions you asked", "2 or 3 is ideal", s.closing_q >= 2]
  ].map(([v, k, sub, ok]) => `<div class="rvTile ${ok ? "ok" : ""}"><b>${esc(v)}</b><span>${esc(k)}</span><small>${esc(sub)}</small></div>`).join("")}</div></section>`);
  if (r.answers.length) {
    const max = Math.max(250, ...r.answers.map(a => a.words));
    h.push(`<section class="rvCard"><h3>Answer map</h3><p class="rvSub">One bar per answer. Taller = more words. Tap a bar.</p><div class="rvMap"><div class="rvBand" style="bottom:${80 / max * 100}%;height:${100 / max * 100}%"></div>${r.answers.map((a, i) => `<button data-a="${i}" style="height:${Math.max(3, a.words / max * 100)}%;background:${FC[a.fit]}" aria-label="Answer ${a.n}, ${a.words} words"></button>`).join("")}</div><div class="rvNums">${r.answers.map(a => `<span>${a.n}</span>`).join("")}</div><div class="rvLeg"><span><i style="background:${FC.on}"></i>answered</span><span><i style="background:${FC.partly}"></i>partly</span><span><i style="background:${FC.off}"></i>drifted off</span><span><i style="background:#e3f1e6"></i>good length</span></div></section>`);
  }
  if (r.language.length) h.push(`<section class="rvCard"><h3>&#128172; Say it this way</h3>${r.language.map(l => `<div class="rvLang"><span class="said">${esc(l.said)}${l.times > 1 ? ` <small>(${l.times} times)</small>` : ""}</span><span class="arr">&#8594;</span><span class="better">${esc(l.better)}</span></div>`).join("")}</section>`);
  if (r.tips.length) h.push(`<section class="rvCard"><h3>&#128188; Workplace tips</h3><ul class="rvTips">${r.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul></section>`);
  h.push(`<p class="rvFoot">Practice guidance from an AI interviewer. It cannot hear your voice, pace or pauses. Mock code ${esc(r.code)}.</p>`);
  el.innerHTML = h.join("");
  el.querySelectorAll(".rvRow").forEach(b => b.onclick = () => { const k = b.dataset.k, a = r.scores[k]; pop(NAME[k], a.s + "/5", scol(a.s), [["WHY THIS SCORE", a.why], ["FROM YOUR ANSWER", a.q], ["WHAT A 5 SOUNDS LIKE", a.five, "five"]]); });
  el.querySelectorAll(".rvMap button").forEach(b => b.onclick = () => { const a = r.answers[b.dataset.a]; pop(`Answer ${a.n}${a.topic ? ": " + a.topic : ""}`, a.words + " words", FC[a.fit], [["HOW IT WENT", ({ on: "Answered the question.", partly: "Partly answered: the main point came late or was missing.", off: "Drifted away from the question." })[a.fit] + (a.words < 80 ? " Short: add an example or a result." : a.words > 180 ? " Long: start with your point, then one example." : " Good length.")], ["NOTE", a.note], ["CHECKS", [a.pf === 1 ? "point first \u2713" : a.pf === 0 ? "point came late" : "", a.num === 1 ? "has a number \u2713" : a.num === 0 ? "no number" : "", a.star ? "story parts: " + a.star.split("").join(" ") : ""].filter(Boolean).join(" \u00b7 ")], ["AIM FOR", "80 to 180 words (about 40 to 80 seconds): point first, one example with a number, then the result.", "five"]]); });
  requestAnimationFrame(() => setTimeout(() => {
    el.querySelectorAll(".rvTr i").forEach(i => i.style.width = i.dataset.w + "%");
    el.querySelectorAll(".rvRing .v").forEach(c => c.setAttribute("stroke-dasharray", c.dataset.d));
  }, 80));
}

/* ---------- PDF ---------- */
let FONTS = null, LOGO = null;
async function b64(url) {
  const buf = await (await fetch(url)).arrayBuffer(), u = new Uint8Array(buf); let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
async function assets() {
  if (!FONTS) { try { const [a, b, c] = await Promise.all(["Regular", "SemiBold", "Bold"].map(w => b64(`fonts/Inter-${w}.ttf`))); FONTS = { regular: a, semibold: b, bold: c }; } catch (e) { FONTS = null; } }
  if (!LOGO) { try { LOGO = "data:image/png;base64," + await b64("logo.png"); } catch (e) { LOGO = null; } }
}
/* st: {name, roll, sec}; ctx: {prev, prevTotal, history, kind} */
async function pdf(r, st, ctx) {
  await assets();
  ctx = ctx || {};
  return window.ILReport.build(r, st, { jsPDF: window.jspdf.jsPDF, fonts: FONTS, logo: LOGO, prev: ctx.prev, prevTotal: ctx.prevTotal, history: ctx.history, kind: ctx.kind });
}
function fileName(st) { return `${String(st.name || "Student").trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "")}_${String(st.roll || "").replace(/[^A-Za-z0-9]/g, "")}.pdf`; }

window.IL2 = { parse, extract, render, pdf, fileName, AREAS, KEYS, NAME, level };
})();
