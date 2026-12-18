// Zero-dependency local HTTPS certificates for SpaceBalls (Node >= 18).
//
// WebXR only runs in a secure context. `http://localhost` counts as secure,
// but a headset opening the dev server over Wi-Fi needs HTTPS. This module
// generates a small local certificate authority plus a leaf certificate whose
// subjectAltName covers localhost, 127.0.0.1, ::1, the machine hostname and
// every current LAN IPv4 address. Certificates are cached in ./certs and
// regenerated automatically when they expire or the LAN address changes.
//
// CLI:  node src/cert-gen.js [--force]

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CERTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'certs');

const LEAF_DAYS = 397;
const CA_DAYS = 5 * 365;
const RENEW_BEFORE_MS = 7 * 24 * 3600 * 1000;

// ------------------------------------------------------------ OIDs / ASN.1 ---

const OID = {
  CN: '2.5.4.3',
  O: '2.5.4.10',
  SHA256_RSA: '1.2.840.113549.1.1.11',
  BASIC_CONSTRAINTS: '2.5.29.19',
  KEY_USAGE: '2.5.29.15',
  EXT_KEY_USAGE: '2.5.29.37',
  SERVER_AUTH: '1.3.6.1.5.5.7.3.1',
  SAN: '2.5.29.17',
  SKI: '2.5.29.14',
  AKI: '2.5.29.35',
};

function derLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  let v = n;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

// Tag-Length-Value. Tag is a single byte; chunks are concatenated.
function tlv(tag, ...chunks) {
  const parts = chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c)));
  const content = parts.length === 1 ? parts[0] : Buffer.concat(parts);
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
}

const seq = (...parts) => tlv(0x30, ...parts);
const setOf = (...parts) => tlv(0x31, ...parts);
const NULL_DER = Buffer.from([0x05, 0x00]);
const boolDer = (v) => Buffer.from([0x01, 0x01, v ? 0xff : 0x00]);
const utf8Der = (s) => tlv(0x0c, Buffer.from(s, 'utf8'));

function positiveIntBytes(buf) {
  let i = 0;
  while (i < buf.length - 1 && buf[i] === 0) i++;
  let b = buf.subarray(i);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return b;
}

function intDer(n) {
  const bytes = [];
  let v = n;
  if (v === 0) bytes.push(0);
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return tlv(0x02, positiveIntBytes(Buffer.from(bytes)));
}

function oidDer(dotted) {
  const parts = dotted.split('.').map(Number);
  const out = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i];
    const stack = [v & 0x7f];
    v = Math.floor(v / 128);
    while (v > 0) {
      stack.unshift((v & 0x7f) | 0x80);
      v = Math.floor(v / 128);
    }
    out.push(...stack);
  }
  return tlv(0x06, Buffer.from(out));
}

function nameDer(commonName, org = 'SpaceBalls Dev') {
  return seq(
    setOf(seq(oidDer(OID.O), utf8Der(org))),
    setOf(seq(oidDer(OID.CN), utf8Der(commonName)))
  );
}

function utcTimeDer(date) {
  const p = (n) => String(n).padStart(2, '0');
  const s =
    p(date.getUTCFullYear() % 100) +
    p(date.getUTCMonth() + 1) +
    p(date.getUTCDate()) +
    p(date.getUTCHours()) +
    p(date.getUTCMinutes()) +
    p(date.getUTCSeconds()) +
    'Z';
  return tlv(0x17, Buffer.from(s, 'ascii'));
}

function extension(oid, critical, valueDer) {
  const parts = [oidDer(oid)];
  if (critical) parts.push(boolDer(true));
  parts.push(tlv(0x04, valueDer));
  return seq(...parts);
}

function ipToBytes(ip) {
  if (ip === '::1') return Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    return Buffer.from(parts);
  }
  return null;
}

