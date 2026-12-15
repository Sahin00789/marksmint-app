import { Buffer } from 'buffer';

// @react-pdf/renderer's browser bundle still references the Node `Buffer`
// global when inspecting image data. Vite does not inject Node globals, so
// expose the browser-compatible implementation before any PDF module loads.
if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = Buffer;
}
