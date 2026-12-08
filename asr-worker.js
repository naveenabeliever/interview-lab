/* Interview Lab speech to text worker.
   Runs the open Whisper model on the student's own phone, so no audio leaves the device.
   The model downloads once and the browser keeps it for later visits. */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

env.allowLocalModels = false;
var MODEL = 'Xenova/whisper-base.en';
var asr = null, loading = null;

function load() {
  if (asr) return Promise.resolve(asr);
  if (loading) return loading;
  loading = pipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: function (p) {
      if (p.status === 'progress_total') self.postMessage({ type: 'progress', pct: Math.round(p.progress || 0), loaded: p.loaded || 0, total: p.total || 0 });
    }
  }).then(function (a) { asr = a; self.postMessage({ type: 'ready' }); return a; })
    .catch(function (e) { loading = null; throw e; });
  return loading;
}

self.onmessage = function (e) {
  var m = e.data;
  if (m.type === 'load') {
    load().catch(function (err) { self.postMessage({ type: 'error', id: null, error: String(err && err.message || err) }); });
  } else if (m.type === 'transcribe') {
    load().then(function (a) {
      return a(m.audio, { chunk_length_s: 30, stride_length_s: 5 });
    }).then(function (out) {
      var text = Array.isArray(out) ? out.map(function (o) { return o.text; }).join(' ') : out.text;
      self.postMessage({ type: 'text', id: m.id, text: String(text || '').replace(/\s+/g, ' ').trim() });
    }).catch(function (err) {
      self.postMessage({ type: 'error', id: m.id, error: String(err && err.message || err) });
    });
  }
};