// Builds a signed X.509 v3 certificate. Returns { der, ski }.
function buildCert({
  commonName,
  issuerCommonName,
  publicKeyDer,
  signKey,
  isCA,
  sans,
  issuerKeyId,
  notBefore,
  notAfter,
}) {
  const alg = seq(oidDer(OID.SHA256_RSA), NULL_DER);
  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f;
  if (serial.every((b) => b === 0)) serial[serial.length - 1] = 1;

  const ski = crypto.createHash('sha1').update(publicKeyDer).digest();
  const exts = [];

  if (isCA) {
    exts.push(extension(OID.BASIC_CONSTRAINTS, true, seq(boolDer(true))));
    // keyUsage: keyCertSign | cRLSign
    exts.push(extension(OID.KEY_USAGE, true, tlv(0x03, Buffer.from([0x01, 0x06]))));
  } else {
    exts.push(extension(OID.BASIC_CONSTRAINTS, true, seq()));
    // keyUsage: digitalSignature | keyEncipherment
    exts.push(extension(OID.KEY_USAGE, true, tlv(0x03, Buffer.from([0x05, 0xa0]))));
    exts.push(extension(OID.EXT_KEY_USAGE, false, seq(oidDer(OID.SERVER_AUTH))));

    const names = [];
    for (const d of sans.dns) names.push(tlv(0x82, Buffer.from(d, 'ascii')));
    for (const ip of sans.ips) {
      const bytes = ipToBytes(ip);
      if (bytes) names.push(tlv(0x87, bytes));
    }
    exts.push(extension(OID.SAN, false, seq(...names)));
  }

  exts.push(extension(OID.SKI, false, tlv(0x04, ski)));
  if (!isCA && issuerKeyId) {
    exts.push(extension(OID.AKI, false, seq(tlv(0x80, issuerKeyId))));
  }

  const tbs = seq(
    tlv(0xa0, intDer(2)), // version v3
    tlv(0x02, positiveIntBytes(serial)),
    alg,
    nameDer(issuerCommonName),
    seq(utcTimeDer(notBefore), utcTimeDer(notAfter)),
    nameDer(commonName),
    publicKeyDer,
    tlv(0xa3, seq(...exts)) // [3] EXPLICIT Extensions
  );

  const signature = crypto.sign('sha256', tbs, signKey);
  const der = seq(tbs, alg, tlv(0x03, Buffer.from([0x00]), signature));
  return { der, ski };
}

