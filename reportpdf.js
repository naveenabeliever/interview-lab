/* Interview Lab report v2: draws the report straight into a PDF as real text and shapes (no screenshots).
   Text is never cut: when a section does not fit, it moves to the next page.
   Works in the browser (window.ILReport) and in Node (module.exports) for tests. */
(function (root) {
const NAVY = "#14295e", GOLD = "#e3b04b", INK = "#0d1530", SOFT = "#55607a", LINE = "#dfe4ee", BG = "#f4f6fb";
const GREEN = "#12805c", AMBER = "#c47f12", BLUE = "#3b6fd8", ORANGE = "#d9822b", FAINT = "#9aa3b8";
const AREAS = [
  ["impression", "First impression"], ["structure", "Structure and clarity"], ["evidence", "Evidence from your profile"],
  ["technical", "Technical basics"], ["fluency", "Fluency and language"], ["composure", "Composure"],
  ["fit", "Job and company fit"], ["closing", "Closing and questions"]];
const SHORT = { impression: "Impression", structure: "Structure", evidence: "Evidence", technical: "Technical", fluency: "Fluency", composure: "Composure", fit: "Job fit", closing: "Closing" };
const W = 210, H = 297, M = 14, CW = W - 2 * M, TOP = 30, BOTTOM = H - 16;

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function level(t) { return t >= 35 ? ["Interview-ready", GREEN] : t >= 29 ? ["Strong", "#2a7a3f"] : t >= 21 ? ["Getting there", AMBER] : ["Building", BLUE]; }
const scoreCol = s => [FAINT, "#7f97d6", BLUE, "#2f8f6b", GREEN][Math.max(1, Math.min(5, s)) - 1];
const STATUS = { fixed: ["Fixed", GREEN], better: ["Better", BLUE], notyet: ["Not yet", ORANGE] };

function make(jsPDF, fonts, logo) {
  const d = new jsPDF({ unit: "mm", format: "a4", compress: true });
  let fontOK = false;
  if (fonts) { try { for (const w of ["regular", "semibold", "bold"]) { d.addFileToVFS(`Inter-${w}.ttf`, fonts[w]); d.addFont(`Inter-${w}.ttf`, "Inter", w); } fontOK = true; } catch (e) { fontOK = false; } }
  const P = {
    d, y: TOP, logo,
    font(w, size, col) { d.setFont(fontOK ? "Inter" : "helvetica", fontOK ? w : (w === "regular" ? "normal" : "bold")); d.setFontSize(size); d.setTextColor(...hex(col || INK)); },
    fill(c) { d.setFillColor(...hex(c)); }, stroke(c, w) { d.setDrawColor(...hex(c)); d.setLineWidth(w || 0.3); },
    clean(t) { t = String(t == null ? "" : t); return fontOK ? t : t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...").replace(/\u20b9/g, "Rs "); },
    lines(t, w, size, wt) { this.font(wt || "regular", size); return d.splitTextToSize(this.clean(t), w); },
    // height in mm of a wrapped text block
    th(t, w, size, wt, lh) { return this.lines(t, w, size, wt).length * size * 0.3528 * (lh || 1.35); },
    text(t, x, y, w, size, wt, col, lh, align) {
      const ls = this.lines(t, w, size, wt); this.font(wt || "regular", size, col);
      const step = size * 0.3528 * (lh || 1.35);
      ls.forEach((l, i) => d.text(l, align === "center" ? x + w / 2 : align === "right" ? x + w : x, y + size * 0.3528 * 0.8 + i * step, { align: align || "left" }));
      return ls.length * step;
    },
    rect(x, y, w, h, fill, r, strokeC) { if (fill) this.fill(fill); if (strokeC) this.stroke(strokeC, 0.3); d.roundedRect(x, y, w, h, r || 2, r || 2, fill && strokeC ? "FD" : fill ? "F" : "S"); },
    newPage() { d.addPage(); this.y = TOP; },
    need(h) { if (this.y + h > BOTTOM) { this.newPage(); return true; } return false; },
    title(t, sub) {
      this.need(28);
      this.fill(GOLD); d.rect(M, this.y + 0.8, 1.6, 6, "F");
      this.text(t, M + 4, this.y, CW, 12.5, "bold", NAVY);
      if (sub) this.text(sub, M + 4, this.y + 6.2, CW - 4, 8.5, "regular", SOFT);
      this.y += sub ? 12.5 : 9;
    },
    arc(cx, cy, r, from, to, col, w) { // degrees, 0 = top, clockwise
      this.stroke(col, w); d.setLineCap("round");
      const n = Math.max(2, Math.ceil(Math.abs(to - from) / 4)); let px, py;
      for (let i = 0; i <= n; i++) {
        const a = (from + (to - from) * i / n - 90) * Math.PI / 180, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
        if (i) d.line(px, py, x, y); px = x; py = y;
      }
      d.setLineCap("butt");
    },
    ring(cx, cy, r, total, max, col) {
      this.arc(cx, cy, r, 0, 360, "#e7ebf3", 3.2);
      if (total > 0) this.arc(cx, cy, r, 0, 360 * total / max, col, 3.2);
      this.text(String(total), cx - r, cy - 5.2, 2 * r, 20, "bold", INK, 1, "center");
      this.text(`out of ${max}`, cx - r, cy + 2.6, 2 * r, 7.5, "regular", SOFT, 1, "center");
    },
    chip(x, y, label, col, size) {
      size = size || 7.5; this.font("semibold", size); const w = d.getTextWidth(this.clean(label)) + 4;
      const [r, g, b] = hex(col); d.setFillColor(Math.round(r + (255 - r) * 0.86), Math.round(g + (255 - g) * 0.86), Math.round(b + (255 - b) * 0.86));
      d.roundedRect(x, y, w, size * 0.3528 + 2.4, 1.6, 1.6, "F"); this.text(label, x + 2, y + 1.15, w, size, "semibold", col, 1);
      return w;
    }
  };
  return P;
}

function header(P, r, st, kind) {
  const d = P.d, n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    P.fill(NAVY); d.rect(0, 0, W, 20, "F"); P.fill(GOLD); d.rect(0, 20, W, 1.2, "F");
    if (P.logo) { try { d.addImage(P.logo, "PNG", M, 3, 14, 14); } catch (e) {} }
    P.text("Interview Lab", M + 17, 5.2, 80, 11, "bold", "#ffffff", 1);
    P.text("Naveen Selvaraj \u00b7 Learning & Development", M + 17, 11, 90, 7.5, "regular", "#c8d2f0", 1);
    P.text(kind, W - M - 90, 5.2, 90, 11, "bold", "#ffffff", 1, "right");
    P.text(`${st.name} \u00b7 ${st.roll}${st.sec ? " \u00b7 " + st.sec : ""}`, W - M - 100, 11, 100, 7.5, "regular", "#c8d2f0", 1, "right");
    P.stroke(LINE, 0.3); d.line(M, H - 11, W - M, H - 11);
    P.text(`Practice guidance from an AI interviewer. It cannot hear voice, pace or pauses, or see body language.  \u00b7  Mock code ${r.code || "-"}`, M, H - 9, CW - 20, 6.5, "regular", FAINT, 1);
    P.text(`${i} / ${n}`, W - M - 20, H - 9, 20, 6.5, "semibold", SOFT, 1, "right");
  }
}

/* ---------- blocks ---------- */
function headline(P, r, prev) {
  const d = P.d, y = P.y, x = M + 42, w = CW - 46;
  const body = 12 + P.th(r.headline, w, 11, "bold", 1.25) + 1.5 + P.th(r.summary, w, 8.5, "regular", 1.35) + (prev != null ? 9 : 2);
  const h = Math.max(40, body);
  P.need(h + 6);
  const y0 = P.y;
  P.rect(M, y0, CW, h, BG, 3);
  const [lv, col] = level(r.total);
  P.ring(M + 21, y0 + 20, 13, r.total, 40, col);
  let yy = y0 + 5;
  P.chip(x, yy, lv, col, 8); yy += 7;
  yy += P.text(r.headline, x, yy, w, 11, "bold", INK, 1.25) + 1.5;
  yy += P.text(r.summary, x, yy, w, 8.5, "regular", SOFT, 1.35);
  if (prev != null) {
    const diff = r.total - prev, t = diff > 0 ? `Up ${diff} from your last try (${prev})` : diff < 0 ? `Down ${-diff} from your last try (${prev})` : `Same as your last try (${prev})`;
    P.chip(x, y0 + h - 7.5, t, diff >= 0 ? GREEN : ORANGE, 7.5);
  }
  P.y = y0 + h + 6;
}

function areaBars(P, r, prev) {
  P.title("Your 8 areas", "Each score comes from your own answers. The line under each bar says why.");
  const labW = 38, barX = M + labW, barW = 38, whyX = barX + barW + 13, whyW = M + CW - whyX;
  for (const [k, label] of AREAS) {
    const a = r.scores[k], whyH = Math.max(P.th(a.why, whyW, 7.6, "regular", 1.3) + P.th(a.q, whyW, 7, "regular", 1.3) + 1, 9);
    P.need(whyH + 2);
    const y = P.y;
    P.text(label, M, y + 0.4, labW - 2, 8.2, "semibold", INK, 1.2);
    P.fill("#e9edf5"); P.d.roundedRect(barX, y + 1, barW, 4, 2, 2, "F");
    P.fill(scoreCol(a.s)); P.d.roundedRect(barX, y + 1, barW * a.s / 5, 4, 2, 2, "F");
    if (prev && prev[k] != null && prev[k] !== a.s) { const px = barX + barW * prev[k] / 5; P.stroke(INK, 0.5); P.d.line(px, y + 0.2, px, y + 5.8); }
    P.text(`${a.s}/5`, barX + barW + 2, y + 0.4, 12, 8.6, "bold", scoreCol(a.s), 1.2);
    let yy = y;
    yy += P.text(a.why, whyX, yy, whyW, 7.6, "regular", INK, 1.3);
    if (a.q) P.text(a.q, whyX, yy + 0.3, whyW, 7, "regular", SOFT, 1.3);
    P.y = y + whyH + 2;
    P.stroke(LINE, 0.2); P.d.line(M, P.y - 1, M + CW, P.y - 1);
  }
  if (prev) P.text("Thin dark line = your score in the last try.", M, P.y, CW, 6.8, "regular", FAINT);
  P.y += 6;
}

function strengths(P, r) {
  if (!r.strengths || !r.strengths.length) return;
  const gap = 5, w = (CW - gap) / 2;
  const hs = r.strengths.map(s => 12 + P.th(s.q, w - 8, 7.8, "regular", 1.35) + P.th(s.why, w - 8, 7.8, "regular", 1.35));
  const h = Math.max(...hs, 20); P.need(h + 14);
  P.title("What is already working");
  r.strengths.slice(0, 2).forEach((s, i) => {
    const x = M + i * (w + gap), y = P.y;
    P.rect(x, y, w, h, "#eef8f3", 2.5);
    P.text("\u2713  " + (SHORT[s.area] || s.area), x + 4, y + 3.5, w - 8, 9, "bold", GREEN, 1.2);
    let yy = y + 9.5;
    yy += P.text(s.q, x + 4, yy, w - 8, 7.8, "regular", SOFT, 1.35) + 1;
    P.text(s.why, x + 4, yy, w - 8, 7.8, "regular", INK, 1.35);
  });
  P.y += h + 6;
}

function impressions(P, r) {
  const g = [["Walking in", r.greeting], ["Leaving", r.exit]].filter(z => z[1]);
  if (!g.length) return;
  const gap = 5, w = (CW - gap) / 2;
  const said = x => x.said ? "\u201c" + x.said + "\u201d" : "(nothing said)";
  const h = Math.max(...g.map(([, x]) => 12 + P.th(said(x), w - 8, 7.8, "regular", 1.35) + P.th(x.note, w - 8, 7.8, "regular", 1.35)), 20);
  P.need(h + 26);
  P.title("Your first and last impression", "How you walked in and how you left.");
  g.forEach(([t, x], i) => {
    const xx = M + i * (w + gap), y = P.y;
    P.rect(xx, y, w, h, "#eef2fb", 2.5);
    P.text(t, xx + 4, y + 3.5, w - 8, 9, "bold", NAVY, 1.2);
    let yy = y + 9.5;
    yy += P.text(said(x), xx + 4, yy, w - 8, 7.8, "regular", SOFT, 1.35) + 1;
    P.text(x.note, xx + 4, yy, w - 8, 7.8, "regular", INK, 1.35);
  });
  P.y += h + 6;
}

function answerNotes(P, r) {
  const a = (r.answers || []).filter(x => x.note);
  if (!a.length) return;
  P.title("Answer by answer", "One line on each answer, in order.");
  a.forEach(x => {
    const tags = [x.pf === 1 ? "point first" : "", x.num === 1 ? "number" : "", x.star ? x.star.split("").join("") : ""].filter(Boolean).join(" \u00b7 ");
    const left = `Q${x.n}  ${x.topic || ""}`, lw = 46;
    const h = Math.max(P.th(left, lw, 7.6, "semibold", 1.3), P.th(x.note + (tags ? "  (" + tags + ")" : ""), CW - lw - 3, 7.6, "regular", 1.3)) + 2;
    P.need(h + 1); const y = P.y;
    P.text(left, M, y, lw, 7.6, "semibold", NAVY, 1.3);
    P.text(x.note + (tags ? "  (" + tags + ")" : ""), M + lw + 3, y, CW - lw - 3, 7.6, "regular", INK, 1.3);
    P.y += h + 1;
  });
  P.y += 4;
}

function nextSteps(P, r) {
  if (!r.lifts || !r.lifts.length) return;
  P.title(r.lifts.length === 1 ? "Your next step" : `Your ${r.lifts.length} next steps`, "Fix these before your next try. Your next interview will check each one.");
  r.lifts.forEach((l, i) => {
    const w = CW - 14;
    const h = 9 + P.th(l.q, w, 7.8, "regular", 1.35) + 0.6 + P.th(l.fix, w, 8.2, "semibold", 1.35) + 1.5 + P.th(l.rewrite, w - 6, 7.8, "regular", 1.4) + 4.5 + 1.8 + P.th("10-minute drill: " + l.drill, w, 7.8, "regular", 1.35) + 2.5;
    P.need(h + 3);
    const y = P.y;
    P.rect(M, y, CW, h, "#ffffff", 2.5, LINE);
    P.fill(NAVY); P.d.circle(M + 6, y + 6, 3.4, "F"); P.text(String(i + 1), M + 2.6, y + 4.2, 6.8, 9, "bold", "#ffffff", 1, "center");
    const x = M + 12;
    P.text(SHORT[l.area] || l.area, x, y + 3.2, w, 9.5, "bold", NAVY, 1.2);
    let yy = y + 9;
    yy += P.text(l.q, x, yy, w, 7.8, "regular", SOFT, 1.35) + 0.6;
    yy += P.text(l.fix, x, yy, w, 8.2, "semibold", INK, 1.35) + 1.5;
    const rh = P.th(l.rewrite, w - 6, 7.8, "regular", 1.4) + 4.5;
    P.rect(x, yy, w, rh, "#f6f1e3", 1.8);
    P.text("Try saying:", x + 3, yy + 1.4, 30, 7, "bold", AMBER, 1.2);
    P.text(l.rewrite, x + 3, yy + 4.4, w - 6, 7.8, "regular", INK, 1.4);
    yy += rh + 1.8;
    P.text("10-minute drill: " + l.drill, x, yy, w, 7.8, "regular", INK, 1.35);
    P.y = y + h + 3;
  });
  P.y += 3;
}

function signals(P, r) {
  P.need(16 + 2 * 19 + 5);
  P.title("Your interview in numbers", "Counted by the AI from your answers.");
  const s = r.signals, tiles = [
    [String(s.filler_per100), "filler words per 100", `most used: ${s.top_fillers}`],
    [String(s.avg_words), "words per answer", `aim for ${s.target_words}`],
    [`${s.numbers}/${s.answers}`, "answers with a number", "proof beats adjectives"],
    [`${s.star}/${s.behavioural}`, "stories with a result", "situation, action, result"],
    [String(s.hedges), "hedges", `like \u201c${s.hedge_example}\u201d`],
    [String(s.closing_q), "questions you asked", "aim for 2 or more"]];
  const gap = 3, w = (CW - 2 * gap) / 3, h = 19;
  P.need(2 * h + gap + 2);
  tiles.forEach((t, i) => {
    const x = M + (i % 3) * (w + gap), y = P.y + Math.floor(i / 3) * (h + gap);
    P.rect(x, y, w, h, BG, 2.5);
    P.text(t[0], x + 4, y + 2.6, w - 8, 15, "bold", NAVY, 1);
    P.text(t[1], x + 4, y + 9.6, w - 8, 7.8, "semibold", INK, 1.2);
    P.text(t[2], x + 4, y + 13.6, w - 8, 6.8, "regular", SOFT, 1.2);
  });
  P.y += 2 * h + gap + 6;
}

function answerMap(P, r) {
  if (!r.answers || !r.answers.length) return;
  P.need(16 + 34 + 16);
  P.title("Answer map", "One bar per answer. Height = words spoken. Colour = how well it answered the question.");
  const a = r.answers, ch = 34, y0 = P.y; P.need(ch + 16);
  const y = P.y, x0 = M + 8, w = CW - 10, max = Math.max(250, ...a.map(z => z.words)), bw = w / a.length;
  const Y = v => y + ch - ch * v / max;
  P.fill("#eef3ea"); P.d.rect(x0, Y(r.signals.band_hi || 200), w, Y(r.signals.band_lo || 60) - Y(r.signals.band_hi || 200), "F");
  P.text("good length", x0 + w - 22, Y(r.signals.band_hi || 200) + 0.6, 22, 6.2, "regular", GREEN, 1, "right");
  const col = { on: GREEN, partly: "#e2b93b", off: ORANGE };
  a.forEach((z, i) => {
    P.fill(col[z.fit] || AMBER); P.d.rect(x0 + i * bw + bw * 0.18, Y(z.words), bw * 0.64, y + ch - Y(z.words), "F");
    P.text(String(z.n), x0 + i * bw, y + ch + 1, bw, 6, "regular", SOFT, 1, "center");
  });
  P.stroke(LINE, 0.3); P.d.line(x0, y + ch, x0 + w, y + ch);
  P.text("0", M, y + ch - 2, 6, 6, "regular", FAINT, 1, "right"); P.text(String(max), M - 2, y - 1, 9, 6, "regular", FAINT, 1, "right");
  let lx = x0, ly = y + ch + 6;
  for (const [k, t] of [["on", "answered the question"], ["partly", "partly"], ["off", "drifted off the question"]]) { P.fill(col[k]); P.d.rect(lx, ly + 0.6, 3, 3, "F"); P.text(t, lx + 4.5, ly, 50, 7, "regular", SOFT, 1); P.font("regular", 7); lx += P.d.getTextWidth(P.clean(t)) + 12; }
  P.y = ly + 8;
}

function language(P, r) {
  if (!r.language.length) return;
  P.title("Language: say it this way", "Patterns that repeated, not one-off slips.");
  const half = (CW - 8) / 2;
  r.language.forEach(l => {
    const h = Math.max(P.th(l.said, half - 4, 7.8, "regular", 1.35), P.th(l.better, half - 4, 7.8, "regular", 1.35)) + 3;
    P.need(h + 1.5); const y = P.y;
    P.text("\u2717  " + l.said + (l.times > 1 ? ` (${l.times}x)` : ""), M, y, half, 7.8, "regular", ORANGE, 1.35);
    P.text("\u2192", M + half + 1, y, 6, 8, "bold", FAINT, 1.35);
    P.text(l.better, M + half + 8, y, half, 7.8, "semibold", GREEN, 1.35);
    P.y += h + 1.5;
  });
  P.y += 4;
}

function checks(P, r) {
  if (!r.checks || !r.checks.length) return;
  P.title("Feedback check", "Every next step from your earlier tries, checked again in this interview.");
  const fixed = r.checks.filter(c => c.status === "fixed").length;
  P.text(`${fixed} of ${r.checks.length} fixed`, M, P.y - 1, CW, 9, "bold", GREEN); P.y += 5;
  r.checks.forEach(c => {
    const [lab, col] = STATUS[c.status] || STATUS.notyet, w = CW - 44;
    const h = Math.max(P.th(c.step, w, 7.8, "semibold", 1.3) + P.th(c.q, w, 7.2, "regular", 1.3) + 1, 8) + 2;
    P.need(h); const y = P.y;
    P.text(c.from, M, y + 0.3, 14, 7, "semibold", SOFT, 1.2);
    P.chip(M + 15, y, lab, col, 7.2);
    let yy = y + P.text(c.step, M + 34, y, w, 7.8, "semibold", INK, 1.3);
    P.text(c.q, M + 34, yy + 0.3, w, 7.2, "regular", SOFT, 1.3);
    P.y += h; P.stroke(LINE, 0.2); P.d.line(M, P.y - 1, M + CW, P.y - 1);
  });
  P.y += 4;
}

function tips(P, r) {
  if (!r.tips || !r.tips.length) return;
  P.title("Workplace tips for your target job");
  r.tips.forEach(t => { const h = P.th(t, CW - 6, 8, "regular", 1.35) + 2; P.need(h); P.text("\u2022", M, P.y, 4, 8, "bold", GOLD, 1.35); P.text(t, M + 5, P.y, CW - 6, 8, "regular", INK, 1.35); P.y += h; });
  P.y += 4;
}

/* ---------- final report (Mock 3) extras ---------- */
function journeyChart(P, hist, x, y, w, h) {
  const pts = hist.tries, n = pts.length, X = i => x + 8 + (w - 12) * (n === 1 ? 0.5 : i / (n - 1)), Y = v => y + h - h * v / 40;
  [10, 20, 30, 40].forEach(v => { P.stroke(LINE, 0.2); P.d.line(x + 8, Y(v), x + w, Y(v)); P.text(String(v), x, Y(v) - 1.4, 6, 6, "regular", FAINT, 1, "right"); });
  // mock bands
  [1, 2, 3].forEach(m => { const idx = pts.map((p, i) => p.mock === m ? i : -1).filter(i => i >= 0); if (!idx.length) return; const a = X(idx[0]) - 3, b = X(idx[idx.length - 1]) + 3; P.fill(m === 3 ? "#fbf4e2" : "#eef1f8"); P.d.rect(a, y + h + 1.5, b - a, 5, "F"); P.text(`Mock ${m}`, a, y + h + 2.2, b - a, 6.6, "semibold", NAVY, 1, "center"); });
  P.stroke(BLUE, 0.8); for (let i = 1; i < n; i++) P.d.line(X(i - 1), Y(pts[i - 1].total), X(i), Y(pts[i].total));
  pts.forEach((p, i) => {
    const sub = p.submitted; P.fill(sub ? GOLD : "#ffffff"); P.stroke(sub ? GOLD : BLUE, 0.6); P.d.circle(X(i), Y(p.total), sub ? 2.2 : 1.5, "FD");
    P.text(String(p.total), X(i) - 6, Y(p.total) - 5.6, 12, 7, sub ? "bold" : "semibold", sub ? AMBER : INK, 1, "center");
  });
}

function radar(P, cx, cy, R, a, b) {
  const n = AREAS.length, pt = (i, v) => { const t = (i / n) * 2 * Math.PI - Math.PI / 2; return [cx + R * v / 5 * Math.cos(t), cy + R * v / 5 * Math.sin(t)]; };
  [1, 2, 3, 4, 5].forEach(v => { const ps = AREAS.map((_, i) => pt(i, v)); P.stroke(LINE, 0.2); for (let i = 0; i < n; i++) P.d.line(...ps[i], ...ps[(i + 1) % n]); });
  AREAS.forEach(([k], i) => { P.stroke(LINE, 0.2); P.d.line(cx, cy, ...pt(i, 5)); const [lx, ly] = pt(i, 6.15); P.text(SHORT[k], lx - 15, ly - 1.6, 30, 7, "semibold", INK, 1, "center"); });
  const poly = (vals, col, wdt, dash) => { const ps = AREAS.map(([k], i) => pt(i, vals[k])); P.stroke(col, wdt); if (dash) P.d.setLineDashPattern([1.2, 1], 0); for (let i = 0; i < n; i++) P.d.line(...ps[i], ...ps[(i + 1) % n]); P.d.setLineDashPattern([], 0); ps.forEach(p => { P.fill(col); P.d.circle(...p, 0.9, "F"); }); };
  poly(a, FAINT, 0.6, true); poly(b, GOLD, 1.1, false);
}

function trainerPage(P, r, st, hist) {
  P.title("Trainer summary", "One page: where this student started, where they ended, and what changed.");
  const first = hist.tries[0], fin = hist.tries.find(t => t.submitted) || hist.tries[hist.tries.length - 1];
  const gap = 3, w = (CW - 3 * gap) / 4, h = 22, y = P.y;
  const fixed = hist.checks_fixed, totalC = hist.checks_total;
  [[`${first.total} \u2192 ${fin.total}`, "first Mock 1 to final", `${fin.total - first.total >= 0 ? "+" : ""}${fin.total - first.total} marks`],
   [`${hist.used[1]} \u00b7 ${hist.used[2]} \u00b7 ${hist.used[3]}`, "tries in Mocks 1, 2, 3", `${hist.used[1] + hist.used[2] + hist.used[3]} interviews in all`],
   [`${fixed}/${totalC}`, "next steps fixed", "checked in later tries"],
   [SHORT[hist.most_gain] || "-", "biggest gain", hist.most_gain_txt]].forEach((t, i) => {
    const x = M + i * (w + gap); P.rect(x, y, w, h, BG, 2.5);
    P.text(t[0], x + 3.5, y + 2.6, w - 7, 13, "bold", NAVY, 1); P.text(t[1], x + 3.5, y + 9.8, w - 7, 7.4, "semibold", INK, 1.2); P.text(t[2], x + 3.5, y + 14.2, w - 7, 6.8, "regular", SOFT, 1.2);
  });
  P.y = y + h + 6;
  P.text("Score in every interview", M, P.y, CW, 9, "bold", INK); P.y += 6;
  journeyChart(P, hist, M, P.y, CW, 46); P.y += 56;
  P.text("Gold dot = the report the student chose to submit.", M, P.y - 2, CW, 6.8, "regular", FAINT); P.y += 4;
  // first vs final table
  P.text("Areas: first Mock 1 try against the submitted try", M, P.y, CW, 9, "bold", INK); P.y += 6;
  const cw = CW / 8;
  AREAS.forEach(([k], i) => {
    const x = M + i * cw, a = first.scores[k], b = fin.scores[k];
    P.rect(x + 0.6, P.y, cw - 1.2, 19, b > a ? "#eef8f3" : BG, 2);
    P.text(SHORT[k], x + 0.6, P.y + 1.6, cw - 1.2, 6.8, "semibold", SOFT, 1, "center");
    P.text(`${a} \u2192 ${b}`, x + 0.6, P.y + 7, cw - 1.2, 10.5, "bold", b > a ? GREEN : INK, 1, "center");
    P.text(b > a ? `+${b - a}` : b < a ? `${b - a}` : "same", x + 0.6, P.y + 13.2, cw - 1.2, 6.8, "regular", b > a ? GREEN : SOFT, 1, "center");
  });
  P.y += 25;
  P.text("In one line each", M, P.y, CW, 9, "bold", INK); P.y += 6;
  for (const [lab, t] of [["Started", r.trainer.started], ["Ended", r.trainer.ended], ["Still to work on", r.trainer.still]]) {
    const hh = P.th(t, CW - 34, 8.2, "regular", 1.35) + 2.5; P.need(hh);
    P.text(lab, M, P.y, 32, 8.2, "bold", NAVY, 1.35); P.text(t, M + 34, P.y, CW - 34, 8.2, "regular", INK, 1.35); P.y += hh;
  }
}

/* ---------- build ---------- */
function build(r, st, opt) {
  const P = make(opt.jsPDF, opt.fonts, opt.logo);
  const prev = opt.prev || null, prevTotal = opt.prevTotal;
  if (r.mock === 3 && opt.history) {
    const hist = opt.history;
    trainerPage(P, r, st, hist);
    P.newPage();
    headline(P, r, prevTotal);
    areaBars(P, r, prev);
    P.newPage();
    P.title("How far you came", "Grey dotted shape = your first Mock 1. Gold shape = this final interview.");
    P.need(74); radar(P, M + CW / 2, P.y + 34, 27, hist.tries[0].scores, Object.fromEntries(AREAS.map(([k]) => [k, r.scores[k].s]))); P.y += 74;
    signals(P, r); answerMap(P, r);
    P.newPage();
    impressions(P, r); checks(P, r); language(P, r); answerNotes(P, r);
    P.newPage();
    nextSteps(P, r); tips(P, r);
  } else {
    headline(P, r, prevTotal);
    areaBars(P, r, prev);
    strengths(P, r);
    impressions(P, r);
    nextSteps(P, r);
    checks(P, r);
    signals(P, r);
    answerMap(P, r);
    language(P, r);
    answerNotes(P, r);
  }
  header(P, r, st, opt.kind || (r.mock === 3 ? "FINAL REPORT \u00b7 MOCK 3" : `MOCK ${r.mock} \u00b7 TRY ${r.attempt || 1} OF 5`));
  return P.d;
}

const api = { build, AREAS };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ILReport = api;
})(typeof window !== "undefined" ? window : globalThis);
