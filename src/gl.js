// Tiny WebGL2 program helper.

function compileShader(gl, type, source, label) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'unknown error';
    gl.deleteShader(shader);
    const readable = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
    throw new Error(`[${label}] ${readable} shader compile failed:\n${log}`);
  }
  return shader;
}

function wrapProgram(gl, program) {
  const uniformCache = new Map();
  return {
    program,
    use() {
      gl.useProgram(program);
    },
    u(name) {
      if (!uniformCache.has(name)) {
        uniformCache.set(name, gl.getUniformLocation(program, name));
      }
      return uniformCache.get(name);
    },
  };
}

export function createProgram(gl, vsSource, fsSource, label = 'program') {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, label);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, label);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || 'unknown error';
    gl.deleteProgram(program);
    throw new Error(`[${label}] program link failed:\n${log}`);
  }
  return wrapProgram(gl, program);
}

// Non-blocking program build. When the browser supports
// KHR_parallel_shader_compile the driver compiles/links the program on worker
// threads and `poll()` checks completion without stalling the main thread.
// Without the extension the program is built synchronously and `poll()` is
// immediately complete.
//
// Returns a handle: { done, program, error, poll() }.
//   - poll() returns false while the driver is still working, true once done
//     (after which `program` is set or `error` holds the failure).
export function createProgramAsync(gl, vsSource, fsSource, label = 'program') {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (!parallel) {
    try {
      return { done: true, program: createProgram(gl, vsSource, fsSource, label), error: null, poll: () => true };
    } catch (err) {
      return { done: true, program: null, error: err, poll: () => true };
    }
  }
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, vsSource);
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fsSource);
  gl.compileShader(fs);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  const handle = {
    label,
    done: false,
    program: null,
    error: null,
    poll() {
      if (handle.done) return true;
      let complete = false;
      try {
        complete = gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) === true;
      } catch (_) {
        complete = true;
      }
      if (!complete) return false;
      handle.done = true;
      try {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const vlog = gl.getShaderInfoLog(vs);
          const flog = gl.getShaderInfoLog(fs);
          const plog = gl.getProgramInfoLog(program);
          const log = [vlog, flog, plog].filter(Boolean).join('\n') || 'unknown error';
          gl.deleteProgram(program);
          throw new Error(`[${label}] shader compile/link failed:\n${log}`);
        }
        handle.program = wrapProgram(gl, program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      } catch (err) {
        handle.error = err;
      }
      return true;
    },
  };
  return handle;
}

export function createBuffer(gl, target, data, usage = gl.STATIC_DRAW) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(target, buffer);
  gl.bufferData(target, data, usage);
  return buffer;
}
