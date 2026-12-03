import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIR = path.resolve(__dirname, '..');
const SERVER_DIR = path.resolve(CLIENT_DIR, '../server');
const TEST_PORT = Number(process.env.E2E_PORT || 5055);
const CDP_PORT = Number(process.env.E2E_CDP_PORT || 9229);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);

function findBrowserExecutable() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No Chromium/Edge executable found. Checked: ${CHROME_CANDIDATES.join(', ')}`);
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.consoleErrors = [];
    this.pageErrors = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
        if (msg.method === 'Runtime.exceptionThrown') {
          const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Uncaught exception';
          this.pageErrors.push(desc);
        }
        if (msg.method === 'Log.entryAdded') {
          const entry = msg.params?.entry;
          if (entry && entry.level === 'error') {
            this.consoleErrors.push(`[${entry.source}] ${entry.text} (${entry.url || ''})`);
          }
        }
        if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
          const text = (msg.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
          if (text && !text.includes('401') && !text.includes('403')) {
            this.consoleErrors.push(text);
          }
        }
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('DOM.enable');
    await this.send('Log.enable');
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval error');
    }
    return res.result?.value;
  }

  async waitFor(predicateExpr, timeoutMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(`Boolean(${predicateExpr})`);
      if (ok) return true;
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error(`Timed out waiting for condition: ${predicateExpr}`);
  }

  close() {
    try { this.ws?.close(); } catch {}
  }
}

async function runE2E() {
  const distIndex = path.join(CLIENT_DIR, 'dist', 'index.html');
  assert(fs.existsSync(distIndex), 'client/dist/index.html not found — run npm run build first');

  const serverProc = spawn('node', ['index.js'], {
    cwd: SERVER_DIR,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ['ignore', 'ignore', 'inherit']
  });

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mms-e2e-chrome-'));
  let browserProc = null;
  let cdp = null;

  try {
    await waitForHttp(`${BASE_URL}/api/health`, 15000);
    console.log(`[E2E] API + Static Dist Server ready at ${BASE_URL}`);

    const browserExe = findBrowserExecutable();
    browserProc = spawn(browserExe, [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--window-size=1440,900',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ], { stdio: 'ignore' });

    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 15000);
    const targetsRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    assert(pageTarget?.webSocketDebuggerUrl, 'No Chrome CDP page target found');

    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    // 1. Load Login Page
    await cdp.send('Page.navigate', { url: BASE_URL });
    await cdp.waitFor(`document.querySelector('input[type="email"]') !== null`);
    console.log('[E2E] 1. Login screen rendered');

    // 2. Sign in as Admin with email + password
    await cdp.eval(`(() => {
      const setVal = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setVal(document.querySelector('input[type="email"]'), 'admin@mms.com');
      setVal(document.querySelector('input[type="password"]'), 'Password123!');
      document.querySelector('button[type="submit"]').click();
    })()`);

    await cdp.waitFor(`localStorage.getItem('mms_access_token') && document.body.innerText.includes('Payroll Computation')`, 15000);
    console.log('[E2E] 2. Authenticated as Admin & loaded Payroll Computation');

    // 3. Verify live payroll rows load & open 5-column Payslip Modal
    await cdp.waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.trim() === 'Payslip')`, 15000);
    const hasNaNOnMain = await cdp.eval(`document.body.innerText.includes('₱NaN')`);
    assert.strictEqual(hasNaNOnMain, false, 'Main payroll table must not contain ₱NaN');

    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Payslip');
      btn.click();
    })()`);
    await cdp.waitFor(`document.getElementById('mms-payslip-print') !== null`, 10000);
    const payslipText = await cdp.eval(`document.getElementById('mms-payslip-print').innerText`);
    assert(payslipText.includes('Total Hours') && payslipText.includes('Earnings') && payslipText.includes('Deductions') && payslipText.includes('Net Pay'),
      'Payslip ledger modal missing required 5-column headers');
    console.log('[E2E] 3. 5-column Philippine Payslip Ledger rendered with live data');

    // Close payslip modal
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Close'));
      if (btn) btn.click();
    })()`);

    // 4. Switch to Processing Workflow tab & verify clean layout
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Processing Workflow'));
      btn.click();
    })()`);
    await cdp.waitFor(`document.body.innerText.includes('Payroll Processing Workflow') && document.body.innerText.includes('Back to Computation')`, 10000);
    const workflowHasNaN = await cdp.eval(`document.body.innerText.includes('₱NaN')`);
    assert.strictEqual(workflowHasNaN, false, 'Processing Workflow view must not contain ₱NaN');
    console.log('[E2E] 4. Processing Workflow view rendered cleanly');

    // Return to Computation view
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Back to Computation'));
      if (btn) btn.click();
    })()`);

    // 5. Navigate across lazy-loaded modules to verify code-split chunks load cleanly
    const modulesToTest = [
      { navText: '13th-Month Pay', expectedText: '13th-Month Pay' },
      { navText: 'Audit Logs', expectedText: 'Audit' }
    ];
    for (const mod of modulesToTest) {
      await cdp.eval(`(() => {
        const el = Array.from(document.querySelectorAll('aside button, nav button')).find(b => b.textContent.includes(${JSON.stringify(mod.navText)}));
        if (el) el.click();
      })()`);
      await cdp.waitFor(`document.body.innerText.includes(${JSON.stringify(mod.expectedText)})`, 10000);
      const hasErrorBoundary = await cdp.eval(`document.body.innerText.includes('Something went wrong')`);
      assert.strictEqual(hasErrorBoundary, false, `Error boundary triggered on ${mod.navText}`);
      console.log(`[E2E] 5. Lazy-loaded module "${mod.navText}" rendered cleanly`);
    }

    assert.strictEqual(cdp.pageErrors.length, 0, `Uncaught page errors: ${cdp.pageErrors.join('; ')}`);
    assert.strictEqual(cdp.consoleErrors.length, 0, `Console errors: ${cdp.consoleErrors.join('; ')}`);
    console.log('✅ ALL E2E BROWSER TESTS PASSED (0 page errors, 0 console errors)');
  } catch (err) {
    if (cdp) {
      try {
        const diag = await cdp.eval(`({ href: location.href, title: document.title, body: document.body?.innerHTML?.slice(0, 600) })`);
        console.error('[E2E DIAG]', diag);
        console.error('[E2E PAGE ERRORS]', cdp.pageErrors);
        console.error('[E2E CONSOLE ERRORS]', cdp.consoleErrors);
      } catch {}
    }
    throw err;
  } finally {
    cdp?.close();
    try { browserProc?.kill('SIGKILL'); } catch {}
    try { serverProc?.kill('SIGKILL'); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

runE2E().catch((err) => {
  console.error('❌ E2E TEST FAILED:', err);
  process.exit(1);
});
