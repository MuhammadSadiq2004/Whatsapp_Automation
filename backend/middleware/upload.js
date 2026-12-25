const fileUpload = require('express-fileupload');

/**
 * Reads an uploaded file into memory. Only used after requireAuth, so nobody
 * without an account can make the server hold files.
 */
const parseUpload = (maxMb) => fileUpload({
  limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
  abortOnLimit: true,
  limitHandler: (req, res) => {
    if (!res.headersSent) res.status(413).json({ success: false, message: `The file is too large. The limit is ${maxMb} MB.` });
  }
});

module.exports = { parseUpload };
