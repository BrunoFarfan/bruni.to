export type Point = {
  x: number;
  y: number;
};

export type Particle = Point & {
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  opacity: number;
  scale: number;
  mode: "active" | "retiring";
};

type TextTargetOptions = {
  align?: CanvasTextAlign;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  lineHeight?: number;
  spacing: number;
};

const DEFAULT_PARTICLE_FONT_FAMILY =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export function getParticlePixelRatio() {
  return Math.min(window.devicePixelRatio || 1, 2);
}

function getLines(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;

    if (currentLine && context.measureText(nextLine).width > maxWidth) {
      lines.push(currentLine);
      currentLine = word;
      continue;
    }

    currentLine = nextLine;
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function getAutoFontSize(
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  fontFamily: string,
  fontWeight: string,
) {
  const maxTextWidth = width * 0.88;
  const maxTextHeight = height * 0.66;
  let fontSize = Math.min(118, width / 6.4, height * 0.24);
  const minFontSize = 34;
  let lines: string[] = [text];

  while (fontSize > minFontSize) {
    context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    lines = getLines(context, text, maxTextWidth);

    const widestLine = Math.max(
      ...lines.map((line) => context.measureText(line).width),
    );
    const textHeight = lines.length * fontSize * 0.98;

    if (widestLine <= maxTextWidth && textHeight <= maxTextHeight) {
      break;
    }

    fontSize -= 2;
  }

  return { fontSize, lines };
}

export function getTextTargets(
  text: string,
  width: number,
  height: number,
  options: TextTargetOptions,
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    return [];
  }

  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));

  const fontFamily = options.fontFamily ?? DEFAULT_PARTICLE_FONT_FAMILY;
  const fontWeight = options.fontWeight ?? "780";
  const presetFontSize = options.fontSize;
  const autoText = presetFontSize
    ? (() => {
        context.font = `${fontWeight} ${presetFontSize}px ${fontFamily}`;
        return {
          fontSize: presetFontSize,
          lines: getLines(context, text, width),
        };
      })()
    : getAutoFontSize(context, text, width, height, fontFamily, fontWeight);
  const fontSize = autoText.fontSize;
  const lineHeight = options.lineHeight ?? fontSize * 0.98;
  const lines = autoText.lines;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  context.textAlign = options.align ?? "center";
  context.textBaseline = "alphabetic";

  const metrics = context.measureText(lines[0] ?? text);
  const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.78;
  const descent = metrics.actualBoundingBoxDescent || fontSize * 0.22;
  const textHeight = (lines.length - 1) * lineHeight + ascent + descent;
  const firstBaseline = height / 2 - textHeight / 2 + ascent;

  let widestLine = 0;

  lines.forEach((line, index) => {
    const x =
      options.align === "left"
        ? 0
        : options.align === "right"
          ? width
          : width / 2;
    widestLine = Math.max(widestLine, context.measureText(line).width);
    context.fillText(line, x, firstBaseline + index * lineHeight);
  });

  // Only scan the rectangle the text actually occupies instead of the whole
  // viewport-sized canvas — getImageData and the per-pixel loop dominate the
  // one-time cost, and the ink covers a small fraction of the canvas.
  const horizontalPad = fontSize * 0.4;
  const verticalPad = fontSize * 0.3;
  const inkLeft =
    options.align === "left"
      ? 0
      : options.align === "right"
        ? width - widestLine
        : width / 2 - widestLine / 2;
  const lastBaseline = firstBaseline + (lines.length - 1) * lineHeight;
  const scanLeft = Math.max(0, Math.floor(inkLeft - horizontalPad));
  const scanRight = Math.min(
    canvas.width,
    Math.ceil(inkLeft + widestLine + horizontalPad),
  );
  const scanTop = Math.max(0, Math.floor(firstBaseline - ascent - verticalPad));
  const scanBottom = Math.min(
    canvas.height,
    Math.ceil(lastBaseline + descent + verticalPad),
  );
  const scanWidth = Math.max(1, scanRight - scanLeft);
  const scanHeight = Math.max(1, scanBottom - scanTop);

  const pixels = context.getImageData(
    scanLeft,
    scanTop,
    scanWidth,
    scanHeight,
  ).data;
  const { spacing } = options;
  const gridX =
    options.align === "left"
      ? spacing / 2
      : options.align === "right"
        ? width - spacing / 2
        : width / 2;
  const gridY = height / 2;
  const firstX = gridX + Math.ceil((scanLeft - gridX) / spacing) * spacing;
  const firstY = gridY + Math.ceil((scanTop - gridY) / spacing) * spacing;
  const targets: Point[] = [];

  // Keep each dot on the grid, including along the glyph edges.
  for (let y = firstY; y < scanBottom; y += spacing) {
    const row = Math.floor(y) - scanTop;

    for (let x = firstX; x < scanRight; x += spacing) {
      const col = Math.floor(x) - scanLeft;
      const alpha = pixels[(row * scanWidth + col) * 4 + 3];

      if (alpha >= 128) {
        targets.push({ x, y });
      }
    }
  }

  return targets;
}

