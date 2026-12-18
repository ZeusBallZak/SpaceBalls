// HTTPS certificate generation tests: `node tests/cert.test.mjs`
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureCerts, getLanIPv4, getLocalDnsNames } from '../src/cert-gen.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spaceballs-cert-test-'));
let dirCounter = 0;
function freshDir() {
  return path.join(tmpRoot, 'certs-' + ++dirCounter);
}

function load(dir) {
  const ca = new crypto.X509Certificate(fs.readFileSync(path.join(dir, 'ca.pem')));
  const cert = new crypto.X509Certificate(fs.readFileSync(path.join(dir, 'cert.pem')));
  const keyPem = fs.readFileSync(path.join(dir, 'key.pem'), 'utf8');
  return { ca, cert, keyPem, key: crypto.createPrivateKey(keyPem) };
}

try {
  test('generates a valid local CA and leaf certificate with full SAN coverage', () => {
    const dir = freshDir();
    const dns = ['localhost', 'spaceballs-test.local'];
    const ips = ['127.0.0.1', '::1', '203.0.113.7', ...getLanIPv4()];
    const info = ensureCerts({ dir, dns, ips });

    assert.equal(info.reused, false);
    for (const f of ['ca.pem', 'cert.pem', 'key.pem', 'meta.json']) {
      assert.ok(fs.existsSync(path.join(dir, f)), `${f} should exist`);
    }

    const { ca, cert, key } = load(dir);
    assert.ok(ca.ca, 'CA certificate should be marked as a CA');
    assert.ok(cert.verify(ca.publicKey), 'leaf should be signed by the local CA');
    assert.ok(ca.verify(ca.publicKey), 'CA should be self-signed');
    assert.ok(cert.checkPrivateKey(key), 'private key should match the leaf certificate');
    assert.equal(cert.checkHost('localhost'), 'localhost');
    assert.equal(cert.checkHost('spaceballs-test.local'), 'spaceballs-test.local');
    assert.ok(cert.checkIP('127.0.0.1'));
    assert.ok(cert.checkIP('::1'));
    assert.ok(cert.checkIP('203.0.113.7'));
    for (const ip of getLanIPv4()) assert.ok(cert.checkIP(ip), `LAN IP ${ip} should be covered`);
    assert.ok(cert.subjectAltName.includes('DNS:localhost'));
    assert.ok(cert.subjectAltName.includes('IP Address:203.0.113.7'));

    // Extended key usage on the leaf must contain serverAuth (1.3.6.1.5.5.7.3.1).
    // (Node 18 exposes parsed EKUs through X509Certificate.keyUsage.)
    assert.ok(
      Array.isArray(cert.keyUsage) && cert.keyUsage.includes('1.3.6.1.5.5.7.3.1'),
      'leaf should carry the serverAuth extended key usage'
    );
    assert.ok(cert.issuer.includes('SpaceBalls Local Dev CA'));
    assert.ok(cert.subject.includes('SpaceBalls Local Server'));

    // Validity: ~397 days for the leaf (browser/Apple limit), CA longer.
    const days = (Date.parse(cert.validTo) - Date.parse(cert.validFrom)) / 86400000;
    assert.ok(days > 396 && days < 399, `leaf validity ${days} days`);
    const caDays = (Date.parse(ca.validTo) - Date.parse(ca.validFrom)) / 86400000;
    assert.ok(caDays > 1000, `CA validity ${caDays} days`);

    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    assert.deepEqual(meta.dns, dns);
    assert.deepEqual(meta.ips, ips);
  });

  test('reuses the existing certificate when nothing changed', () => {
    const dir = freshDir();
    const args = { dir, dns: getLocalDnsNames(), ips: ['127.0.0.1', '::1', ...getLanIPv4()] };
    const first = ensureCerts(args);
    const before = fs.readFileSync(path.join(dir, 'cert.pem'), 'utf8');
    const second = ensureCerts(args);
    const after = fs.readFileSync(path.join(dir, 'cert.pem'), 'utf8');
    assert.equal(first.reused, false);
    assert.equal(second.reused, true);
    assert.equal(before, after);
  });

  test('regenerates when the machine gets a new address', () => {
    const dir = freshDir();
    const base = ['127.0.0.1', '::1'];
    ensureCerts({ dir, dns: ['localhost'], ips: [...base, '198.51.100.10'] });
    const oldCert = load(dir).cert;
    const info = ensureCerts({ dir, dns: ['localhost'], ips: [...base, '198.51.100.10', '198.51.100.11'] });
    assert.equal(info.reused, false);
    assert.match(info.reason, /198\.51\.100\.11/);
    const newCert = load(dir).cert;
    assert.ok(newCert.checkIP('198.51.100.11'));
    assert.notEqual(oldCert.fingerprint256, newCert.fingerprint256);
    // New leaf is still validly chained to the freshly written CA.
    const { ca } = load(dir);
    assert.ok(newCert.verify(ca.publicKey));
  });

  test('regenerates when forced or when files are damaged', () => {
    const dir = freshDir();
    const args = { dir, dns: ['localhost'], ips: ['127.0.0.1'] };
    const first = ensureCerts(args);
    assert.equal(first.reused, false);

    const forced = ensureCerts({ ...args, force: true });
    assert.equal(forced.reused, false);

    fs.writeFileSync(path.join(dir, 'key.pem'), 'not a key');
    const repaired = ensureCerts(args);
    assert.equal(repaired.reused, false);
    assert.ok(load(dir).cert.checkPrivateKey(load(dir).key));

    fs.rmSync(path.join(dir, 'cert.pem'));
    const recreated = ensureCerts(args);
    assert.equal(recreated.reused, false);
    assert.match(recreated.reason, /missing/);
  });

  test('generateLeaf with default args covers localhost and every LAN IPv4', () => {
    const dir = freshDir();
    const info = ensureCerts({ dir });
    const { cert } = load(dir);
    assert.equal(cert.checkHost('localhost'), 'localhost');
    assert.ok(cert.checkIP('127.0.0.1'));
    for (const ip of getLanIPv4()) assert.ok(cert.checkIP(ip), `expected ${ip} in SAN`);
    for (const d of getLocalDnsNames()) assert.ok(info.dns.includes(d));
  });
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

console.log(`\n${passed} certificate tests passed.`);
