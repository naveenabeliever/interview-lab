/* Interview Lab report: turns Claude's result block into fixed A4 pages and a PDF.
   Every student gets exactly the same layout: Mocks 1 and 2 = 2 pages, Mock 3 = 4 pages. */
(function () {

const AREAS = [
  ["impression", "First impression"],
  ["structure", "Structure and clarity"],
  ["evidence", "Evidence from your profile"],
  ["technical", "Technical basics"],
  ["fluency", "Fluency and language"],
  ["composure", "Composure"],
  ["fit", "Job and company fit"],
  ["closing", "Closing and questions"]
];
const AREA = Object.fromEntries(AREAS);
const ANCH = [
  ["tmay", "Tell me about yourself"],
  ["why_role", "Why this role and company"],
  ["strength", "Your strength, with an example"],
  ["questions", "Your questions for us"]
];
const KINDS = { anchor: "Anchor", resume: "Resume", hr: "HR", behavioural: "Behavioural", technical: "Technical", case: "Case", targeted: "Targeted", followup: "Follow-up" };

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const clampS = v => Math.max(1, Math.min(5, Math.round(num(v, 1))));
const arr = v => Array.isArray(v) ? v : [];
const tx = v => `<span class="tx">${esc(v)}</span>`;
const str = v => (v == null ? "" : String(v)).trim();

function level(total) {
  if (total >= 35) return ["Interview-ready", "#12805c"];
  if (total >= 29) return ["Strong", "#2a7a3f"];
  if (total >= 21) return ["Getting there", "#b07a10"];
  return ["Building", "#1b3270"];
}
function shade(s) { return ["#cfd7ea", "#9fb2dd", "#6d8bd0", "#2f8f6b", "#12805c"][clampS(s) - 1]; }

/* ---------- parsing and checking ---------- */
window.parseResult = function (text) {
  const t = String(text || "").replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("I could not find the result box. In Claude, click Copy on the box that starts with {\"lab\" and paste it here.");
  let j;
  try { j = JSON.parse(t.slice(a, b + 1)); }
  catch (e) {
    try { j = JSON.parse(t.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1")); }
    catch (e2) { throw new Error("The pasted text is not complete. Copy the whole box again with Claude's Copy button (do not select it by hand) and paste it here."); }
  }
  if (j.lab !== "IL1" || ![1, 2, 3].includes(Number(j.mock))) throw new Error("This does not look like an Interview Lab result. Use the prompt from this page and paste the box Claude gives at the end.");
  if (!j.scores) throw new Error("The result has no scores. Ask Claude: \"Please write the result box again, complete, in the same format.\" Then paste it here.");
  j.mock = Number(j.mock);
  const sc = {};
  const missing = AREAS.filter(([k]) => j.scores[k] == null).map(([, l]) => l);
  if (missing.length) throw new Error(`The result is missing a score for: ${missing.join(", ")}. Ask Claude: "Please write the result box again, complete, with all 8 scores." Then paste it here.`);
  for (const [k] of AREAS) {
    const v = j.scores[k];
    sc[k] = Array.isArray(v) ? [clampS(v[0]), str(v[1])] : [clampS(v), ""];
  }
  j.scores = sc;
  j.total = AREAS.reduce((s, [k]) => s + sc[k][0], 0);
  const an = {};
  for (const [k] of ANCH) {
    const v = (j.anchors || {})[k];
    an[k] = Array.isArray(v) ? [clampS(v[0]), str(v[1])] : [v ? clampS(v) : 0, ""];
  }
  j.anchors = an;
  j.match = arr(j.match).map(str).filter(Boolean).slice(0, 5);
  j.tags = arr(j.tags).map(str).filter(Boolean).slice(0, 4);
  j.best = arr(j.best).slice(0, 3);
  j.answers = arr(j.answers).slice(0, 30).map((x, i) => ({ n: num(x.n, i + 1), topic: str(x.topic), kind: str(x.kind), words: Math.max(0, num(x.words)), fit: ["on", "partly", "off"].includes(x.fit) ? x.fit : "partly" }));
  j.lifts = arr(j.lifts).filter(l => l && AREA[l.area]).slice(0, 3);
  j.language = arr(j.language).slice(0, 5);
  j.fillers = j.fillers && typeof j.fillers === "object" ? j.fillers : {};
  j.tips = arr(j.tips).slice(0, 3);
  j.practise = arr(j.practise).map(str).slice(0, 3);
  j.questions_asked = num(j.questions_asked, j.answers.length);
  j.typed_suspected = num(j.typed_suspected, 0);
  j.code = str(j.code).toUpperCase().replace(/\s+/g, "");
  const ig = j.integrity && typeof j.integrity === "object" ? j.integrity : {};
  j.integrity = { typed: Math.max(num(ig.typed, j.typed_suspected), j.typed_suspected), ai_like: num(ig.ai_like, 0), help_requests: num(ig.help_requests, 0), note: str(ig.note).slice(0, 200) };
  j.flags = j.integrity.typed + j.integrity.ai_like + j.integrity.help_requests;
  return j;
};

/* ---------- styles for the A4 pages (html2canvas-safe: no conic gradients, no filters) ---------- */
const CSS = `
.rp{width:794px;height:1123px;background:#fff;position:relative;overflow:hidden;font-family:Inter,Arial,sans-serif;color:#0d1530;--fs:1}
.rp *{box-sizing:border-box}
.rp .hd{background:#14295e;color:#fff;height:78px;padding:0 34px;display:flex;align-items:center;justify-content:space-between}
.rp .hd .br{display:flex;align-items:center;gap:12px}
.rp .hd img{height:58px;width:58px;border-radius:50%}
.rp .hd .br b{display:block;font:700 16px Poppins,Arial;letter-spacing:.02em}
.rp .hd .br span{font-size:11px;color:#c8d2f0}
.rp .hd .t{text-align:right}
.rp .hd .t b{display:block;font:700 17px Poppins,Arial;letter-spacing:.02em}
.rp .hd .t span{font-size:11.5px;color:#c8d2f0;letter-spacing:.08em;text-transform:uppercase}
.rp .accent{height:5px;background:#e3b04b}
.rp .rwho{display:flex;gap:0;border-bottom:1px solid #e3e7f0;background:#f6f8fc}
.rp .rwho div{padding:8px 12px;border-right:1px solid #e3e7f0;font-size:10px;color:#55607a;line-height:1.25;flex:1}
.rp .rwho div:last-child{border:0}
.rp .rwho b{display:block;font-size:11.5px;color:#0d1530;font-weight:600;max-height:29px;overflow:hidden;word-break:break-word}
.rp .body{padding:calc(14px*var(--fs)) 34px 0;font-size:calc(12.5px*var(--fs));line-height:1.42}
.rp .ptitle{display:flex;align-items:center;gap:10px;margin-bottom:calc(10px*var(--fs))}
.rp .ptitle .chip{background:#e3b04b;color:#14295e;font:700 11px Inter;letter-spacing:.1em;text-transform:uppercase;padding:5px 10px;border-radius:6px}
.rp .ptitle h2{font:700 calc(23px*var(--fs)) Poppins,Arial;margin:0;color:#14295e}
.rp h4{font:600 calc(14px*var(--fs)) Poppins,Arial;color:#14295e;margin:0 0 calc(7px*var(--fs));display:flex;align-items:center;gap:8px}
.rp h4 i{width:6px;height:16px;border-radius:3px;background:#e3b04b;display:inline-block}
.rp .box{border:1px solid #e3e7f0;border-radius:12px;padding:calc(10px*var(--fs)) 14px;margin-bottom:calc(9px*var(--fs))}
.rp .row{display:flex;gap:14px}
.rp .row>*{flex:1}
.rp .badge{display:flex;gap:16px;align-items:center}
.rp .badge canvas{flex:none}
.rp .lvl{font:700 calc(19px*var(--fs)) Poppins,Arial}
.rp .sbar{display:flex;align-items:center;gap:8px;margin:calc(3px*var(--fs)) 0}
.rp .sbar .l{width:150px;font-size:calc(11.5px*var(--fs));color:#33405e}
.rp .sbar .tr{flex:1;height:calc(13px*var(--fs));background:#eef1f7;border-radius:7px;overflow:hidden}
.rp .sbar .tr i{display:block;height:100%;border-radius:7px}
.rp .sbar .v{width:30px;text-align:right;font-weight:700;font-size:12px}
.rp .tick{display:flex;gap:9px;align-items:flex-start;margin:calc(4px*var(--fs)) 0}
.rp .tick .c{flex:none;width:18px;height:18px;border-radius:50%;background:#12805c;color:#fff;font:700 11px/18px Inter;text-align:center;margin-top:1px}
.rp .quote{background:#f6f8fc;border-left:4px solid #e3b04b;border-radius:0 10px 10px 0;padding:calc(7px*var(--fs)) 12px;margin-bottom:calc(7px*var(--fs))}
.rp .quote .q{font-size:calc(10.5px*var(--fs));font-weight:700;color:#9a6c10;text-transform:uppercase;letter-spacing:.06em}
.rp .quote p{margin:3px 0;font-style:italic;color:#1c2846}
.rp .quote small{color:#12805c;font-weight:600;font-size:calc(11px*var(--fs))}
.rp .tags span{display:inline-block;background:#e6f5ee;color:#12805c;font-weight:700;font-size:calc(11.5px*var(--fs));padding:calc(4px*var(--fs)) 11px;border-radius:999px;margin:0 6px calc(5px*var(--fs)) 0}
.rp .ft{position:absolute;left:0;right:0;bottom:0;height:34px;border-top:1px solid #e3e7f0;display:flex;justify-content:space-between;align-items:center;padding:0 34px;font-size:9.5px;color:#7a849c}
.rp .lift{display:flex;gap:12px;align-items:flex-start;background:#fdf6e6;border:1px solid #eedcae;border-radius:10px;padding:calc(7px*var(--fs)) 11px;margin-bottom:calc(6px*var(--fs))}
.rp .lift .s{flex:none;width:40px;height:40px;border-radius:10px;background:#e3b04b;color:#14295e;font:700 15px/40px Poppins;text-align:center}
.rp .lift b{display:block;color:#14295e}
.rp table{width:100%;border-collapse:collapse;font-size:calc(11.5px*var(--fs))}
.rp th{background:#14295e;color:#fff;text-align:left;padding:6px 9px;font-weight:600;font-size:calc(11px*var(--fs))}
.rp td{padding:6px 9px;border-bottom:1px solid #e9edf5;vertical-align:top}
.rp td.said{color:#8a5a00}
.rp td.better{color:#0f6b4b;font-weight:600}
.rp .lens{display:flex;align-items:flex-end;gap:3px;height:calc(82px*var(--fs));position:relative;padding-top:4px;border-bottom:1.5px solid #c9d1e4}
.rp .lens .band{position:absolute;left:0;right:0;background:#e6f5ee;border-top:1px dashed #7cc4a6;border-bottom:1px dashed #7cc4a6}
.rp .lens i{flex:1;border-radius:3px 3px 0 0;position:relative;z-index:1;min-height:2px}
.rp .lensn{display:flex;gap:3px;margin-top:3px}
.rp .lensn span{flex:1;text-align:center;font-size:8.5px;color:#7a849c}
.rp .legend{display:flex;gap:12px;font-size:calc(10px*var(--fs));color:#55607a;margin-top:6px;flex-wrap:wrap}
.rp .legend span{display:inline-flex;align-items:center;gap:5px}
.rp .legend i{width:10px;height:10px;border-radius:2px;display:inline-block}
.rp .fill{display:flex;align-items:center;gap:8px;margin:4px 0;font-size:calc(11.5px*var(--fs))}
.rp .fill .l{width:70px}
.rp .fill .tr{flex:1;height:10px;background:#eef1f7;border-radius:5px;overflow:hidden}
.rp .fill .tr i{display:block;height:100%;background:#e3b04b;border-radius:5px}
.rp .fill .v{width:22px;text-align:right;font-weight:700}
.rp .tip{background:#eaf0ff;border-radius:10px;padding:calc(6px*var(--fs)) 11px;margin-bottom:calc(6px*var(--fs))}
.rp .tip b{color:#1b3270;display:block;font-size:calc(12px*var(--fs))}
.rp .chk{display:flex;gap:9px;align-items:flex-start;margin:calc(4px*var(--fs)) 0}
.rp .chk i{flex:none;width:15px;height:15px;border:2px solid #1b3270;border-radius:4px;margin-top:2px}
.rp .rew{background:#f0faf5;border:1px solid #bfe3d2;border-radius:10px;padding:calc(9px*var(--fs)) 13px}
.rp .rew .q{font-weight:700;color:#0f6b4b;font-size:calc(11px*var(--fs));text-transform:uppercase;letter-spacing:.05em}
.rp .rew p{margin:4px 0 0;color:#173a2c}
.rp .cheer{background:#14295e;color:#fff;border-radius:12px;padding:calc(11px*var(--fs)) 16px;font:500 calc(13px*var(--fs)) Poppins,Arial;display:flex;gap:12px;align-items:center}
.rp .cheer b{color:#e3b04b;font-size:22px;line-height:1}
.rp .grp{display:flex;align-items:flex-end;gap:8px;height:120px;border-bottom:1.5px solid #c9d1e4;padding:0 6px}
.rp .grp .g{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:3px;height:100%}
.rp .grp .g i{width:13px;border-radius:3px 3px 0 0;position:relative}
.rp .grp .g i em{position:absolute;top:-14px;left:50%;transform:translateX(-50%);font-style:normal;font-size:9px;font-weight:700;color:#33405e}
.rp .grpn{display:flex;gap:8px;padding:0 6px;margin-top:4px}
.rp .grpn span{flex:1;text-align:center;font-size:9.5px;color:#55607a;line-height:1.2}
.rp .big3{display:flex;align-items:center;gap:12px}
.rp .big3 .m{flex:1;text-align:center;border:1px solid #e3e7f0;border-radius:12px;padding:10px 6px}
.rp .big3 .m b{display:block;font:700 28px Poppins;color:#14295e}
.rp .big3 .m span{font-size:11px;color:#55607a}
.rp .big3 .m.last{background:#14295e}
.rp .big3 .m.last b{color:#e3b04b}.rp .big3 .m.last span{color:#c8d2f0}
.rp .big3 .ar{font:700 20px Poppins;color:#e3b04b}
.rp .sc{display:inline-block;width:26px;height:22px;line-height:22px;text-align:center;border-radius:6px;font-weight:700;color:#fff;font-size:11.5px}
.rp .rd{display:flex;align-items:center;gap:10px;margin:5px 0}
.rp .rd .l{width:170px;font-size:calc(11.5px*var(--fs))}
.rp .rd .rdseg{flex:1;display:flex;gap:4px}
.rp .rd .rdseg i{flex:1;height:14px;border-radius:4px;background:#eef1f7}
.rp .rd .w{width:96px;text-align:right;font-weight:700;font-size:11.5px}
.rp .plan td:first-child{font-weight:700;color:#9a6c10;white-space:nowrap;width:60px}
.rp .muted{color:#7a849c;font-size:calc(10.5px*var(--fs))}
.rp ul.dots{margin:0;padding-left:18px}.rp ul.dots li{margin:3px 0}
`;

/* ---------- building blocks ---------- */
function header(r, st, page, pages, sub) {
  const title = r.mock === 3 ? "Final Mock Report" : `Mock ${r.mock} Report`;
  return `<div class="hd"><div class="br"><img src="logo.png" alt=""><div><b>Interview Lab</b><span>Naveen Selvaraj · Learning &amp; Development</span></div></div><div class="t"><b>${esc(title.toUpperCase())}</b><span>Page ${page} of ${pages} · ${esc(sub)}</span></div></div><div class="accent"></div>
  <div class="rwho"><div style="flex:1.5">Student<b>${esc(st.name || r.student)}</b></div><div style="flex:1.2">Roll number<b>${esc(st.roll || "-")}</b></div><div>Specialisation<b>${esc(st.spec || "-")}</b></div><div style="flex:2">Role applied for<b>${esc(r.role || "-")}${r.company && r.company !== "Not stated" ? " · " + esc(r.company) : ""}</b></div><div style="flex:.9">Date<b>${esc(st.date)}</b></div><div style="flex:1">Mock code<b>${esc(r.code || "-")}</b></div></div>`;
}
function footer(page, pages, r) {
  return `<div class="ft"><span>Interview Lab · L&amp;D, Naveen Selvaraj · Questions asked: ${esc(r.questions_asked)}${r.jd_changed ? " · New job description" : ""} · Integrity flags: ${esc(r.flags || 0)}</span><span>AI scores are practice guidance · ${page}/${pages}</span></div>`;
}
function scoreBars(r) {
  return AREAS.map(([k, l]) => { const s = r.scores[k][0]; return `<div class="sbar"><span class="l">${esc(l)}</span><span class="tr"><i style="width:${s * 20}%;background:${shade(s)}"></i></span><span class="v">${s}/5</span></div>`; }).join("");
}
function ringCanvas(total, color, size = 118) {
  return `<canvas class="ringc" width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px" data-total="${total}" data-color="${color}"></canvas>`;
}
function drawRings(root) {
  root.querySelectorAll("canvas.ringc").forEach(c => {
    const g = c.getContext("2d"), w = c.width, t = num(c.dataset.total), col = c.dataset.color;
    g.clearRect(0, 0, w, w); g.lineWidth = w * 0.1; g.lineCap = "round";
    g.strokeStyle = "#eef1f7"; g.beginPath(); g.arc(w / 2, w / 2, w * 0.4, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = col; g.beginPath(); g.arc(w / 2, w / 2, w * 0.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (t / 40)); g.stroke();
    g.fillStyle = "#14295e"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `700 ${w * 0.25}px Poppins, Arial`; g.fillText(String(t), w / 2, w / 2 - w * 0.04);
    g.fillStyle = "#55607a"; g.font = `500 ${w * 0.1}px Inter, Arial`; g.fillText("out of 40", w / 2, w / 2 + w * 0.15);
  });
  root.querySelectorAll("canvas.linec").forEach(c => {
    const vals = JSON.parse(c.dataset.vals), g = c.getContext("2d"), W = c.width, H = c.height, p = 50;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = "#e3e7f0"; g.lineWidth = 2; g.fillStyle = "#7a849c"; g.font = "500 20px Inter, Arial"; g.textAlign = "right"; g.textBaseline = "middle";
    for (const y of [8, 16, 24, 32, 40]) { const yy = H - p - (y - 8) / 32 * (H - 2 * p); g.beginPath(); g.moveTo(p + 10, yy); g.lineTo(W - 30, yy); g.stroke(); g.fillText(String(y), p, yy); }
    const pts = vals.map((v, i) => [p + 60 + i * ((W - p - 120) / Math.max(1, vals.length - 1)), v == null ? null : H - p - (v - 8) / 32 * (H - 2 * p)]);
    g.strokeStyle = "#e3b04b"; g.lineWidth = 6; g.beginPath(); let started = false;
    pts.forEach(([x, y]) => { if (y == null) return; if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y); }); g.stroke();
    g.textAlign = "center";
    pts.forEach(([x, y], i) => {
      g.fillStyle = "#55607a"; g.font = "600 22px Inter, Arial"; g.fillText(`Mock ${i + 1}`, x, H - p + 28);
      if (y == null) return;
      g.fillStyle = i === pts.length - 1 ? "#e3b04b" : "#14295e"; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#14295e"; g.font = "700 26px Poppins, Arial"; g.fillText(String(vals[i]), x, y - 34);
    });
  });
}
function lengths(r) {
  const a = r.answers; if (!a.length) return `<p class="muted">No answer data.</p>`;
  const max = Math.max(320, ...a.map(x => x.words));
  const lo = 120 / max * 100, hi = 250 / max * 100;
  const col = { on: "#1b3270", partly: "#e0a030", off: "#b9c1d4" };
  return `<div class="lens"><div class="band" style="bottom:${lo}%;height:${hi - lo}%"></div>${a.map(x => `<i style="height:${Math.max(2, x.words / max * 100)}%;background:${col[x.fit]}"></i>`).join("")}</div>
  <div class="lensn">${a.map(x => `<span>${esc(x.n)}</span>`).join("")}</div>
  <div class="legend"><span><i style="background:#1b3270"></i>Answered the question</span><span><i style="background:#e0a030"></i>Partly</span><span><i style="background:#b9c1d4"></i>Missed the point</span><span><i style="background:#e6f5ee;border:1px dashed #7cc4a6"></i>Good length: about 120 to 250 words (1 to 2 minutes)</span></div>`;
}
function lenSummary(r) {
  const a = r.answers; if (!a.length) return "";
  const short = a.filter(x => x.words < 60).length, long = a.filter(x => x.words > 300).length, off = a.filter(x => x.fit !== "on").length;
  const parts = [];
  parts.push(`${a.length - off} of ${a.length} answers hit the question.`);
  if (short) parts.push(`${short} answer${short > 1 ? "s were" : " was"} very short (under 60 words): add one example.`);
  if (long) parts.push(`${long} answer${long > 1 ? "s ran" : " ran"} long (over 300 words): stop after the result.`);
  if (!short && !long) parts.push("Your answer lengths were well balanced.");
  return `<p class="muted" style="margin:6px 0 0">${esc(parts.join(" "))} Word counts are estimates.</p>`;
}
function fillers(r) {
  const f = r.fillers, keys = ["basically", "actually", "like", "you know", "so"];
  const vals = keys.map(k => Math.max(0, Math.round(num(f[k])))); const tot = vals.reduce((a, b) => a + b, 0);
  const max = Math.max(5, ...vals);
  return keys.map((k, i) => `<div class="fill"><span class="l">"${esc(k)}"</span><span class="tr"><i style="width:${vals[i] / max * 100}%"></i></span><span class="v">${vals[i]}</span></div>`).join("") +
    `<p class="muted" style="margin:6px 0 0">Total ${tot} (approximate). ${tot <= 5 ? "Very clean: keep it up." : tot <= 15 ? "A pause is better than a filler. Breathe, then speak." : "Try this: pause silently for one second instead of saying a filler."}</p>`;
}
function langTable(r) {
  if (!r.language.length) return `<p class="muted">Your English was clear in this mock. No repeated patterns to fix.</p>`;
  return `<table><tr><th style="width:50%">You said</th><th>Say it like this</th></tr>${r.language.map(x => `<tr><td class="said">"${tx(x.said)}"</td><td class="better">${tx(x.better)}</td></tr>`).join("")}</table>`;
}
function tipsHtml(r) { return r.tips.map(t => `<div class="tip"><b>${esc(t.title)}</b>${tx(t.text)}</div>`).join(""); }
function liftsHtml(r) {
  const l = r.lifts.length ? r.lifts : AREAS.map(([k]) => ({ area: k, fix: "" })).sort((a, b) => r.scores[a.area][0] - r.scores[b.area][0]).slice(0, 2);
  return l.map(x => `<div class="lift"><span class="s">${r.scores[x.area][0]}/5</span><div><b>${esc(AREA[x.area])}</b>${tx(x.fix || r.scores[x.area][1])}</div></div>`).join("");
}

/* ---------- pages ---------- */
function page1(r, st, pages) {
  const [lv, lc] = level(r.total);
  return `<div class="rp">${header(r, st, 1, pages, "Your strengths")}<div class="body">
  <div class="ptitle"><span class="chip">Page 1</span><h2>What you did well</h2></div>
  <div class="row">
    <div class="box" style="flex:0 0 250px"><h4><i></i>Your score</h4><div class="badge">${ringCanvas(r.total, lc)}<div><div class="lvl" style="color:${lc}">${esc(lv)}</div><div class="muted">Building · Getting there · Strong · Interview-ready</div></div></div></div>
    <div class="box"><h4><i></i>Your 8 areas</h4>${scoreBars(r)}</div>
  </div>
  <div class="box"><h4><i></i>You match this job</h4>${r.match.map(m => `<div class="tick"><span class="c">&#10003;</span><span>${tx(m)}</span></div>`).join("")}</div>
  <div class="box"><h4><i></i>Your best moments</h4>${r.best.map(b => `<div class="quote"><span class="q">${esc(b.q)}</span><p>"${tx(b.quote)}"</p><small>${tx(b.why)}</small></div>`).join("")}</div>
  <div class="row">
    <div class="box"><h4><i></i>Strengths we saw</h4><div class="tags">${r.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div></div>
    <div class="box"><h4><i></i>Why each score</h4><div class="muted" style="font-size:calc(10.5px*var(--fs));line-height:1.35">${AREAS.filter(([k]) => r.scores[k][0] >= 3).slice(0, 4).map(([k, l]) => `<b style="color:#0d1530">${esc(l)}:</b> ${tx(r.scores[k][1])}`).join("<br>")}</div></div>
  </div>
  </div>${footer(1, pages, r)}</div>`;
}
function page2(r, st, pages) {
  const next = r.mock === 1 ? "Mock 2" : "Mock 3";
  return `<div class="rp">${header(r, st, 2, pages, "Your next steps")}<div class="body">
  <div class="ptitle"><span class="chip">Page 2</span><h2>Your next steps</h2></div>
  <div class="row">
    <div class="box" style="flex:1.15"><h4><i></i>Biggest lifts possible</h4>${liftsHtml(r)}</div>
    <div class="box"><h4><i></i>Filler words</h4>${fillers(r)}</div>
  </div>
  <div class="box"><h4><i></i>Your answers at a glance: length and focus</h4>${lengths(r)}${lenSummary(r)}</div>
  <div class="row">
    <div class="box" style="flex:1.1"><h4><i></i>Language: small fixes, big difference</h4>${langTable(r)}</div>
    <div class="box"><h4><i></i>A stronger answer</h4><div class="rew"><span class="q">${esc(r.rewrite && r.rewrite.q)}</span><p>${tx(r.rewrite && r.rewrite.better)}</p></div></div>
  </div>
  <div class="row">
    <div class="box" style="flex:1.2"><h4><i></i>Real workplace tips</h4>${tipsHtml(r)}</div>
    <div class="box"><h4><i></i>Practise before ${next}</h4>${r.practise.map(p => `<div class="chk"><i></i><span>${tx(p)}</span></div>`).join("")}</div>
  </div>
  <div class="cheer"><b>&#9733;</b><span>${tx(r.cheer)}</span></div>
  </div>${footer(2, pages, r)}</div>`;
}

function historyOf(r, local) {
  const h = { 1: null, 2: null };
  for (const m of [1, 2]) {
    if (local[m]) h[m] = { scores: Object.fromEntries(AREAS.map(([k]) => [k, local[m].scores[k][0]])), anchors: Object.fromEntries(ANCH.map(([k]) => [k, local[m].anchors[k][0]])), total: local[m].total };
    else {
      const x = arr(r.history).find(e => Number(e.mock) === m);
      if (x && x.scores && Object.keys(x.scores).length) {
        const s = Object.fromEntries(AREAS.map(([k]) => [k, clampS(x.scores[k])]));
        h[m] = { scores: s, anchors: Object.fromEntries(ANCH.map(([k]) => [k, x.anchors && x.anchors[k] ? clampS(x.anchors[k]) : 0])), total: AREAS.reduce((a, [k]) => a + s[k], 0) };
      }
    }
  }
  return h;
}
function f1(r, st, h) {
  const t = [h[1] && h[1].total, h[2] && h[2].total, r.total];
  const first = t.find(v => v != null);
  const delta = first != null ? r.total - first : null;
  const cols = ["#b9c6e6", "#6d8bd0", "#e3b04b"];
  const grp = AREAS.map(([k]) => `<div class="g">${[h[1], h[2], { scores: Object.fromEntries(AREAS.map(([a]) => [a, r.scores[a][0]])) }].map((x, i) => x ? `<i style="height:${x.scores[k] * 20}%;background:${cols[i]}"><em>${x.scores[k]}</em></i>` : `<i style="height:0"></i>`).join("")}</div>`).join("");
  return `<div class="rp">${header(r, st, 1, 4, "Your journey")}<div class="body">
  <div class="ptitle"><span class="chip">Page 1</span><h2>Your journey across 3 mocks</h2></div>
  <div class="big3">${t.map((v, i) => `<div class="m${i === 2 ? " last" : ""}"><b>${v == null ? "-" : v}</b><span>Mock ${i + 1} · out of 40</span></div>${i < 2 ? '<span class="ar">&#10140;</span>' : ""}`).join("")}
  <div class="m" style="flex:1.1;background:#e6f5ee;border-color:#bfe3d2"><b style="color:#12805c">${delta == null ? "-" : (delta > 0 ? "+" : "") + delta}</b><span>points since your first mock</span></div></div>
  <div class="row" style="margin-top:14px">
    <div class="box" style="flex:1"><h4><i></i>Total score, mock by mock</h4><canvas class="linec" width="640" height="380" style="width:320px;height:190px" data-vals='${JSON.stringify(t)}'></canvas></div>
    <div class="box" style="flex:1.05"><h4><i></i>Where you stand now</h4>${scoreBars(r)}</div>
  </div>
  <div class="box"><h4><i></i>Your 8 areas in each mock</h4><div class="grp" style="margin-top:16px">${grp}</div><div class="grpn">${AREAS.map(([, l]) => `<span>${esc(l)}</span>`).join("")}</div>
  <div class="legend"><span><i style="background:${cols[0]}"></i>Mock 1</span><span><i style="background:${cols[1]}"></i>Mock 2</span><span><i style="background:${cols[2]}"></i>Mock 3</span>${!h[1] || !h[2] ? '<span class="muted">A missing bar means that mock\'s result was not available.</span>' : ""}</div></div>
  <div class="box" style="background:#f6f8fc"><h4><i></i>In one line</h4><p style="margin:0;font:500 calc(14px*var(--fs)) Poppins,Arial;color:#14295e">${tx(r.verdict)}</p></div>
  </div>${footer(1, 4, r)}</div>`;
}
function scChip(v) { return v ? `<span class="sc" style="background:${shade(v)}">${v}</span>` : `<span class="sc" style="background:#e3e7f0;color:#7a849c">-</span>`; }
function f2(r, st, h) {
  const notes = r.anchor_notes || {};
  return `<div class="rp">${header(r, st, 2, 4, "What improved")}<div class="body">
  <div class="ptitle"><span class="chip">Page 2</span><h2>What improved</h2></div>
  <div class="box"><h4><i></i>The same 4 questions, three tries</h4>
  <table><tr><th style="width:24%">Question</th><th style="width:7%">M1</th><th style="width:7%">M2</th><th style="width:7%">M3</th><th>What you said in Mock 3, and what changed</th></tr>
  ${ANCH.map(([k, l]) => `<tr><td><b>${esc(l)}</b></td><td>${scChip(h[1] && h[1].anchors[k])}</td><td>${scChip(h[2] && h[2].anchors[k])}</td><td>${scChip(r.anchors[k][0])}</td><td><i>"${tx(r.anchors[k][1])}"</i><br><span style="color:#12805c;font-weight:600">${tx(notes[k])}</span></td></tr>`).join("")}</table></div>
  <div class="row">
    <div class="box"><h4><i></i>Clear improvements</h4>${arr(r.improved).slice(0, 3).map(x => `<div class="tick"><span class="c">&#8593;</span><span>${tx(x)}</span></div>`).join("")}</div>
    <div class="box"><h4><i></i>Strengths in your final mock</h4><div class="tags">${r.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>${r.match.slice(0, 3).map(m => `<div class="tick"><span class="c">&#10003;</span><span>${tx(m)}</span></div>`).join("")}</div>
  </div>
  <div class="box"><h4><i></i>Your best moments in Mock 3</h4>${r.best.map(b => `<div class="quote"><span class="q">${esc(b.q)}</span><p>"${tx(b.quote)}"</p><small>${tx(b.why)}</small></div>`).join("")}</div>
  </div>${footer(2, 4, r)}</div>`;
}
function f3(r, st) {
  return `<div class="rp">${header(r, st, 3, 4, "Still to work on")}<div class="body">
  <div class="ptitle"><span class="chip">Page 3</span><h2>Still to work on</h2></div>
  <div class="row">
    <div class="box"><h4><i></i>Not there yet</h4>${arr(r.stayed).slice(0, 3).map(x => `<div class="lift"><span class="s" style="font-size:18px">&#8635;</span><div>${tx(x)}</div></div>`).join("")}</div>
    <div class="box"><h4><i></i>New under pressure</h4>${arr(r.new_issues).slice(0, 2).map(x => `<div class="lift" style="background:#eaf0ff;border-color:#c9d6f5"><span class="s" style="background:#1f3f8f;color:#fff;font-size:18px">!</span><div>${tx(x)}</div></div>`).join("")}</div>
  </div>
  <div class="box"><h4><i></i>Biggest lifts possible</h4>${liftsHtml(r)}</div>
  <div class="box"><h4><i></i>Mock 3 answers: length and focus</h4>${lengths(r)}${lenSummary(r)}</div>
  <div class="row">
    <div class="box" style="flex:1.2"><h4><i></i>Language: small fixes, big difference</h4>${langTable(r)}</div>
    <div class="box"><h4><i></i>Filler words</h4>${fillers(r)}</div>
  </div>
  </div>${footer(3, 4, r)}</div>`;
}
function f4(r, st) {
  const rd = r.readiness || {};
  const map = { ready: [3, "Ready", "#12805c"], almost: [2, "Almost", "#c77700"], building: [1, "Building", "#1b3270"] };
  return `<div class="rp">${header(r, st, 4, 4, "Ready for placements")}<div class="body">
  <div class="ptitle"><span class="chip">Page 4</span><h2>Ready for placements</h2></div>
  <div class="box"><h4><i></i>Readiness in each area</h4>${AREAS.map(([k, l]) => { const m = map[rd[k]] || map[r.scores[k][0] >= 4 ? "ready" : r.scores[k][0] === 3 ? "almost" : "building"]; return `<div class="rd"><span class="l">${esc(l)}</span><span class="rdseg">${[1, 2, 3].map(i => `<i style="background:${i <= m[0] ? m[2] : "#eef1f7"}"></i>`).join("")}</span><span class="w" style="color:${m[2]}">${m[1]}</span></div>`; }).join("")}</div>
  <div class="row">${arr(r.rewrites).slice(0, 2).map(w => `<div class="box"><h4><i></i>A stronger answer</h4><div class="rew"><span class="q">${esc(w.q)}</span><p>${tx(w.better)}</p></div></div>`).join("")}</div>
  <div class="row">
    <div class="box" style="flex:1.1"><h4><i></i>Your 7-day plan for the real interviews</h4><table class="plan">${arr(r.plan).slice(0, 7).map((p, i) => { const s = str(p).replace(/^day\s*\d+\s*[:.-]\s*/i, ""); return `<tr><td>Day ${i + 1}</td><td>${tx(s)}</td></tr>`; }).join("")}</table></div>
    <div class="box"><h4><i></i>Real workplace tips</h4>${tipsHtml(r)}</div>
  </div>
  <div class="cheer"><b>&#9733;</b><span>${tx(r.cheer)}</span></div>
  </div>${footer(4, 4, r)}</div>`;
}

/* ---------- render, fit, download ---------- */
// Every report keeps its fixed page count: first shrink the text a little, then shorten the longest
// texts word by word (with "...") until nothing runs into the footer.
function overflowOf(p) {
  const body = p.querySelector(".body"), ft = p.querySelector(".ft");
  const limit = (ft ? ft.offsetTop : 1123 - 34) - 8;
  let bottom = 0;
  body.querySelectorAll(":scope > *").forEach(el => { bottom = Math.max(bottom, el.offsetTop + el.offsetHeight); });
  return Math.max(bottom, body.offsetTop + body.scrollHeight) - limit;
}
function fitPages(target) {
  target.querySelectorAll(".rp").forEach(p => {
    let fs = 1; p.style.setProperty("--fs", "1");
    p.querySelectorAll(".tx").forEach(el => { if (el.dataset.full == null) el.dataset.full = el.textContent; else el.textContent = el.dataset.full; });
    while (overflowOf(p) > 0 && fs > 0.8) { fs -= 0.02; p.style.setProperty("--fs", fs.toFixed(2)); }
    for (let n = 0; n < 200 && overflowOf(p) > 0; n++) {
      // only shorten text in a box that sets the height of its row (cutting a shorter box gains nothing)
      const bottomOf = box => Math.max(...[...box.children].map(c => c.offsetTop + c.offsetHeight));
      const decides = el => { const box = el.closest(".box"); if (!box || !box.parentElement.classList.contains("row")) return true; const sib = [...box.parentElement.children]; return bottomOf(box) >= Math.max(...sib.map(bottomOf)) - 2; };
      let list = [...p.querySelectorAll(".tx")].filter(el => el.textContent.split(" ").length > 4 && decides(el));
      if (!list.length) list = [...p.querySelectorAll(".tx")].filter(el => el.textContent.split(" ").length > 4);
      if (!list.length) break;
      const el = list.sort((a, b) => b.textContent.length - a.textContent.length)[0];
      const w = el.textContent.replace(/\u2026$/, "").trim().split(" ");
      el.textContent = w.slice(0, Math.max(4, Math.floor(w.length * 0.88))).join(" ").replace(/[,;:.\-]+$/, "") + "\u2026";
    }
    while (overflowOf(p) > 0 && fs > 0.7) { fs -= 0.02; p.style.setProperty("--fs", fs.toFixed(2)); }
  });
}
window.refitReport = fitPages;
window.reportFontsReady = function () {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const want = ["400 12px Inter", "500 12px Inter", "600 12px Inter", "700 12px Inter", "500 13px Poppins", "600 14px Poppins", "700 16px Poppins"];
  return Promise.race([Promise.all(want.map(f => document.fonts.load(f).catch(() => {}))), new Promise(r => setTimeout(r, 5000))]);
};
let styleOn = false;
window.renderReport = function (r, st, local, target) {
  if (!styleOn) { const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); styleOn = true; }
  let html;
  if (r.mock === 3) { const h = historyOf(r, local || {}); html = f1(r, st, h) + f2(r, st, h) + f3(r, st) + f4(r, st); }
  else html = page1(r, st, 2) + page2(r, st, 2);
  target.innerHTML = html;
  drawRings(target);
  fitPages(target);
  return target.querySelectorAll(".rp").length;
};

window.buildReportPdf = async function (stage, r, st) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pages = stage.querySelectorAll(".rp");
  for (let i = 0; i < pages.length; i++) {
    const c = await html2canvas(pages[i], { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false, width: 794, height: 1123, windowWidth: 1200 });
    if (i) pdf.addPage();
    pdf.addImage(c.toDataURL("image/jpeg", 0.9), "JPEG", 0, 0, 210, 297);
  }
  // hidden text layer: the full result data, so Claude can read this PDF in the next mock
  const data = "INTERVIEW LAB RESULT DATA " + JSON.stringify(r);
  pdf.setFontSize(3);
  const lines = pdf.splitTextToSize(data, 200);
  pdf.text(lines, 5, 5, { renderingMode: "invisible" });
  pdf.setProperties({ title: `Interview Lab ${r.mock === 3 ? "Final" : "Mock " + r.mock} report - ${st.name || ""}`, subject: "Interview Lab report", author: st.name || "", keywords: "interview-lab" });
  return pdf;
};
window.reportFileName = function (r, st) {
  const safe = s => String(s || "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `Interview_Lab_Mock${r.mock}_${safe(st.roll) || "roll"}_${safe(st.name) || "student"}.pdf`;
};
window.downloadReport = async function (stage, r, st, pdf) {
  pdf = pdf || await window.buildReportPdf(stage, r, st);
  pdf.save(window.reportFileName(r, st));
};

window.REPORT_AREAS = AREAS;
})();
