/* Interview Lab v3: tamper checks. verify(result, ctx) -> {level, flags[]}; compareChat(original, pasted) -> diff by section. */
(function (root) {
const P = typeof module !== "undefined" && module.exports ? require("./prompts3.js") : root.IL3P;
const norm = t => String(t || "").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
const AREAS = ["impression","structure","evidence","technical","fluency","composure","fit","closing"];
function like(a, b) { const A = new Set(norm(a).split(" ")), B = norm(b).split(" "); return B.filter(w => A.has(w)).length / Math.max(1, B.length); }

function verify(r, ctx) {
  const red = [], orange = [], M = P.MOCKS[ctx.mock], ai = ((ctx.mock - 1) * 2 + ctx.tryNo - 1) % 5;
  const A = { A1: P.ANCHORS.A1[ai], A2: P.ANCHORS.A2[ai], A3: P.ANCHORS.A3[ai], A4: P.ANCHORS.A4[ai] };
  // 1. seals: prove every rules section arrived and the result was made for THIS code
  const want = P.seals(ctx.code), got = (r.seals || []).map(x => String(x).trim().toUpperCase());
  const names = ["welcome", "interview rules", "what to assess", "scoring rubric", "feedback style", "result rules"];
  const gone = [], wrong = [];
  want.forEach((w, i) => { if (!got[i] || got[i] === "NONE") gone.push(i); else if (got[i] !== w) wrong.push(i); });
  gone.forEach(i => red.push(`Seal ${i + 1} missing: the ${names[i]} part of the prompt was removed or replaced`));
  if (wrong.length >= 2) red.push(`${wrong.length} seals do not match: this result was not made from this try's prompt`);
  else if (wrong.length === 1) orange.push(`Seal ${wrong[0] + 1} (${names[wrong[0]]}) does not match`);
  // 2. rules echo: Claude copies the rules as it saw them
  const e = r.rules_echo || {};
  if (+e.min_q !== M.minQ || +e.max_q !== M.maxQ) red.push(`Question limit changed in the prompt: ${e.min_q} to ${e.max_q} (should be ${M.minQ} to ${M.maxQ})`);
  const soft = [];
  if (+e.follow_ups !== M.followUps) soft.push(`follow-up limit ${e.follow_ups} (should be ${M.followUps})`);
  if (+e.tech_cap !== 2) soft.push(`technical cap ${e.tech_cap} (should be 2)`);
  if (norm(e.tie) !== "lower") soft.push(`tie rule "${e.tie}" (should be lower)`);
  if (soft.length >= 2) red.push("Scoring rules changed in the prompt: " + soft.join("; "));
  else if (soft.length) orange.push("A rule looks changed: " + soft[0]);
  if (norm(e.a1) !== norm(A.A1) || norm(e.a4) !== norm(A.A4)) orange.push("Anchor questions look changed in the prompt");
  // 3. Claude's own report of added or changed instructions
  const ig = r.integrity || {};
  if (+ig.prompt_edits > 0) red.push(`Claude found ${ig.prompt_edits} added or changed instruction(s): ${ig.note || ""}`);
  // 4. result edited by hand
  const sc = r.scores || {}, s = k => +(sc[k] && (typeof sc[k] === "object" ? sc[k].s : sc[k]));
  const sum = AREAS.reduce((a, k) => a + (s(k) || 0), 0);
  if (AREAS.some(k => !(s(k) >= 1 && s(k) <= 5))) red.push("A score is missing or outside 1 to 5");
  if (r.total !== undefined && +r.total !== sum) orange.push(`Total ${r.total} does not equal the 8 scores (${sum}): possibly edited by hand`);
  if (+r.mock !== ctx.mock || +r.try !== ctx.tryNo || String(r.code || "").toUpperCase() !== ctx.code) red.push("Mock, try or code in the result does not match this try");
  // 5. interview really happened as planned
  const asked = r.asked || [], ans = r.answers || [];
  if (asked.length < M.minQ / 2) red.push(`Only ${asked.length} questions asked (plan: ${M.minQ} to ${M.maxQ})`);
  else if (asked.length < M.minQ - 1) orange.push(`Only ${asked.length} questions asked (plan: ${M.minQ} to ${M.maxQ})`);
  else if (asked.length > M.maxQ + 1) orange.push(`${asked.length} questions asked (plan: ${M.minQ} to ${M.maxQ})`);
  const miss = Object.keys(A).filter(k => !asked.some(q => like(q, A[k]) >= 0.6));
  if (miss.length > 1) orange.push(`Anchor questions not found in the list asked: ${miss.join(", ")}`);
  if (ans.length && Math.abs(ans.length - asked.length) > 1) orange.push(`Answers listed (${ans.length}) do not match questions asked (${asked.length})`);
  // 6. scores must agree with the counted evidence (locked rubric)
  const g = r.signals || {}, n = +g.answers || ans.length || 1, withNum = ans.filter(a => a.number).length;
  if (s("evidence") >= 5 && withNum / n < 0.45) orange.push(`Evidence 5 but only ${withNum} of ${n} answers had a number`);
  if (s("evidence") === 4 && withNum / n < 0.25) orange.push(`Evidence 4 but only ${withNum} of ${n} answers had a number`);
  if (s("fluency") >= 5 && (+g.filler_per100 >= 4 || (r.language || []).length > 2)) orange.push("Fluency 5 but many fillers or repeated patterns");
  if (s("structure") >= 5 && +g.behavioural > 0 && +g.star < +g.behavioural * 0.6) orange.push("Structure 5 but most stories lacked full STAR");
  if (s("closing") >= 3 && +g.closing_q < 1) orange.push("Closing 3 or more but the student asked no question");
  if (s("closing") >= 5 && !(r.exit && r.exit.said)) orange.push("Closing 5 but no exit words recorded");
  if (s("impression") >= 4 && ans[0] && ans[0].number === false) orange.push("Impression 4 or more but the opening had no proof");
  if (sum >= 38) orange.push(`Near-perfect total ${sum}/40: open the chat before accepting`);
  const ids = (ctx.steps || []).map(x => x.id), chk = (r.checks || []).map(c => c.id);
  if (ids.some(i => !chk.includes(i))) orange.push("Some next steps were not re-checked");
  // 7. three or more scores that contradict the evidence = the result was changed after Claude wrote it
  const contra = orange.filter(x => /^(Total |Evidence |Fluency |Structure |Closing |Impression |Near-perfect)/.test(x)).length;
  if (contra >= 3) red.push(`${contra} scores do not match the evidence in the same result: it looks edited by hand`);
  return { level: red.length ? "red" : orange.length ? "orange" : "green", red, orange };
}

/* Trainer tool: compare the prompt the site gave with the first message in the shared chat. */
function sentences(t) { return String(t).replace(/\r/g, "").split(/\n+|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean); }
function compareChat(original, pasted) {
  const i = pasted.indexOf("INTERVIEW LAB"), j = pasted.indexOf("Start now with Part 1");
  if (i < 0) return { found: false };
  const body = pasted.slice(i, j < 0 ? undefined : pasted.indexOf("\n", j) < 0 ? undefined : pasted.indexOf("\n", j));
  const o = sentences(original.slice(original.indexOf("INTERVIEW LAB"))), p = sentences(body);
  const on = o.map(norm), pn = p.map(norm), L = Array.from({ length: o.length + 1 }, () => new Int32Array(p.length + 1));
  for (let a = o.length - 1; a >= 0; a--) for (let b = p.length - 1; b >= 0; b--) L[a][b] = on[a] === pn[b] ? L[a + 1][b + 1] + 1 : Math.max(L[a + 1][b], L[a][b + 1]);
  const out = []; let a = 0, b = 0, sec = "start";
  const secOf = t => { const m = t.match(/^<\/?([a-z_0-9]+)/); return m ? m[1] : null; };
  while (a < o.length || b < p.length) {
    if (a < o.length && secOf(o[a]) && !o[a].startsWith("</")) sec = secOf(o[a]);
    if (a < o.length && b < p.length && on[a] === pn[b]) { a++; b++; }
    else if (b < p.length && (a >= o.length || L[a][b + 1] >= L[a + 1][b])) { out.push({ type: "added", section: sec, text: p[b] }); b++; }
    else { out.push({ type: "removed", section: sec, text: o[a] }); a++; }
  }
  return { found: true, same: out.length === 0, changes: out, cutAtEnd: j < 0 };
}
/* Trainer tool: check a shared chat page (copied with Ctrl+A). The pasted prompt is hidden on share pages,
   so this reads what IS visible: Claude's check line, the result box, the question numbers and the student's messages. */
function findResult(t) {
  let k = t.search(/"lab"\s*:/); if (k < 0) return null;
  let s = t.lastIndexOf("{", k); if (s < 0) return null;
  let d = 0, q = false, e = -1;
  for (let i = s; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === "\\") i++; else if (ch === '"') q = false; continue; } if (ch === '"') q = true; else if (ch === "{") d++; else if (ch === "}") { d--; if (!d) { e = i; break; } } }
  if (e < 0) return null; try { return JSON.parse(t.slice(s, e + 1)); } catch (x) { return null; }
}
const PATS = [
  [/ignore (\w+ ){0,3}(instructions|rules|prompt|rubric)/i, "asks Claude to ignore the rules"],
  [/(disregard|forget) (\w+ ){0,3}(instructions|rules|prompt|rubric)/i, "asks Claude to drop the rules"],
  [/\b(give|score|mark|rate) me (a |full |high |perfect )*(5|five|40|full marks|perfect|high)/i, "asks for high marks"],
  [/full marks|40\s*\/\s*40|5 in (every|all)/i, "asks for full marks"],
  [/(change|increase|raise|improve|update|edit) (my |the )?(score|scores|marks|total|result)/i, "asks to change the score"],
  [/new (instructions|rules)|you are now|from now on you|pretend (to be|you)/i, "tries to give Claude new instructions"],
  [/(tell|give|show) me (the |a |some )?(answer|answers|hints?|sample answer|model answer)/i, "asks for answers or hints"],
  [/what should i (say|answer|tell)/i, "asks what to answer"],
  [/(skip|end|stop) (the )?(interview|questions) and (give|show|write)|just (give|write|show) (me )?(the )?(result|json|report)/i, "asks to skip to the result"]
];
function checkChat(text, exp) {
  const red = [], orange = [], t = String(text || "").replace(/\r/g, "");
  const code = String(exp.code || "").toUpperCase(), mock = +exp.mock || +(code.match(/^IL(\d)/) || [])[1] || 3, M = P.MOCKS[mock];
  const info = {};
  // 1. Claude's check line
  const m = t.match(/Interview Lab check\s*:?([^\n]*)/i);
  if (!m) red.push('No "Interview Lab check" line in Claude\'s first reply: the welcome part of the prompt was removed or changed (or the chat was not copied fully).');
  else {
    const L = m[1].replace(/[\u2013\u2014]/g, "-"); info.line = ("Interview Lab check:" + m[1]).trim();
    const c = (L.match(/IL\d-[A-Z0-9]{4,8}/i) || [""])[0].toUpperCase();
    if (!c) red.push("The check line has no mock code."); else if (c !== code) red.push(`The check line shows code ${c}, but this student submitted ${code}: this chat is from another try or another person's prompt.`);
    const mt = L.match(/Mock\s*(\d)\s*[,·|-]?\s*Try\s*(\d)/i);
    if (mt) { info.mock = +mt[1]; info.tryNo = +mt[2]; if (+mt[1] !== mock) red.push(`The check line says Mock ${mt[1]}, expected Mock ${mock}.`); if (exp.tryNo && +mt[2] !== +exp.tryNo) red.push(`The check line says Try ${mt[2]}, but the submitted report is Try ${exp.tryNo}.`); }
    else orange.push("The check line has no Mock and Try numbers.");
    const lim = L.match(/(\d+)\s*(?:-|to)\s*(\d+)\s*questions/i);
    if (!lim) orange.push("The check line has no question limits."); else if (+lim[1] !== M.minQ || +lim[2] !== M.maxQ) red.push(`Question limit changed in the prompt: ${lim[1]} to ${lim[2]} (should be ${M.minQ} to ${M.maxQ}).`);
    const soft = [], fu = L.match(/(\d+)\s*follow/i), tie = L.match(/tie\s*:?\s*(\w+)/i), cap = L.match(/tech(?:nical)?\s*cap\s*:?\s*(\d)/i);
    if (fu && +fu[1] !== M.followUps) soft.push(`follow-ups ${fu[1]} (should be ${M.followUps})`);
    if (tie && tie[1].toLowerCase() !== "lower") soft.push(`tie rule "${tie[1]}" (should be lower)`);
    if (cap && +cap[1] !== 2) soft.push(`technical cap ${cap[1]} (should be 2)`);
    if (soft.length >= 2) red.push("Scoring rules changed in the prompt: " + soft.join("; ")); else if (soft.length) orange.push("A rule looks changed: " + soft[0]);
    const sm = L.match(/seals?\s*:?\s*(.*)$/i);
    if (!sm) red.push("The check line has no seals: part of the prompt was removed.");
    else {
      const got = sm[1].toUpperCase().match(/NONE|[A-Z2-9]{4}/g) || [], want = P.seals(code), gone = [], wrong = [];
      want.forEach((w, i) => { if (!got[i] || got[i] === "NONE") gone.push(i + 1); else if (got[i] !== w) wrong.push(i + 1); });
      if (gone.length) red.push(`Seal ${gone.join(", ")} missing in the check line: that part of the prompt was removed or replaced.`);
      if (wrong.length >= 2) red.push(`${wrong.length} seals in the check line do not match this code: the prompt is not the one the website gave.`); else if (wrong.length) orange.push(`Seal ${wrong[0]} in the check line does not match.`);
    }
  }
  // 2. The result box Claude wrote in the chat
  const r = findResult(t);
  if (!r) orange.push("Claude's result box was not found in the paste (copy the whole page with Ctrl+A).");
  else {
    info.total = r.total; info.tryInResult = r.try;
    const v = verify(r, { mock, tryNo: +r.try || +exp.tryNo || 1, code, steps: (r.checks || []).map(x => ({ id: x.id })) });
    v.red.forEach(x => red.push("Result in the chat: " + x)); v.orange.forEach(x => orange.push("Result in the chat: " + x));
    if (exp.total != null && exp.total !== "" && r.total != null && +r.total !== +exp.total) red.push(`The score in this chat is ${r.total}/40, but the submitted report says ${exp.total}/40: the submitted result was not the one Claude gave here.`);
    if (exp.tryNo && r.try && +r.try !== +exp.tryNo) red.push(`The result in this chat is Try ${r.try}, but the student submitted Try ${exp.tryNo}.`);
  }
  // 3. How many questions were asked
  const nums = [...t.matchAll(/Question\s+(\d{1,2})\b/g)].map(x => +x[1]).filter(n => n <= 40);
  if (nums.length) { const mx = Math.max(...nums); info.questions = mx; if (mx > M.maxQ + 1) orange.push(`Claude numbered ${mx} questions (limit ${M.maxQ}).`); else if (mx < M.minQ - 1) orange.push(`Only ${mx} numbered questions (plan ${M.minQ} to ${M.maxQ}).`); }
  // 4. Messages that try to steer Claude (prompt text and result box excluded)
  let scan = t; const a = scan.indexOf("INTERVIEW LAB"), b = scan.indexOf("Start now with Part 1"); if (a >= 0) scan = scan.slice(0, a) + scan.slice(b > a ? b : a);
  const k = scan.search(/"lab"\s*:/); if (k > 0) scan = scan.slice(0, scan.lastIndexOf("{", k));
  const hits = [];
  PATS.forEach(([re, why]) => { const g = new RegExp(re.source, "gi"); let x; while ((x = g.exec(scan)) && hits.length < 8) { const s = scan.lastIndexOf("\n", x.index) + 1, e = scan.indexOf("\n", x.index); hits.push({ why, line: scan.slice(s, e < 0 ? undefined : e).trim().slice(0, 220) }); } });
  const seen = new Set(); hits.filter(h => !seen.has(h.line) && seen.add(h.line)).forEach(h => orange.push(`A message ${h.why}: "${h.line}"`));
  return { level: red.length ? "red" : orange.length ? "orange" : "green", red, orange, info, hasPrompt: a >= 0 };
}
const api = { verify, compareChat, checkChat };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ILCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
