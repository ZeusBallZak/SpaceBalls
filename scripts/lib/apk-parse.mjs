// Parsers for Android build-tools `aapt dump xmltree` and
// `aapt dump --values resources` output, used by scripts/check-apk.mjs.
// Kept dependency-free so the APK parser can be unit-tested without an SDK.

export function parseAttrValue(text) {
  let str = null, ref = null, num = null;
  const q = text.match(/^"((?:[^"\\]|\\.)*)"/);
  if (q) str = q[1].replace(/\\(.)/g, '$1');
  const refM = text.match(/@0x([0-9a-fA-F]+)/) || text.match(/\(type 0x01\)\s*0x([0-9a-fA-F]+)/);
  if (refM) ref = '0x' + refM[1].toLowerCase();
  const hexM = text.match(/\(type 0x[0-9a-fA-F]+\)\s*(0x[0-9a-fA-F]+)/);
  if (hexM) num = BigInt(hexM[1]);
  const raw = text.match(/\(Raw:\s*"((?:[^"\\]|\\.)*)"\)/);
  if (str === null && raw) str = raw[1].replace(/\\(.)/g, '$1');
  return { raw: text, str, ref, num };
}

export function parseTree(text) {
  const root = { name: '', attrs: {}, children: [], parent: null, indent: -1 };
  const stack = [root];
  for (const line of String(text || '').split(/\r?\n/)) {
    const em = line.match(/^(\s*)E:\s*([^\s(]+)/);
    if (em) {
      const indent = em[1].length;
      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
      const node = { name: em[2], attrs: {}, children: [], parent: stack[stack.length - 1], indent };
      stack[stack.length - 1].children.push(node);
      stack.push(node);
      continue;
    }
    const am = line.match(/^(\s*)A:\s*(.+)$/);
    if (am && stack.length > 1) {
      const body = am[2];
      const p = body.indexOf('(');
      let key = p >= 0 ? body.slice(0, p) : body;
      const colon = key.lastIndexOf(':');
      if (colon >= 0) key = key.slice(colon + 1);
      key = key.trim();
      const close = p >= 0 ? body.indexOf(')', p) : -1;
      const valueText = close >= 0 ? body.slice(close + 1).replace(/^\s*=\s*/, '') : '';
      stack[stack.length - 1].attrs[key] = parseAttrValue(valueText);
    }
  }
  return root;
}

export function parseResources(text) {
  const lines = String(text || '').split(/\r?\n/);
  const map = new Map();
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*resource\s+(0x[0-9a-fA-F]+)\s+(.*)$/);
    if (!m) continue;
    const id = m[1].toLowerCase();
    const rest = m[2];
    const afterPkg = rest.indexOf(':');
    const body = afterPkg >= 0 ? rest.slice(afterPkg + 1) : rest;
    const nameM = body.match(/^([^:]+):/);
    const name = nameM ? nameM[1].trim() : '';
    const typeM = body.match(/\bt=0x([0-9a-fA-F]+)/);
    const type = typeM ? parseInt(typeM[1], 16) : -1;
    let q = body.match(/"((?:[^"\\]|\\.)*)"/);
    // Build-tools >= 30 print string values on the following line:
    //   resource 0x7f... pkg:string/name: t=0x03 d=... (s=... r=0x00)
    //     (string8) "value"
    if (!q && type === 0x03) {
      for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
        if (/^\s*(?:resource|spec resource|config)\b/.test(lines[j])) break;
        const q2 = lines[j].match(/"((?:[^"\\]|\\.)*)"/);
        if (q2) { q = q2; break; }
      }
    }
    map.set(id, { name, type, str: type === 0x03 && q ? q[1].replace(/\\(.)/g, '$1') : null, raw: body });
  }
  return map;
}
