/**
 * Reads the text of a PDF or Word file in its own thread. A broken or hostile
 * file can take minutes or a lot of memory; here it can be stopped without
 * the server or anyone else's chats noticing.
 */
const { parentPort, workerData } = require('worker_threads');

const readers = {
  pdf: async (buffer) => (await require('pdf-parse')(buffer)).text,
  docx: async (buffer) => (await require('mammoth').extractRawText({ buffer })).value
};

readers[workerData.type](Buffer.from(workerData.bytes))
  .then((text) => parentPort.postMessage({ text }), () => parentPort.postMessage({ failed: true }));
