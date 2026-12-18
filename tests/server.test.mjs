// Integration tests for the dev server (HTTP + HTTPS, auto certs):
// `node tests/server.test.mjs`
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLanIPv4 } from '../src/cert-gen.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpCertDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spaceballs-server-test-'));
const READY_MARKER = 'in the headset browser';

function startServer({ port, httpsPort, args = [], env = {} }) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['server.js', ...args], {
      cwd: root,
      env: {
        ...process.env,
        PORT: String(port),
        HTTPS_PORT: String(httpsPort),
        CERT_DIR: tmpCertDir,
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new Error('server did not start in time\n' + out + '\n' + err));
    }, 15000);
    child.stdout.on('data', (d) => {
      out += d.toString();
      if (!settled && out.includes(READY_MARKER)) {
        settled = true;
        clearTimeout(timer);
        resolve({ child, getOut: () => out, getErr: () => err });
      }
    });
    child.stderr.on('data', (d) => {
      err += d.toString();
    });
    child.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`server exited early (code ${code})\n${out}\n${err}`));
      }
    });
  });
}

function stop(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', () => resolve());
    child.kill();
  });
}

function request(url, { ca, timeout = 5000 } = {}) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, { ca, timeout }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({ ok: true, status: res.statusCode, body, headers: res.headers }));
    });
    req.on('error', (e) => resolve({ ok: false, error: e.code || e.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, error: 'timeout' });
    });
  });
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log('  ✓ ' + name);
}

try {
  const P1 = 18180;
  const S1 = 18443;
  const lan = getLanIPv4();

  await test('default start serves HTTP + HTTPS, auto-generates certs, exposes /api/info', async () => {
    const srv = await startServer({ port: P1, httpsPort: S1 });
    try {
      const out = srv.getOut();
      assert.match(out, new RegExp(`http://localhost:${P1}`));
      assert.match(out, new RegExp(`https://localhost:${S1}`));
      for (const ip of lan) assert.ok(out.includes(`https://${ip}:${S1}`), 'banner should list LAN https URL ' + ip);
      assert.match(out, /created new local certificate/);

      // Certificate files were generated into the custom CERT_DIR.
      for (const f of ['ca.pem', 'cert.pem', 'key.pem', 'meta.json']) {
        assert.ok(fs.existsSync(path.join(tmpCertDir, f)), f + ' should be generated');
      }
      const ca = fs.readFileSync(path.join(tmpCertDir, 'ca.pem'));

      // HTTP info endpoint points at the HTTPS URLs.
      const infoRes = await request(`http://localhost:${P1}/api/info`);
      assert.equal(infoRes.status, 200);
      const info = JSON.parse(infoRes.body);
      assert.equal(info.httpPort, P1);
      assert.equal(info.httpsPort, S1);
      assert.ok(info.httpsUrls.includes(`https://localhost:${S1}`));
      for (const ip of lan) assert.ok(info.httpsUrls.includes(`https://${ip}:${S1}`));

      // HTTPS serves the app, trusted via the generated CA.
      const page = await request(`https://localhost:${S1}/`, { ca });
      assert.equal(page.status, 200);
      assert.match(page.headers['content-type'], /text\/html/);
      assert.match(page.body, /SpaceBalls/);

      const infoHttps = await request(`https://localhost:${S1}/api/info`, { ca });
      assert.equal(infoHttps.status, 200);
      assert.equal(JSON.parse(infoHttps.body).httpsPort, S1);

      // Every LAN IP is covered by the certificate SAN and reachable.
      for (const ip of lan) {
        const r = await request(`https://${ip}:${S1}/api/info`, { ca });
        assert.equal(r.status, 200, `HTTPS via LAN IP ${ip}: ${r.error || r.status}`);
      }

      // Without trusting the CA, verification must fail (self-signed warning).
      const untrusted = await request(`https://localhost:${S1}/`);
      assert.equal(untrusted.ok, false);

      // Certificates / dotfiles are never served.
      assert.equal((await request(`https://localhost:${S1}/certs/ca.pem`, { ca })).status, 404);
      assert.equal((await request(`https://localhost:${S1}/certs/key.pem`, { ca })).status, 404);
      assert.equal((await request(`http://localhost:${P1}/certs/key.pem`)).status, 404);
      assert.equal((await request(`https://localhost:${S1}/.gitignore`, { ca })).status, 404);

      // Static assets with correct MIME types.
      const js = await request(`https://localhost:${S1}/src/main.js`, { ca });
      assert.equal(js.status, 200);
      assert.match(js.headers['content-type'], /javascript/);
    } finally {
      await stop(srv.child);
    }
  });

  await test('--no-https serves HTTP only and reports no HTTPS URLs', async () => {
    const srv = await startServer({ port: 18181, httpsPort: 18444, args: ['--no-https'], env: { CERT_DIR: path.join(tmpCertDir, 'unused') } });
    try {
      const info = JSON.parse((await request('http://localhost:18181/api/info')).body);
      assert.equal(info.httpsPort, null);
      assert.deepEqual(info.httpsUrls, []);
      const page = await request('http://localhost:18181/');
      assert.equal(page.status, 200);
      assert.equal(fs.existsSync(path.join(tmpCertDir, 'unused')), false, 'no certs should be generated with --no-https');
    } finally {
      await stop(srv.child);
    }
  });

  await test('--https-only reuses valid certs and serves HTTPS only', async () => {
    const srv = await startServer({ port: 18182, httpsPort: 18445, args: ['--https-only'] });
    try {
      assert.match(srv.getOut(), /reusing existing certificate/);
      const ca = fs.readFileSync(path.join(tmpCertDir, 'ca.pem'));
      const page = await request('https://localhost:18445/', { ca });
      assert.equal(page.status, 200);
      const httpTry = await request('http://localhost:18182/');
      assert.equal(httpTry.ok, false);
    } finally {
      await stop(srv.child);
    }
  });

  await test('friendly error when both listeners are disabled', async () => {
    const res = await new Promise((resolve) => {
      const child = spawn(process.execPath, ['server.js', '--no-https', '--https-only'], {
        cwd: root,
        env: { ...process.env, CERT_DIR: tmpCertDir },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let err = '';
      child.stderr.on('data', (d) => (err += d.toString()));
      child.on('exit', (code) => resolve({ code, err }));
    });
    assert.equal(res.code, 1);
    assert.match(res.err, /both HTTP and HTTPS are disabled/i);
  });
} finally {
  fs.rmSync(tmpCertDir, { recursive: true, force: true });
}

console.log(`\n${passed} server tests passed.`);
