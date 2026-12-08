import { getParticlePixelRatio, type Particle } from "./particles";

export type ParticleDrawOptions = {
  scrollX: number;
  scrollY: number;
  baseRadius: number;
  color: string;
};

type ParticleRenderer = {
  resize: (cssWidth: number, cssHeight: number) => void;
  draw: (particles: Particle[], options: ParticleDrawOptions) => void;
  dispose: () => void;
};

const VERTEX_SHADER = `
precision highp float;

attribute vec2 aPosition;
attribute float aSize;
attribute float aAlpha;

uniform vec2 uResolution;
uniform vec2 uFramebufferSize;
uniform float uPixelRatio;

varying mediump float vAlpha;
varying mediump float vRadius;
#ifdef GL_FRAGMENT_PRECISION_HIGH
varying highp vec2 vCenter;
#else
varying mediump vec2 vCenter;
#endif

void main() {
  vec2 position = aPosition / uResolution;
  position.y = 1.0 - position.y;
  gl_Position = vec4(position * 2.0 - 1.0, 0.0, 1.0);
  vCenter = position * uFramebufferSize;
  vRadius = aSize * uPixelRatio;
  // Leave room for the soft edge and for WebGL's point rasterization.
  gl_PointSize = ceil(vRadius * 2.0 + 2.0);

  vAlpha = aAlpha;
}
`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
varying highp vec2 vCenter;
#else
precision mediump float;
varying mediump vec2 vCenter;
#endif

uniform mediump vec3 uColor;
varying mediump float vAlpha;
varying mediump float vRadius;

void main() {
  // Use the subpixel center and smooth the circle over one framebuffer pixel.
  float distance = length(gl_FragCoord.xy - vCenter);
  float mask = 1.0 - smoothstep(vRadius - 0.5, vRadius + 0.5, distance);

  if (mask <= 0.0) {
    discard;
  }

  gl_FragColor = vec4(uColor, vAlpha * mask);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);

  if (!shader) {
    return null;
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }

  return shader;
}

export function createParticleRenderer(
  canvas: HTMLCanvasElement,
): ParticleRenderer | null {
  const glOrNull = (canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
  }) ||
    canvas.getContext("experimental-webgl", {
      alpha: true,
      antialias: true,
    })) as WebGLRenderingContext | null;

  if (!glOrNull) {
    return null;
  }

  const gl: WebGLRenderingContext = glOrNull;

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

  if (!vertexShader || !fragmentShader) {
    return null;
  }

  const program = gl.createProgram();

  if (!program) {
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);

  const buffer = gl.createBuffer();
  const aPosition = gl.getAttribLocation(program, "aPosition");
  const aSize = gl.getAttribLocation(program, "aSize");
  const aAlpha = gl.getAttribLocation(program, "aAlpha");
  const uResolution = gl.getUniformLocation(program, "uResolution");
  const uFramebufferSize = gl.getUniformLocation(program, "uFramebufferSize");
  const uPixelRatio = gl.getUniformLocation(program, "uPixelRatio");
  const uColor = gl.getUniformLocation(program, "uColor");
  const colorSwatch = document.createElement("canvas");
  colorSwatch.width = 1;
  colorSwatch.height = 1;
  const colorContext = colorSwatch.getContext("2d", {
    willReadFrequently: true,
  });
  let lastColor: string | undefined;

  // Interleaved layout per particle: x, y, radius, alpha.
  const STRIDE = 4;
  let vertexData = new Float32Array(0);
  let cssWidth = 1;
  let cssHeight = 1;
  let pixelRatio = 1;

  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );

  function resize(nextCssWidth: number, nextCssHeight: number) {
    cssWidth = Math.max(1, nextCssWidth);
    cssHeight = Math.max(1, nextCssHeight);
    pixelRatio = getParticlePixelRatio();
    canvas.width = Math.floor(cssWidth * pixelRatio);
    canvas.height = Math.floor(cssHeight * pixelRatio);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(particles: Particle[], options: ParticleDrawOptions) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (particles.length === 0) {
      return;
    }

    if (vertexData.length < particles.length * STRIDE) {
      vertexData = new Float32Array(particles.length * STRIDE);
    }

    let count = 0;

    for (const particle of particles) {
      const particleRadius = options.baseRadius * particle.scale;

      if (particle.opacity <= 0.02 || particleRadius <= 0.05) {
        continue;
      }

      const offset = count * STRIDE;
      vertexData[offset] = particle.x - options.scrollX;
      vertexData[offset + 1] = particle.y - options.scrollY;
      vertexData[offset + 2] = particleRadius;
      vertexData[offset + 3] = 0.94 * particle.opacity;
      count += 1;
    }

    if (count === 0) {
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      vertexData.subarray(0, count * STRIDE),
      gl.DYNAMIC_DRAW,
    );

    const bytesPerFloat = 4;
    const stride = STRIDE * bytesPerFloat;

    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aSize);
    gl.vertexAttribPointer(
      aSize,
      1,
      gl.FLOAT,
      false,
      stride,
      2 * bytesPerFloat,
    );
    gl.enableVertexAttribArray(aAlpha);
    gl.vertexAttribPointer(
      aAlpha,
      1,
      gl.FLOAT,
      false,
      stride,
      3 * bytesPerFloat,
    );

    gl.uniform2f(uResolution, cssWidth, cssHeight);
    gl.uniform2f(uFramebufferSize, canvas.width, canvas.height);
    gl.uniform1f(uPixelRatio, pixelRatio);
    if (colorContext && options.color !== lastColor) {
      // Canvas converts CSS colors, including OKLCH, into sRGB for WebGL.
      colorContext.fillStyle = options.color;
      colorContext.fillRect(0, 0, 1, 1);
      const [red, green, blue] = colorContext.getImageData(0, 0, 1, 1).data;
      gl.uniform3f(uColor, red / 255, green / 255, blue / 255);
      lastColor = options.color;
    }

    gl.drawArrays(gl.POINTS, 0, count);
  }

  function dispose() {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
  }

  return { resize, draw, dispose };
}
