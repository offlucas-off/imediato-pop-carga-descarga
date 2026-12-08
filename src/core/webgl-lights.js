/**
 * Camada WebGL dedicada EXCLUSIVAMENTE aos 3 emissores de luz do POP:
 *  1) dock_traffic_light (luz do semáforo de doca — vermelho/verde)
 *  2) truck_headlights   (faróis do cavalo mecânico)
 *  3) forklift_beacon    (giroflex âmbar da empilhadeira)
 *
 * Respeita prefers-reduced-motion (estático quando ativo) e usa fallback silencioso
 * caso o ambiente não disponha de contexto WebGL.
 */

const ALLOWED_EMITTERS = new Set(['dock_traffic_light', 'truck_headlights', 'forklift_beacon']);

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_reduced;
uniform int u_count;
uniform vec4 u_posRadius[8];   // xy = pixel coords, z = radius px, w = kind (0=traffic, 1=headlight, 2=beacon)
uniform vec4 u_colorAlpha[8];  // rgb = 0..1, a = intensity

void main() {
  vec2 px = vec2(v_uv.x * u_resolution.x, (1.0 - v_uv.y) * u_resolution.y);
  vec3 accum = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < 8; i++) {
    if (i >= u_count) break;
    vec2 center = u_posRadius[i].xy;
    float radius = max(4.0, u_posRadius[i].z);
    float kind = u_posRadius[i].w;
    vec3 col = u_colorAlpha[i].rgb;
    float inten = u_colorAlpha[i].a;

    vec2 d = px - center;
    float dist = length(d);

    float glow = exp(- (dist * dist) / (radius * radius * 0.36));
    float core = exp(- (dist * dist) / (radius * radius * 0.035));

    if (kind > 0.5 && kind < 1.5) {
      // Headlight cone projecting toward bottom-left (-x, +y in screen)
      vec2 dir = normalize(vec2(-0.866, 0.5));
      float proj = dot(d, dir);
      float perp = abs(d.x * (-dir.y) + d.y * dir.x);
      float cone = 0.0;
      if (proj > 0.0 && proj < radius * 2.4) {
        float spread = 8.0 + proj * 0.34;
        cone = exp(-(perp * perp) / (spread * spread)) * (1.0 - proj / (radius * 2.4));
      }
      float pulse = u_reduced > 0.5 ? 1.0 : (0.94 + 0.06 * sin(u_time * 2.2));
      float val = (glow * 0.55 + core * 0.75 + cone * 0.55) * inten * pulse;
      accum += col * val;
      alpha = max(alpha, val * 0.85);
    } else if (kind >= 1.5) {
      // Forklift rotating amber beacon
      float ang = atan(d.y, d.x);
      float spin = u_reduced > 0.5 ? 0.65 : (0.55 + 0.45 * pow(max(0.0, cos(ang - u_time * 3.8)), 3.0));
      float sweep = exp(- (dist * dist) / (radius * radius * 0.65)) * spin;
      float val = (core * 0.85 + glow * 0.42 + sweep * 0.65) * inten;
      accum += col * val;
      alpha = max(alpha, val * 0.88);
    } else {
      // Dock traffic light halo
      float pulse = u_reduced > 0.5 ? 1.0 : (0.86 + 0.14 * sin(u_time * 2.6));
      float val = (core * 0.9 + glow * 0.62) * inten * pulse;
      accum += col * val;
      alpha = max(alpha, val * 0.9);
    }
  }

  gl_FragColor = vec4(min(accum, vec3(1.0)), clamp(alpha, 0.0, 0.88));
}
`;

export function createWebGLLightLayer(canvas, viewBoxWidth = 1200, viewBoxHeight = 680) {
  if (!canvas) return { setLights() {}, destroy() {} };

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
  let lights = [];
  let reducedMotion = false;
  let rafId = null;
  let startTime = performance.now();

  if (!gl) {
    // Fallback silencioso sem erro
    return {
      setLights(nextLights, reduced) {
        lights = (nextLights || []).filter((l) => ALLOWED_EMITTERS.has(l.kind));
        reducedMotion = !!reduced;
      },
      destroy() {}
    };
  }

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const locPos = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uReduced = gl.getUniformLocation(program, 'u_reduced');
  const uCount = gl.getUniformLocation(program, 'u_count');
  const uPosRadius = gl.getUniformLocation(program, 'u_posRadius');
  const uColorAlpha = gl.getUniformLocation(program, 'u_colorAlpha');

  function kindToCode(kind) {
    if (kind === 'truck_headlights') return 1.0;
    if (kind === 'forklift_beacon') return 2.0;
    return 0.0;
  }

  function renderFrame(now) {
    const w = canvas.width;
    const h = canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (lights.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const scaleX = w / viewBoxWidth;
      const scaleY = h / viewBoxHeight;
      const posArr = new Float32Array(8 * 4);
      const colArr = new Float32Array(8 * 4);
      const count = Math.min(8, lights.length);

      for (let i = 0; i < count; i++) {
        const l = lights[i];
        posArr[i * 4 + 0] = l.x * scaleX;
        posArr[i * 4 + 1] = l.y * scaleY;
        posArr[i * 4 + 2] = (l.radius || 32) * scaleX;
        posArr[i * 4 + 3] = kindToCode(l.kind);

        colArr[i * 4 + 0] = l.rgb[0];
        colArr[i * 4 + 1] = l.rgb[1];
        colArr[i * 4 + 2] = l.rgb[2];
        colArr[i * 4 + 3] = l.alpha ?? 0.9;
      }

      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, (now - startTime) * 0.001);
      gl.uniform1f(uReduced, reducedMotion ? 1.0 : 0.0);
      gl.uniform1i(uCount, count);
      gl.uniform4fv(uPosRadius, posArr);
      gl.uniform4fv(uColorAlpha, colArr);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    if (!reducedMotion && lights.length > 0) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  }

  return {
    setLights(nextLights, reduced) {
      lights = (nextLights || []).filter((l) => ALLOWED_EMITTERS.has(l.kind));
      reducedMotion = !!reduced;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      renderFrame(performance.now());
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
    }
  };
}
