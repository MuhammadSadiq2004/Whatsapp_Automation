// Loaded first by every test: keeps your real settings and WhatsApp login out of the tests.
const os = require('os');
const path = require('path');

// dotenv reads .env from the current folder, so tests must not run in backend/
process.chdir(__dirname);
for (const name of Object.keys(process.env)) {
  if (/^(SUPABASE|GEMINI|WHATSAPP|WEBHOOK|CAMPAIGN|DEFAULT|JWT|ADMIN|TOKEN_ENCRYPTION)_/.test(name)) delete process.env[name];
}
// Without this the server would reconnect the real numbers saved in auth_states/
process.env.WHATSAPP_AUTH_DIR = path.join(os.tmpdir(), `whatsapp-test-auth-${process.pid}`);
// Nothing listens here; tests that need Meta start their own fake one
process.env.WHATSAPP_GRAPH_BASE_URL = 'http://127.0.0.1:9';

// Node on Windows can crash if it exits while connections are still closing
exports.finish = (failures) => setTimeout(() => process.exit(failures ? 1 : 0), 300);
