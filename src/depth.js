// Depth sensing + real-world occlusion.
//
// WebXR Depth Sensing gives us a depth map of the real room for each XRView.
// Before drawing virtual objects we run a full-screen "occlusion pre-pass"
// that converts the depth map into the view's projection and writes it to the
// framebuffer's depth buffer (colour writes off). Virtual objects drawn
// afterwards with normal depth testing are therefore hidden behind real walls,
// furniture and hands.
//
// Supported paths:
//   * gpu-optimized + luminance-alpha  -> opaque 2D texture, packed RA channels
//   * gpu-optimized + float32          -> opaque R32F texture
//   * gpu-optimized + texture-array    -> layered variants of the above
//   * cpu-optimized + any 16-bit or f32-> packed into our own RGBA8 texture

import { createProgram } from './gl.js';
import { DEPTH_VS_SRC, depthFragSource } from './shaders.js';

const PACK_METERS = 16.0;

function toTyped(data, Ctor, len) {
  if (data instanceof Ctor) return data;
  if (ArrayBuffer.isView(data)) {
    return new Ctor(data.buffer, data.byteOffset, len);
  }
  return new Ctor(data, 0, len);
}

// Returns a function readRaw(pixelIndex) for CPU depth data.
export function makeRawReader(info, format) {
  const len = info.width * info.height;
  if (format === 'float32') {
    const a = toTyped(info.data, Float32Array, len);
    return (i) => a[i];
  }
  const a = toTyped(info.data, Uint16Array, len);
  return (i) => a[i];
}

export class DepthSystem {
  constructor(gl) {
    this.gl = gl;
    this.enabled = false;
    this.usage = null;
    this.format = null;
    this.binding = null;
    this.programs = new Map();
    this.emptyVao = gl.createVertexArray();
    this.tex = null;
    this.texW = 0;
    this.texH = 0;
    this.pack = null;
    this.framesOk = 0;
    this.framesMissed = 0;
    this.lastError = null;
  }

  // Inspect the session's negotiated depth configuration.
  attachSession(session) {
    const gl = this.gl;
    this.enabled = false;
    let usage = null;
    let format = null;
    try {
      usage = session.depthUsage;
      format = session.depthDataFormat;
    } catch (_) {
      return false; // depth-sensing feature not enabled
    }
    if (!usage || !format) return false;

    // GPU unsigned-short (R16UI) would need a usampler2D variant we don't
    // compile; CPU unsigned-short works through the 16-bit packing path.
    if (format !== 'luminance-alpha' && format !== 'float32') {
      if (!(format === 'unsigned-short' && usage === 'cpu-optimized')) return false;
    }

    this.usage = usage;
    this.format = format;

    if (usage === 'gpu-optimized') {
      try {
        this.binding = new XRWebGLBinding(session, gl);
      } catch (e) {
        this.lastError = e;
        this.binding = null;
        return false;
      }
      if (!this.binding) return false;
    }
    this.enabled = true;

    // Pre-compile the shader variants we will need so the first frames don't
    // hitch while shaders compile mid-session.
    if (usage === 'cpu-optimized') {
      this.getProgram(false, false);
    } else if (format === 'float32') {
      this.getProgram(false, true);
      this.getProgram(true, true);
    } else {
      this.getProgram(false, false);
      this.getProgram(true, false);
    }
    return true;
  }

  getProgram(isArray, isFloat) {
    const key = (isArray ? 'a' : 't') + (isFloat ? 'f' : 'l');
    if (this.programs.has(key)) return this.programs.get(key);
    let prog = null;
    try {
      prog = createProgram(
        this.gl,
        DEPTH_VS_SRC,
        depthFragSource(isArray, isFloat),
        `occlusion-${key}`
      );
      prog.use();
      prog._uDepthTex = prog.u('uDepthTex');
      prog._uUvTransform = prog.u('uUvTransform');
      prog._uProj = prog.u('uProj');
      prog._uRawToMeters = prog.u('uRawToMeters');
      prog._uLayer = prog.u('uLayer');
    } catch (e) {
      this.lastError = e;
      prog = null;
    }
    this.programs.set(key, prog);
    return prog;
  }