function cloneParticle(particle: Particle): Particle {
  const angle = Math.random() * Math.PI * 2;
  const distance = 0.8 + Math.random() * 2.2;

  return {
    x: particle.x + Math.cos(angle) * distance,
    y: particle.y + Math.sin(angle) * distance,
    vx: particle.vx + (Math.random() - 0.5) * 0.9,
    vy: particle.vy + (Math.random() - 0.5) * 0.9,
    tx: particle.tx,
    ty: particle.ty,
    opacity: 1,
    scale: 1,
    mode: "active",
  };
}

function shuffleParticles(particles: Particle[]) {
  for (let index = particles.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [particles[index], particles[swapIndex]] = [
      particles[swapIndex],
      particles[index],
    ];
  }
}

export function reconcileParticlesToTargets(
  particles: Particle[],
  targets: Point[],
  { force = false, shuffle = false } = {},
) {
  if (targets.length === 0) {
    return;
  }

  if (force && particles.length > targets.length) {
    particles.length = targets.length;
  }

  while (particles.length < targets.length) {
    const source =
      particles[Math.floor(Math.random() * particles.length)] ??
      ({
        x: targets[particles.length].x,
        y: targets[particles.length].y,
        vx: 0,
        vy: 0,
        tx: targets[particles.length].x,
        ty: targets[particles.length].y,
        opacity: 1,
        scale: 1,
        mode: "active",
      } satisfies Particle);

    particles.push(force ? { ...source } : cloneParticle(source));
  }

  if (shuffle && !force) {
    shuffleParticles(particles);
  }

  particles.forEach((particle, index) => {
    const target =
      index < targets.length ? targets[index] : targets[index % targets.length];

    particle.tx = target.x;
    particle.ty = target.y;

    if (index >= targets.length) {
      particle.mode = "retiring";
      return;
    }

    if (force) {
      particle.x = target.x;
      particle.y = target.y;
      particle.vx = 0;
      particle.vy = 0;
      particle.opacity = 1;
      particle.scale = 1;
    }

    if (particle.mode === "retiring") {
      particle.mode = "active";
      particle.opacity = 1;
      particle.scale = 1;
    }
  });
}

export function lockParticlesToTargets(particles: Particle[]) {
  particles.forEach((particle) => {
    particle.x = particle.tx;
    particle.y = particle.ty;
    particle.vx = 0;
    particle.vy = 0;
    particle.opacity = 1;
    particle.scale = 1;
    particle.mode = "active";
  });
}

export function offsetTargets(
  targets: Point[],
  offsetX: number,
  offsetY: number,
) {
  return targets.map((target) => ({
    x: target.x + offsetX,
    y: target.y + offsetY,
  }));
}