function toPem(der) {
  const b64 = der.toString('base64');
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN CERTIFICATE-----\n${lines.join('\n')}\n-----END CERTIFICATE-----\n`;
}

// --------------------------------------------------------------- addresses ---

export function getLanIPv4() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal && !out.includes(net.address)) {
        out.push(net.address);
      }
    }
  }
  return out;
}

export function getLocalDnsNames() {
  const names = ['localhost'];
  const host = os.hostname();
  if (host && /^[A-Za-z0-9.-]+$/.test(host)) {
    const lower = host.toLowerCase();
    if (!names.includes(lower)) names.push(lower);
    if (!lower.includes('.')) {
      const mdns = lower + '.local';
      if (!names.includes(mdns)) names.push(mdns);
    }
  }
  return names;
}

// -------------------------------------------------------------- generation ---

export function certPaths(dir = CERTS_DIR) {
  return {
    dir,
    ca: path.join(dir, 'ca.pem'),
    cert: path.join(dir, 'cert.pem'),
    key: path.join(dir, 'key.pem'),
    meta: path.join(dir, 'meta.json'),
  };
}

// Ensures a valid certificate pair exists in `dir`, (re)generating it when
// missing, expiring soon, or not covering the current hostnames / IPs.
export function ensureCerts({ dir = CERTS_DIR, dns, ips, force = false, log = () => {} } = {}) {
  const lanIPv4 = getLanIPv4();
  const dnsList = Array.from(new Set(dns && dns.length ? dns : getLocalDnsNames()));
  const ipList = Array.from(new Set(ips && ips.length ? ips : ['127.0.0.1', '::1', ...lanIPv4]));
  const p = certPaths(dir);

  let reason = force ? 'forced regeneration' : null;

  if (!reason) {
    try {
      if (!fs.existsSync(p.ca) || !fs.existsSync(p.cert) || !fs.existsSync(p.key)) {
        throw new Error('certificate files are missing');
      }
      const caPem = fs.readFileSync(p.ca, 'utf8');
      const certPem = fs.readFileSync(p.cert, 'utf8');
      const keyPem = fs.readFileSync(p.key, 'utf8');
      const ca = new crypto.X509Certificate(caPem);
      const cert = new crypto.X509Certificate(certPem);
      const keyObj = crypto.createPrivateKey(keyPem);

      if (!cert.checkPrivateKey(keyObj)) throw new Error('private key does not match certificate');
      if (!ca.verify(ca.publicKey)) throw new Error('local CA is not self-signed');
      if (!cert.verify(ca.publicKey)) throw new Error('certificate is not signed by the local CA');
      if (Date.parse(cert.validTo) - Date.now() < RENEW_BEFORE_MS) {
        throw new Error('certificate expires soon');
      }
      for (const d of dnsList) {
        if (!cert.checkHost(d)) throw new Error(`certificate does not cover host "${d}"`);
      }
      for (const ip of ipList) {
        if (!cert.checkIP(ip)) throw new Error(`certificate does not cover address ${ip}`);
      }

      log(`reusing existing certificate in ${dir}`);
      return {
        dir,
        reused: true,
        reason: 'existing certificate is valid',
        notAfter: cert.validTo,
        dns: dnsList,
        ips: ipList,
        lanIPv4,
        ...p,
      };
    } catch (err) {
      reason = err && err.message ? err.message : String(err);
    }
  }

  // ---- generate a fresh CA + leaf
  const now = Date.now();
  const notBefore = new Date(now - 24 * 3600 * 1000);
  const notAfter = new Date(now + LEAF_DAYS * 24 * 3600 * 1000);
  const caNotAfter = new Date(now + CA_DAYS * 24 * 3600 * 1000);

  const caKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const leafKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const caPublicDer = caKeys.publicKey.export({ type: 'spki', format: 'der' });
  const leafPublicDer = leafKeys.publicKey.export({ type: 'spki', format: 'der' });

  const caName = 'SpaceBalls Local Dev CA';
  const ca = buildCert({
    commonName: caName,
    issuerCommonName: caName,
    publicKeyDer: caPublicDer,
    signKey: caKeys.privateKey,
    isCA: true,
    sans: null,
    issuerKeyId: null,
    notBefore,
    notAfter: caNotAfter,
  });

  const leaf = buildCert({
    commonName: 'SpaceBalls Local Server',
    issuerCommonName: caName,
    publicKeyDer: leafPublicDer,
    signKey: caKeys.privateKey,
    isCA: false,
    sans: { dns: dnsList, ips: ipList },
    issuerKeyId: ca.ski,
    notBefore,
    notAfter,
  });

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(p.ca, toPem(ca.der));
  fs.writeFileSync(p.cert, toPem(leaf.der));
  fs.writeFileSync(
    p.key,
    leafKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    { mode: 0o600 }
  );
  try {
    fs.chmodSync(p.key, 0o600);
  } catch (_) {
    /* not supported on every platform */
  }
  const meta = {
    generatedAt: new Date(now).toISOString(),
    notAfter: notAfter.toISOString(),
    dns: dnsList,
    ips: ipList,
  };
  fs.writeFileSync(p.meta, JSON.stringify(meta, null, 2) + '\n');

  log(`created new local certificate (${reason}) in ${dir}`);
  return {
    dir,
    reused: false,
    reason,
    notAfter: notAfter.toISOString(),
    dns: dnsList,
    ips: ipList,
    lanIPv4,
    ...p,
  };
}

// --------------------------------------------------------------------- CLI ---

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const force = process.argv.includes('--force');
  try {
    const info = ensureCerts({ dir: CERTS_DIR, force, log: (m) => console.log('  [cert] ' + m) });
    console.log('\n  SpaceBalls local HTTPS certificate');
    console.log('  -----------------------------------');
    console.log('  Status:    ' + (info.reused ? 'reused existing' : 'generated new'));
    console.log('  Directory: ' + info.dir);
    console.log('  CA cert:   ' + info.ca + '  (install as trusted CA to silence warnings)');
    console.log('  Leaf cert: ' + info.cert);
    console.log('  Key:       ' + info.key + '  (keep private)');
    console.log('  Expires:   ' + info.notAfter);
    console.log('  Covers:    DNS ' + info.dns.join(', '));
    console.log('             IP  ' + info.ips.join(', '));
  } catch (err) {
    console.error('Failed to generate certificates: ' + (err && err.stack ? err.stack : err));
    process.exitCode = 1;
  }
}
