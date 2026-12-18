// Zero-dependency dev server for SpaceBalls.
//
//   node server.js                 HTTP :8080 (this PC) + HTTPS :8443 (LAN / headsets)
//   node server.js --no-https      HTTP only  (use adb reverse on Quest with localhost)
//   node server.js --https-only    HTTPS only
//
// Env: PORT (HTTP, default 8080), HTTPS_PORT (default 8443), HOST (default 0.0.0.0),
//      HTTPS=0 / HTTP=0 to disable a listener, CERT_DIR to override ./certs.
//
// HTTPS certificates are generated automatically into ./certs (local CA +
// leaf certificate covering localhost, 127.0.0.1, ::1, the hostname and all
// current LAN IPv4 addresses) and regenerated when they expire or the LAN IP
// changes. WebXR requires a secure context, so headsets need the https URL.

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureCerts, getLanIPv4, getLocalDnsNames } from './src/cert-gen.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const HTTP_PORT = Number(process.env.PORT || 8080);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 8443);
// Default to the IPv6 wildcard, which accepts IPv4 connections too on
// dual-stack systems, so both http://localhost (::1) and LAN IPv4 work.
const DEFAULT_HOST = '::';
const CERT_DIR = process.env.CERT_DIR || path.join(__dirname, 'certs');

const wantHttps = !args.has('--no-https') && process.env.HTTPS !== '0';
const wantHttp = !args.has('--https-only') && process.env.HTTP !== '0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
};

// Shared state filled in by main().
const state = {
  httpsEnabled: false,
  httpsUrls: [],
  lanIPv4: [],
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function makeRequestHandler() {
  return (req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }

    // Small info endpoint used by the landing page to point HTTP visitors at
    // the HTTPS address.
    if (urlPath === '/api/info') {
      sendJson(res, 200, {
        app: 'SpaceBalls',
        httpPort: wantHttp ? HTTP_PORT : null,
        httpsPort: state.httpsEnabled ? HTTPS_PORT : null,
        httpsUrls: state.httpsUrls,
        lanAddresses: state.lanIPv4,
      });
      return;
    }

    if (urlPath === '/') urlPath = '/index.html';

    // Never serve private keys / certificates or dotfiles.
    const segments = urlPath.split('/').filter(Boolean);
    if (segments.some((s) => s.startsWith('.')) || segments[0] === 'certs') {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }

    const filePath = path.normalize(path.join(__dirname, urlPath));
    if (!filePath.startsWith(__dirname + path.sep) && filePath !== __dirname) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'Content-Length': stat.size,
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
  };
}

function listenOn(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

async function listen(server, port) {
  if (process.env.HOST) return listenOn(server, port, process.env.HOST);
  try {
    return await listenOn(server, port, DEFAULT_HOST);
  } catch (err) {
    // IPv6 unavailable on this machine: fall back to IPv4 wildcard.
    if (err && (err.code === 'EAFNOSUPPORT' || err.code === 'EADDRNOTAVAIL' || err.code === 'EINVAL')) {
      return listenOn(server, port, '0.0.0.0');
    }
    throw err;
  }
}

function portError(err, port) {
  if (err && err.code === 'EADDRINUSE') {
    return `port ${port} is already in use — stop the other process or set ${port === HTTPS_PORT ? 'HTTPS_PORT' : 'PORT'}`;
  }
  if (err && err.code === 'EACCES') {
    return `permission denied for port ${port} — use a port above 1024`;
  }
  return err && err.message ? err.message : String(err);
}

async function main() {
  if (!wantHttp && !wantHttps) {
    console.error('Nothing to start: both HTTP and HTTPS are disabled.');
    process.exitCode = 1;
    return;
  }

  const handler = makeRequestHandler();
  state.lanIPv4 = getLanIPv4();

  // ---------------------------------------------------------------- HTTPS ---
  if (wantHttps) {
    try {
      const info = ensureCerts({
        dir: CERT_DIR,
        dns: getLocalDnsNames(),
        ips: ['127.0.0.1', '::1', ...state.lanIPv4],
        log: (m) => console.log('  [cert] ' + m),
      });
      const creds = {
        key: fs.readFileSync(path.join(CERT_DIR, 'key.pem')),
        cert: fs.readFileSync(path.join(CERT_DIR, 'cert.pem')),
      };
      const httpsServer = https.createServer(creds, handler);
      await listen(httpsServer, HTTPS_PORT);
      state.httpsEnabled = true;
      state.httpsUrls = [
        ...state.lanIPv4.map((ip) => `https://${ip}:${HTTPS_PORT}`),
        `https://localhost:${HTTPS_PORT}`,
      ];
      state.certNotAfter = info.notAfter;
    } catch (err) {
      state.httpsEnabled = false;
      state.httpsUrls = [];
      console.error(`  [https] could not start HTTPS on port ${HTTPS_PORT}: ${portError(err, HTTPS_PORT)}`);
      console.error('  [https] continuing with HTTP only — WebXR will only work on http://localhost (adb reverse).');
      if (err && err.code !== 'EADDRINUSE' && err.code !== 'EACCES') {
        console.error(err && err.stack ? err.stack : err);
      }
    }
  }

  // ----------------------------------------------------------------- HTTP ---
  if (wantHttp) {
    try {
      const httpServer = http.createServer(handler);
      await listen(httpServer, HTTP_PORT);
    } catch (err) {
      console.error(`  [http] could not start HTTP on port ${HTTP_PORT}: ${portError(err, HTTP_PORT)}`);
      if (!state.httpsEnabled) {
        process.exitCode = 1;
        return;
      }
      console.error('  [http] continuing with HTTPS only.');
    }
  }

  // ---------------------------------------------------------------- banner ---
  console.log('\n  ================================================================');
  console.log('    SpaceBalls - local dev server');
  console.log('  ================================================================\n');

  if (wantHttp) {
    console.log(`  Desktop preview (this PC):   http://localhost:${HTTP_PORT}`);
  }

  if (state.httpsEnabled) {
    console.log('\n  Mixed reality (same Wi-Fi, HTTPS - required for WebXR):');
    if (state.lanIPv4.length > 0) {
      for (const ip of state.lanIPv4) console.log(`    https://${ip}:${HTTPS_PORT}`);
    } else {
      console.log('    (no LAN IPv4 address found - connect this PC to Wi-Fi/Ethernet)');
    }
    console.log(`    https://localhost:${HTTPS_PORT}    (this PC, or a headset with adb reverse tcp:${HTTPS_PORT} tcp:${HTTPS_PORT})`);
    console.log('\n  Certificate: self-signed local CA in ./certs');
    if (state.certNotAfter) {
      console.log(`    valid until ${new Date(state.certNotAfter).toDateString()}; re-issued automatically when your LAN IP changes`);
    }
    console.log('    On the headset, the first visit shows a certificate warning:');
    console.log('    tap "Advanced" then "Proceed" (normal for local dev). To silence it,');
    console.log('    install certs/ca.pem as a trusted CA on the device (see README).');
  } else if (wantHttps) {
    console.log('\n  HTTPS is not available right now.');
  } else {
    console.log('\n  HTTPS disabled (--no-https).');
  }

  console.log('\n  No Wi-Fi / certificate warning? Use USB instead (Quest):');
  console.log(`    adb reverse tcp:${HTTP_PORT} tcp:${HTTP_PORT}`);
  console.log(`    then open http://localhost:${HTTP_PORT} in the headset browser.\n`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
