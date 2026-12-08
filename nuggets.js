/* Nugget content for Interview Lab. Each nugget: id, day it opens, stage, title, scenes, checklist, task.
   Scenes: svg (drawn below), text (caption, may use <b>), say (what is read aloud). */
(function () {
  var ACC = '#ff4a1c', INK = '#2b2b33', SKIN = '#c98b62', GREY = '#9a9aa5', PAPER = '#ffffff', FLOOR = '#f3d9cc';

  function person(x, y, shirt, opts) {
    opts = opts || {};
    var s = '';
    s += '<ellipse cx="' + x + '" cy="' + (y + 58) + '" rx="22" ry="5" fill="#000" opacity=".12"/>';
    s += '<rect x="' + (x - 17) + '" y="' + (y + 14) + '" width="34" height="44" rx="14" fill="' + shirt + '"/>';
    s += '<circle cx="' + x + '" cy="' + y + '" r="13" fill="' + SKIN + '"/>';
    s += '<path d="M' + (x - 13) + ' ' + (y - 2) + 'a13 13 0 0 1 26 0z" fill="' + INK + '"/>';
    if (opts.smile) s += '<path d="M' + (x - 5) + ' ' + (y + 4) + 'q5 5 10 0" stroke="' + INK + '" stroke-width="1.6" fill="none"/>';
    if (opts.frown) s += '<path d="M' + (x - 5) + ' ' + (y + 7) + 'q5 -5 10 0" stroke="' + INK + '" stroke-width="1.6" fill="none"/>';
    if (opts.phone) s += '<rect x="' + (x + 6) + '" y="' + (y + 20) + '" width="9" height="15" rx="2" fill="' + INK + '"/>';
    if (opts.tie) s += '<path d="M' + x + ' ' + (y + 15) + 'l-3 6 3 16 3-16z" fill="' + INK + '"/>';
    return s;
  }
  function bubble(x, y, w, text, good) {
    var c = good === true ? '#0a7a45' : good === false ? '#c2261b' : INK;
    return '<g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="26" rx="8" fill="' + PAPER + '" stroke="' + c + '" stroke-width="1.5"/>' +
      '<text x="' + (x + w / 2) + '" y="' + (y + 17) + '" text-anchor="middle" font-size="11" font-family="Instrument Sans, sans-serif" fill="' + c + '">' + text + '</text></g>';
  }
  function mark(x, y, good) {
    return good ? '<g><circle cx="' + x + '" cy="' + y + '" r="13" fill="#0a7a45"/><path d="M' + (x - 6) + ' ' + y + 'l4 4 8-8" stroke="#fff" stroke-width="2.5" fill="none"/></g>'
      : '<g><circle cx="' + x + '" cy="' + y + '" r="13" fill="#c2261b"/><path d="M' + (x - 5) + ' ' + (y - 5) + 'l10 10M' + (x + 5) + ' ' + (y - 5) + 'l-10 10" stroke="#fff" stroke-width="2.5"/></g>';
  }
  function room(inner) {
    return '<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img">' +
      '<rect width="320" height="200" fill="#fff3ee"/><rect y="150" width="320" height="50" fill="' + FLOOR + '"/>' + inner + '</svg>';
  }
  function title(big, small) {
    return '<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="320" height="200" fill="' + ACC + '"/>' +
      '<text x="24" y="92" font-size="26" font-weight="800" font-family="Sofia Sans Condensed, Arial Narrow, sans-serif" fill="#fff">' + big + '</text>' +
      '<text x="24" y="120" font-size="13" font-family="Instrument Sans, sans-serif" fill="#fff" opacity=".9">' + small + '</text>' +
      '<circle cx="270" cy="150" r="70" fill="#fff" opacity=".12"/><circle cx="290" cy="60" r="30" fill="#fff" opacity=".12"/></svg>';
  }
  function phoneMail(lines, good) {
    var s = '<rect x="86" y="14" width="148" height="176" rx="16" fill="' + INK + '"/><rect x="93" y="26" width="134" height="152" rx="7" fill="' + PAPER + '"/>';
    s += '<rect x="99" y="33" width="122" height="14" rx="3" fill="' + (good ? '#0a7a45' : '#c2261b') + '" opacity=".15"/>';
    s += '<text x="160" y="43" text-anchor="middle" font-size="8.5" font-family="Instrument Sans, sans-serif" fill="' + INK + '">Re: Interview invitation</text>';
    for (var i = 0; i < lines.length; i++) s += '<text x="101" y="' + (64 + i * 14) + '" font-size="8.5" font-family="Instrument Sans, sans-serif" fill="' + INK + '">' + lines[i] + '</text>';
    s += mark(256, 40, good);
    return room(s);
  }
  function desk() { return '<rect x="200" y="112" width="100" height="40" rx="4" fill="' + INK + '"/><rect x="196" y="106" width="108" height="8" rx="3" fill="#4a4a55"/>'; }
  function chairs() { return '<rect x="30" y="128" width="120" height="10" rx="4" fill="#4a4a55"/><rect x="36" y="138" width="6" height="14" fill="#4a4a55"/><rect x="138" y="138" width="6" height="14" fill="#4a4a55"/>'; }
  function laptop(screenInner) {
    return '<rect x="80" y="40" width="160" height="100" rx="8" fill="' + INK + '"/><rect x="88" y="48" width="144" height="84" rx="4" fill="#fff"/>' + (screenInner || '') +
      '<rect x="60" y="140" width="200" height="10" rx="4" fill="#4a4a55"/><circle cx="160" cy="44" r="2" fill="#4fd18f"/>';
  }

  window.NUGGETS = [
    {
      id: 1, day: 1, stage: 'Before', title: 'You are assessed from the first email',
      scenes: [
        { svg: title('The interview starts early', 'Long before the first question'), text: 'The interview does not start when the panel asks the first question. <b>It starts with the first email.</b>', say: 'The interview does not start when the panel asks the first question. It starts with the first email.' },
        { svg: phoneMail(['ok', '', '', 'Sent from my phone'], false), text: 'Poor: a one-word reply. It tells the recruiter you are careless, before they have even met you.', say: 'Here is a poor reply. Just the word, OK. It tells the recruiter you are careless, before they have even met you.' },
        { svg: phoneMail(['Dear Ms. Rao,', 'Thank you for the invite.', 'I confirm my interview on', 'Thursday at 10 AM at your', 'Bengaluru office. I look', 'forward to meeting you.', 'Regards,', 'Aditi Sharma'], true), text: 'Good: thank them, confirm the date, time and place, and sign with your full name. <b>Reply within a few hours.</b>', say: 'Here is a good reply. Thank them, confirm the date, time and place, and sign with your full name. Reply within a few hours.' },
        { svg: room(desk() + person(250, 70, GREY) + person(90, 82, ACC, { smile: true, tie: true }) + bubble(52, 40, 92, 'Good morning!', true)), text: 'At the gate and reception, greet the security guard and the receptionist politely. <b>In many companies, they may be asked how you behaved.</b>', say: 'At the gate and at reception, greet the security guard and the receptionist politely. In many companies, they may be asked how you behaved.' },
        { svg: room(chairs() + person(60, 70, GREY, { phone: true, frown: true }) + person(120, 70, ACC, { smile: true }) + person(260, 82, GREY) + bubble(205, 40, 100, 'HR coordinator', null) + mark(60, 40, false) + mark(120, 40, true)), text: 'The waiting area is part of the interview. Sit upright, keep your phone away, and be courteous to other candidates. <b>The HR coordinator sees everything.</b>', say: 'The waiting area is part of the interview. Sit upright, keep your phone away, and be courteous to other candidates. The HR coordinator sees everything.' },
        { svg: room(laptop(person(160, 74, ACC, { smile: true, tie: true }))), text: 'Online and one-way video interviews work the same way. <b>The camera may be recording before the first question.</b> Check your background, light and sound first.', say: 'Online and one way video interviews work the same way. The camera may be recording before the first question. Check your background, light and sound first.' },
        { svg: title('After you leave', 'Still being assessed'), text: 'And after the interview: a short thank-you email within 24 hours. You will learn how to write it in nugget 10. <b>From the first email to the last, you are always being assessed.</b>', say: 'And after the interview, a short thank you email within 24 hours. You will learn how to write it in nugget 10. From the first email to the last, you are always being assessed.' }
      ],
      checklist: ['Reply to every interview email within a few hours: thank, confirm, sign with your full name.', 'Treat the guard, receptionist and other candidates with the same respect as the panel.', 'Assume you are being observed from the gate to the exit, and on camera before the first question.'],
      task: 'Write a reply to this email: "Dear candidate, you are shortlisted for the Analyst interview on Friday at 11 AM at our Chennai office. Please confirm." Then list three people, other than the panel, who could notice your behaviour on interview day. Submit both in the form with Phase 1.'
    },
    { id: 2, day: 2, stage: 'Before', title: 'Research the company and map it to your source code' },
    { id: 3, day: 3, stage: 'Before', title: 'Grooming and setup: in person, video call and one-way interviews' },
    { id: 4, day: 4, stage: 'Before', title: 'The first 3 minutes and "Tell me about yourself"' },
    { id: 5, day: 6, stage: 'During', title: 'STAR answers from your own stories' },
    { id: 6, day: 7, stage: 'During', title: 'Basic finance and analytics questions: thinking aloud' },
    { id: 7, day: 8, stage: 'During', title: 'Voice and body language: pitch, pace and pause' },
    { id: 8, day: 9, stage: 'During', title: 'Hard questions: weakness, setbacks, gaps, salary, pressure' },
    { id: 9, day: 10, stage: 'After', title: 'Closing well and questions to ask the panel' },
    { id: 10, day: 11, stage: 'After', title: 'Thank-you email, follow-up, rejection and offers' }
  ];
})();
