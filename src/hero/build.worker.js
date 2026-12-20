// Generates the Two Minds anatomy off the main thread.
import { buildAll, transferables } from './build.js';
self.onmessage = e => {
  const out = buildAll(e.data.tier);
  self.postMessage(out, transferables(out));
};