  // Fetch depth information for a view inside the XR frame callback.
  acquire(frame, view) {
    if (!this.enabled) return null;
    try {
      if (this.usage === 'cpu-optimized') {
        const info = frame.getDepthInformation(view);
        return info ? { kind: 'cpu', info } : null;
      }
      const info = this.binding.getDepthInformation(view);
      return info ? { kind: 'gpu', info } : null;
    } catch (e) {
      this.lastError = e;
      return null;
    }
  }

  packCpu(info) {
    const gl = this.gl;
    const w = info.width | 0;
    const h = info.height | 0;
    const len = w * h;
    if (len < 1) return null;
    if (!this.pack || this.pack.length !== len * 4) {
      this.pack = new Uint8Array(len * 4);
    }
    const out = this.pack;
    let rawToMeters = info.rawValueToMeters;

    if (this.format === 'float32') {
      const src = toTyped(info.data, Float32Array, len);
      const srcToMeters = info.rawValueToMeters;
      const scale = (srcToMeters / PACK_METERS) * 65535;
      for (let i = 0, j = 0; i < len; i++, j += 4) {
        let v = src[i] * scale;
        if (!(v > 0)) v = 0;
        else if (v > 65535) v = 65535;
        const q = v | 0;
        out[j] = q & 255;
        out[j + 3] = q >> 8;
      }
      rawToMeters = PACK_METERS / 65535;
    } else {
      // luminance-alpha and unsigned-short are both 16-bit raw values;
      // store low byte in R (luminance) and high byte in A (alpha).
      const src = toTyped(info.data, Uint16Array, len);
      for (let i = 0, j = 0; i < len; i++, j += 4) {
        const v = src[i];
        out[j] = v & 255;
        out[j + 3] = v >> 8;
      }
    }

    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
    }

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (w !== this.texW || h !== this.texH) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
      this.texW = w;
      this.texH = h;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    }
    return { tex: this.tex, rawToMeters };
  }

  // Depth pre-pass for a single view. Assumes viewport is already set and the
  // depth buffer has been cleared. Returns true if occlusion was written.
  renderOcclusion(entry, view) {
    if (!this.enabled || !entry) return false;
    const gl = this.gl;
    const info = entry.info;

    let tex;
    let mode;
    let rawToMeters;
    let isArray = false;
    let layer = 0;

    if (entry.kind === 'cpu') {
      const packed = this.packCpu(info);
      if (!packed) return false;
      tex = packed.tex;
      mode = 0;
      rawToMeters = packed.rawToMeters;
    } else {
      tex = info.texture;
      mode = this.format === 'float32' ? 1 : 0;
      rawToMeters = info.rawValueToMeters;
      isArray = info.textureType === 'texture-array';
      layer = info.imageIndex || 0;
    }

    const prog = this.getProgram(isArray, mode === 1);
    if (!prog) return false;

    prog.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(isArray ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex);
    gl.uniform1i(prog._uDepthTex, 0);
    gl.uniformMatrix4fv(prog._uUvTransform, false, info.normDepthBufferFromNormView.matrix);
    gl.uniformMatrix4fv(prog._uProj, false, view.projectionMatrix);
    gl.uniform1f(prog._uRawToMeters, rawToMeters);
    gl.uniform1f(prog._uLayer, layer);

    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST);
    gl.colorMask(false, false, false, false);
    try {
      gl.depthFunc(gl.ALWAYS);
      gl.depthMask(true);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } finally {
      // Always restore render state, even if the driver rejected the draw.
      gl.bindVertexArray(null);
      gl.colorMask(true, true, true, true);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
    }
    this.framesOk++;
    return true;
  }
}
