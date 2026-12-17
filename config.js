/* Interview Lab settings. Edit this file to add videos or connect tracking. */
window.CONFIG = {
  // Google Apps Script web app URL that records video watching and finished mocks (see tracker.gs).
  // Leave empty to switch tracking off.
  trackUrl: "https://script.google.com/macros/s/AKfycbz4Tuwj_O-ta9L4RQUmqPjwR0Dl-Lv8WumbFcl09GOt4UOVEOIoV8Pgb4jXy4UOZRdp/exec",

  // A video counts as watched once this share of it has been played.
  watchedAt: 0.85,

  segments: [
    {
      id: "before", title: "Before the interview", status: "open",
      blurb: "From the invite to the night before: research, resume, your opening answer, dress, and online interviews.",
      videos: [
        { id: "v1",  n: "1",  title: "The interview journey", mins: "2:52", desc: "The whole path from the invite to the offer letter, so you know what is coming at every step." },
        { id: "v2",  n: "2",  title: "Read the company and the JD", mins: "4:17", desc: "How to research a company, the role and the pay, and pull the key words out of a job description." },
        { id: "v3",  n: "3",  title: "Resume first", mins: "3:14", desc: "The panel reads your resume before they meet you. Make it match the job description." },
        { id: "v4",  n: "4",  title: "Tell me about yourself", mins: "3:35", desc: "A simple format for your opening answer, with two worked examples." },
        { id: "v5",  n: "5",  title: "Dress for the interview: men", mins: "3:12", desc: "A head-to-toe check, from hair to shoes, and when to wear a suit." },
        { id: "v6",  n: "6",  title: "Dress for the interview: women", mins: "3:46", desc: "Saree, churidar or western formals, all done right, with a six-stop mirror check." },
        { id: "v7",  n: "7",  title: "The night before", mins: "3:43", desc: "The 5 Cs routine: Company, Copies, Cloud, Commute and Calm." },
        { id: "v8a", n: "8A", title: "Live video interviews", mins: "4:15", desc: "Light, camera, sound, signal, action: get ready for a live call on Meet, Teams or Zoom." },
        { id: "v8b", n: "8B", title: "Recorded and AI interviews", mins: "3:02", desc: "REC: Read, Environment, Capture. How to handle one-way recorded and AI interviews." }
      ]
    },
    {
      id: "during", title: "During the interview", status: "soon",
      soonText: "Coming in about 2 to 3 days",
      blurb: "The first two minutes in the room, answering with structure, technical questions, and your questions to the panel.",
      videos: []
    },
    {
      id: "after", title: "After the interview", status: "soon",
      soonText: "Coming soon after that",
      blurb: "Thank-you and follow-up mails, handling results, and offer etiquette.",
      videos: []
    }
  ]
};
