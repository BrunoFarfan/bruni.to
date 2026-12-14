import { createElement, useEffect, useRef, useState } from "react";
import {
  type Particle,
  type Point,
  getTextTargets,
  lockParticlesToTargets,
  offsetTargets,
  reconcileParticlesToTargets,
} from "../lib/particles";
import { createParticleRenderer } from "../lib/particleRenderer";

type Props = {
  introText: string;
  heroText: string;
  // Optional rapid text sequence the hero morphs through. The first entry is
  // what initially forms; the rest are stepped through quickly. Defaults to a
  // direct morph from introText to heroText.
  morphSteps?: string[];
  titleId?: string;
};

type MotionState =
  | "forming-domain"
  | "domain-settled"
  | "forming-hero"
  | "page-ready";

type InteractionHintPattern = "sweep" | "orbit";

const SETTLE_DISTANCE = 0.75;
const SETTLE_SPEED = 0.08;
const TITLE_ENTRY_INSET = 12;
const POINTER_REPULSION_RADIUS = 86;
const POINTER_REPULSION_FORCE = 3.8;
// Wall-clock pacing keeps hover interaction from blocking the loading sequence.
const HERO_MORPH_DELAY = 2750;
// Total time spent stepping through the morph sequence.
const MORPH_SEQUENCE_DURATION = 1000;
const PAGE_REVEAL_DELAY = MORPH_SEQUENCE_DURATION + 500;
const PARTICLE_INTERACTION_HINT_INITIAL_DELAY = 3000;
const PARTICLE_INTERACTION_HINT_FOLLOWUP_DELAY = 5000;
const PARTICLE_INTERACTION_SWEEP_DURATION = 1400;
const PARTICLE_INTERACTION_ORBIT_DURATION = 1900;

function getCircleSpawn(width: number, height: number): Particle {
  const angle = Math.random() * Math.PI * 2;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.hypot(centerX, centerY) + 8;
  const speed = (1.8 + Math.random() * 3.2) * 15;
  const drift = (Math.random() - 0.5) * 1.6;

  return {
    x: centerX + Math.cos(angle) * radius,
    y: centerY + Math.sin(angle) * radius,
    vx: Math.sin(angle) * speed + Math.cos(angle) * drift,
    vy: -Math.cos(angle) * speed + Math.sin(angle) * drift,
    tx: 0,
    ty: 0,
    opacity: 1,
    scale: 1,
    mode: "active",
  };
}

function getScrollOffset() {
  return {
    x: window.scrollX,
    y: window.scrollY,
  };
}

function getPageCircleSpawn(width: number, height: number) {
  const scroll = getScrollOffset();
  const particle = getCircleSpawn(width, height);

  particle.x += scroll.x;
  particle.y += scroll.y;

  return particle;
}

export default function ParticleTitle({
  introText,
  heroText,
  morphSteps,
  titleId,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isEnhanced, setIsEnhanced] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;

    if (!canvas || !host) {
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (motionQuery.matches) {
      document.documentElement.dataset.homeReveal = "ready";
      setIsEnhanced(false);
      return;
    }

    const renderer = createParticleRenderer(canvas);

    if (!renderer) {
      // No WebGL: reveal the static title instead of leaving it hidden behind
      // the "intro" reveal state set by the inline page script.
      document.documentElement.dataset.homeReveal = "ready";
      setIsEnhanced(false);
      return;
    }

    const particleCanvas = canvas;
    const particleHost = host;
    const particleRenderer = renderer;
    const pageTitleElements = [
      particleHost,
      ...document.querySelectorAll<HTMLElement>(
        ".particle-section-title[data-particle-title]",
      ),
    ];
    const targetCache = new Map<string, Point[]>();

    document.documentElement.dataset.homeReveal = "intro";
    document.documentElement.dataset.particlePage = "enhanced";
    setIsEnhanced(true);

    let animationFrame = 0;
    let width = 1;
    let height = 1;
    const getDotSpacing = () => (width <= 720 ? 1.9 : 3.2);
    let particles: Particle[] = [];
    let domainTargets: Point[] = [];
    let heroTargets: Point[] = [];
    let activePageTitle = particleHost;
    let isPageTitleSettled = false;
    let isChangingPageTitle = false;
    let refreshPageTargets = false;
    let lastFrameScrollY = window.scrollY;
    let state: MotionState = "forming-domain";
    let heroMorphTimer = 0;
    let pageRevealTimer = 0;
    let interactionHintTimer = 0;
    let themeColorTransitionUntil = 0;
    let morphStepTimers: number[] = [];
    let settledFrames = 0;
    let hasStartedIntroAnimation = false;
    const pointer = {
      active: false,
      clientX: 0,
      clientY: 0,
      isContact: false,
      pointerId: null as number | null,
      touchId: null as number | null,
      x: 0,
      y: 0,
    };
    const interactionHint = {
      active: false,
      canceled: false,
      centerX: 0,
      centerY: 0,
      endX: 0,
      nextPattern: "sweep" as InteractionHintPattern | null,
      pattern: "sweep" as InteractionHintPattern,
      radius: 0,
      startX: 0,
      startedAt: 0,
      x: 0,
      y: 0,
    };
    const heroSequence =
      morphSteps && morphSteps.length > 0 ? morphSteps : [introText, heroText];
    let textColor = getTextColor();

    function getTextColor() {
      return getComputedStyle(document.documentElement)
        .getPropertyValue("--color-text")
        .trim();
    }

    function getTargetsForHero(text: string) {
      const rect = particleHost.getBoundingClientRect();
      const cacheWidth = Math.max(1, Math.round(rect.width));
      const cacheHeight = Math.max(1, Math.round(rect.height));
      const cacheKey = `${text}:${cacheWidth}:${cacheHeight}`;
      let localTargets = targetCache.get(cacheKey);

      if (!localTargets) {
        localTargets = getTextTargets(text, cacheWidth, cacheHeight, {
          spacing: getDotSpacing(),
        });
        targetCache.set(cacheKey, localTargets);
      }

      const scroll = getScrollOffset();
      const heroOffsetY =
        width > 560 ? Math.min(34, Math.max(22, height * 0.032)) : 0;

      return offsetTargets(
        localTargets,
        rect.left + scroll.x,
        rect.top + scroll.y + heroOffsetY,
      );
    }

    function getTargetsForSectionTitle(element: HTMLElement) {
      const rect = element.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      const text = element.dataset.particleTitle || element.textContent || "";
      const style = getComputedStyle(element);
      const fontSize = Number.parseFloat(style.fontSize);
      const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.02;
      const cacheKey = [
        "section",
        text,
        width,
        height,
        style.fontFamily,
        style.fontWeight,
        fontSize,
        lineHeight,
      ].join(":");
      let localTargets = targetCache.get(cacheKey);

      if (!localTargets) {
        localTargets = getTextTargets(text, width, height, {
          align: "left",
          fontFamily: style.fontFamily,
          fontSize,
          fontWeight: style.fontWeight,
          lineHeight,
          spacing: getDotSpacing(),
        });
        targetCache.set(cacheKey, localTargets);
      }

      const scroll = getScrollOffset();
      return offsetTargets(
        localTargets,
        rect.left + scroll.x,
        rect.top + scroll.y,
      );
    }

    function choosePageTitle() {
      let nextTitle: HTMLElement | undefined;
      let nearestDistance = Number.POSITIVE_INFINITY;
      const focusY = height * 0.52;

      for (const element of pageTitleElements) {
        const { top, bottom } = element.getBoundingClientRect();
        const center = (top + bottom) / 2;
        const distance = Math.abs(center - focusY);

        if (center > 0 && center < height && distance < nearestDistance) {
          nextTitle = element;
          nearestDistance = distance;
        }
      }

      return nextTitle;
    }

    function bringParticlesToViewport(scrollY: number) {
      let top = Number.POSITIVE_INFINITY;
      let bottom = Number.NEGATIVE_INFINITY;
      for (const particle of particles) {
        top = Math.min(top, particle.y);
        bottom = Math.max(bottom, particle.y);
      }

      // Bring the cloud in as a group so its shape survives an offscreen jump.
      const viewportBottom = scrollY + height;
      if (bottom < scrollY) {
        shiftParticlesY(scrollY - bottom + TITLE_ENTRY_INSET);
      } else if (top > viewportBottom) {
        shiftParticlesY(viewportBottom - top - TITLE_ENTRY_INSET);
      }
    }

    function shiftParticlesY(offset: number) {
      for (const particle of particles) {
        particle.y += offset;
      }
    }

    function updatePageTitle(scrollY: number, scrollDelta: number) {
      const visibleTitle = choosePageTitle();
      const nextTitle = visibleTitle ?? activePageTitle;
      const titleChanged = nextTitle !== activePageTitle;

      // Keep the in-flight cloud in viewport space through scroll reversals.
      // Its destination stays anchored to the heading in document space.
      if (isChangingPageTitle && visibleTitle && scrollDelta !== 0) {
        shiftParticlesY(scrollDelta);
      }

      if (!titleChanged && !refreshPageTargets) {
        return;
      }
      refreshPageTargets = false;

      const targets =
        nextTitle === particleHost
          ? heroTargets
          : getTargetsForSectionTitle(nextTitle);

      if (targets.length === 0) {
        return;
      }

      activePageTitle = nextTitle;
      isPageTitleSettled = false;
      settledFrames = 0;

      if (titleChanged) {
        bringParticlesToViewport(scrollY);
        isChangingPageTitle = true;
      }

      reconcileParticlesToTargets(particles, targets, {
        shuffle: titleChanged,
      });

      if (interactionHint.active) {
        updateInteractionHintPath(interactionHint.pattern);
      }
    }

    function lockPageTitle() {
      if (
        state !== "page-ready" ||
        isPageTitleSettled ||
        particles.some((particle) => particle.mode !== "active")
      ) {
        return;
      }

      lockParticlesToTargets(particles);
      isPageTitleSettled = true;
      isChangingPageTitle = false;
      scheduleInteractionHint();
    }

    function clearInteractionHintTimer() {
      if (interactionHintTimer === 0) {
        return;
      }

      window.clearTimeout(interactionHintTimer);
      interactionHintTimer = 0;
    }

    function stopInteractionHint() {
      const wasActive = interactionHint.active;

      interactionHint.active = false;
      clearInteractionHintTimer();

      if (wasActive) {
        scheduleTick();
      }
    }

    function cancelInteractionHint() {
      interactionHint.canceled = true;
      interactionHint.nextPattern = null;
      stopInteractionHint();
    }

    function getInteractionHintDelay(pattern: InteractionHintPattern) {
      return pattern === "sweep"
        ? PARTICLE_INTERACTION_HINT_INITIAL_DELAY
        : PARTICLE_INTERACTION_HINT_FOLLOWUP_DELAY;
    }

    function getInteractionHintDuration(pattern: InteractionHintPattern) {
      return pattern === "sweep"
        ? PARTICLE_INTERACTION_SWEEP_DURATION
        : PARTICLE_INTERACTION_ORBIT_DURATION;
    }

    function getRepulsionRadius() {
      return width < 520
        ? POINTER_REPULSION_RADIUS * 0.72
        : POINTER_REPULSION_RADIUS;
    }

    function getActiveParticleTargetBounds() {
      let left = Number.POSITIVE_INFINITY;
      let top = Number.POSITIVE_INFINITY;
      let right = Number.NEGATIVE_INFINITY;
      let bottom = Number.NEGATIVE_INFINITY;

      for (const particle of particles) {
        if (particle.mode === "retiring") {
          continue;
        }

        left = Math.min(left, particle.tx);
        top = Math.min(top, particle.ty);
        right = Math.max(right, particle.tx);
        bottom = Math.max(bottom, particle.ty);
      }

      if (
        !Number.isFinite(left) ||
        !Number.isFinite(top) ||
        !Number.isFinite(right) ||
        !Number.isFinite(bottom)
      ) {
        return null;
      }

      return { bottom, left, right, top };
    }

    function isPointNearParticleTargets(x: number, y: number) {
      const bounds = getActiveParticleTargetBounds();

      if (!bounds) {
        return false;
      }

      const radius = getRepulsionRadius();

      return (
        x >= bounds.left - radius &&
        x <= bounds.right + radius &&
        y >= bounds.top - radius &&
        y <= bounds.bottom + radius
      );
    }

    function cancelInteractionHintIfPointerIsNearParticles() {
      if (
        !pointer.active ||
        !isPointNearParticleTargets(pointer.x, pointer.y)
      ) {
        return;
      }

      cancelInteractionHint();
    }

    function updateInteractionHintPath(pattern: InteractionHintPattern) {
      const bounds = getActiveParticleTargetBounds();

      if (!bounds) {
        return false;
      }

      const padding = width < 520 ? 34 : 46;
      const textWidth = Math.max(1, bounds.right - bounds.left);

      if (pattern === "sweep") {
        interactionHint.startX = bounds.left - padding;
        interactionHint.endX = bounds.right + padding;
        interactionHint.x = interactionHint.startX;
        interactionHint.y = (bounds.top + bounds.bottom) / 2;
      } else {
        interactionHint.radius = textWidth / 2;
        interactionHint.centerX = (bounds.left + bounds.right) / 2;
        interactionHint.centerY = bounds.top + interactionHint.radius;
        interactionHint.x = interactionHint.centerX + interactionHint.radius;
        interactionHint.y = interactionHint.centerY;
      }

      return true;
    }

    function startInteractionHint() {
      interactionHintTimer = 0;
      const pattern = interactionHint.nextPattern;

      if (
        interactionHint.active ||
        interactionHint.canceled ||
        !pattern ||
        state !== "page-ready" ||
        !isPageTitleSettled ||
        !updateInteractionHintPath(pattern)
      ) {
        return;
      }

      interactionHint.active = true;
      interactionHint.pattern = pattern;
      interactionHint.startedAt = window.performance.now();
      scheduleTick();
    }

    function scheduleInteractionHint() {
      if (
        interactionHintTimer !== 0 ||
        interactionHint.active ||
        interactionHint.canceled ||
        !interactionHint.nextPattern ||
        state !== "page-ready" ||
        !isPageTitleSettled
      ) {
        return;
      }

      interactionHintTimer = window.setTimeout(
        startInteractionHint,
        getInteractionHintDelay(interactionHint.nextPattern),
      );
    }

    function getHeroTargetsForText(text: string) {
      // The final step lands exactly on the hero page-target (so page-ready
      // scroll-tracking starts without a jump); intermediate steps are sized
      // and positioned identically, just with different text.
      if (text === heroText) {
        return heroTargets;
      }

      return getTargetsForHero(text);
    }

    function scheduleHeroMorph() {
      if (heroMorphTimer !== 0 || state !== "forming-domain") {
        return;
      }

      heroMorphTimer = window.setTimeout(() => {
        heroMorphTimer = 0;
        startHeroMorph();
      }, HERO_MORPH_DELAY);
    }

    function startHeroMorph() {
      if (state === "forming-hero" || state === "page-ready") {
        return;
      }

      window.clearTimeout(heroMorphTimer);
      heroMorphTimer = 0;
      state = "forming-hero";
      document.documentElement.dataset.homeReveal = "morphing";
      settledFrames = 0;
      window.clearTimeout(pageRevealTimer);
      pageRevealTimer = window.setTimeout(() => {
        pageRevealTimer = 0;
        revealPageContent();
      }, PAGE_REVEAL_DELAY);

      // The first entry of the sequence is already on screen, so step through
      // the rest quickly, spacing the transitions so the whole sequence lands
      // within MORPH_SEQUENCE_DURATION.
      const steps = heroSequence.slice(1);
      const interval = MORPH_SEQUENCE_DURATION / Math.max(1, steps.length);

      steps.forEach((text, index) => {
        const timer = window.setTimeout(
          () => {
            const targets = getHeroTargetsForText(text);

            if (targets.length === 0) {
              return;
            }

            reconcileParticlesToTargets(particles, targets, { shuffle: true });
            scheduleTick();
          },
          Math.round(interval * index),
        );

        morphStepTimers.push(timer);
      });

      if (steps.length === 0 && heroTargets.length > 0) {
        reconcileParticlesToTargets(particles, heroTargets, { shuffle: true });
      }

      scheduleTick();
    }

    function revealPageContent() {
      if (state !== "forming-hero") {
        return;
      }

      state = "page-ready";
      isPageTitleSettled = false;
      settledFrames = 0;
      document.documentElement.dataset.homeReveal = "ready";
      schedulePageTargetRefresh();
    }

    function handleScroll() {
      syncPointerWithScroll();

      if (state === "forming-domain" || state === "domain-settled") {
        startHeroMorph();
      }

      scheduleTick();
    }

    function syncPointerWithScroll() {
      if (!pointer.active) {
        return;
      }

      pointer.x = pointer.clientX + window.scrollX;
      pointer.y = pointer.clientY + window.scrollY;
    }

    function updatePointerPosition(clientX: number, clientY: number) {
      pointer.active = true;
      pointer.clientX = clientX;
      pointer.clientY = clientY;
      syncPointerWithScroll();
      cancelInteractionHintIfPointerIsNearParticles();
      scheduleTick();
    }

    function updatePointerFromEvent(event: PointerEvent) {
      updatePointerPosition(event.clientX, event.clientY);
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.pointerType === "mouse" || event.pointerType === "touch") {
        return;
      }

      pointer.isContact = true;
      pointer.pointerId = event.pointerId;
      pointer.touchId = null;
      updatePointerFromEvent(event);
    }

    function handlePointerMove(event: PointerEvent) {
      if (event.pointerType === "mouse") {
        pointer.isContact = false;
        pointer.pointerId = null;
        pointer.touchId = null;
        updatePointerFromEvent(event);
        return;
      }

      if (event.pointerType === "touch") {
        return;
      }

      if (!pointer.isContact || pointer.pointerId !== event.pointerId) {
        return;
      }

      updatePointerFromEvent(event);
    }

    function clearPointer() {
      if (!pointer.active) {
        return;
      }

      pointer.active = false;
      pointer.isContact = false;
      pointer.pointerId = null;
      pointer.touchId = null;
      scheduleTick();
    }

    function clearContactPointer(event: PointerEvent) {
      if (!pointer.isContact || pointer.pointerId !== event.pointerId) {
        return;
      }

      clearPointer();
    }

    function findTrackedTouch(touches: TouchList) {
      if (pointer.touchId === null) {
        return touches[0] ?? null;
      }

      for (let index = 0; index < touches.length; index += 1) {
        const touch = touches.item(index);

        if (touch?.identifier === pointer.touchId) {
          return touch;
        }
      }

      return null;
    }

    function updatePointerFromTouch(touch: Touch) {
      pointer.isContact = true;
      pointer.pointerId = null;
      pointer.touchId = touch.identifier;
      updatePointerPosition(touch.clientX, touch.clientY);
    }

    function handleTouchStart(event: TouchEvent) {
      const touch = findTrackedTouch(event.touches);

      if (!touch) {
        return;
      }

      updatePointerFromTouch(touch);
    }

    function handleTouchMove(event: TouchEvent) {
      const touch = findTrackedTouch(event.touches);

      if (!touch) {
        clearPointer();
        return;
      }

      updatePointerFromTouch(touch);
    }

    function clearTouchPointer(event: TouchEvent) {
      if (pointer.touchId === null) {
        return;
      }

      const touch = findTrackedTouch(event.touches);

      if (touch) {
        updatePointerFromTouch(touch);
        return;
      }

      clearPointer();
    }

    function handleThemeChange(event: Event) {
      const duration =
        (event as CustomEvent<{ duration?: number }>).detail?.duration ?? 0;

      themeColorTransitionUntil = window.performance.now() + duration;
      textColor = getTextColor();
      if (particles.length > 0) {
        draw();
      }
      if (duration > 0) {
        scheduleTick();
      }
    }

    function refreshSectionFontTargets() {
      targetCache.clear();

      if (activePageTitle !== particleHost) {
        schedulePageTargetRefresh();
      }
    }

    function schedulePageTargetRefresh() {
      refreshPageTargets = true;
      scheduleTick();
    }

    function resize() {
      if (hasStartedIntroAnimation) {
        stopInteractionHint();
      }

      width = window.innerWidth;
      height = window.innerHeight;
      targetCache.clear();

      particleCanvas.style.width = `${width}px`;
      particleCanvas.style.height = `${height}px`;
      particleRenderer.resize(width, height);

      domainTargets = getTargetsForHero(introText);

      if (domainTargets.length === 0) {
        domainTargets = offsetTargets(
          getTextTargets(introText, width, height, {
            spacing: getDotSpacing(),
          }),
          window.scrollX,
          window.scrollY,
        );
      }

      heroTargets = getTargetsForHero(heroText);

      if (heroTargets.length === 0) {
        heroTargets = getTextTargets(heroText, width, height, {
          spacing: getDotSpacing(),
        });
      }

      if (domainTargets.length === 0) {
        return;
      }

      if (particles.length === 0) {
        particles = Array.from({ length: domainTargets.length }, () =>
          getPageCircleSpawn(width, height),
        );
      }

      if (!hasStartedIntroAnimation) {
        hasStartedIntroAnimation = true;
        scheduleHeroMorph();
      }

      if (state === "page-ready") {
        schedulePageTargetRefresh();
        return;
      }

      reconcileParticlesToTargets(
        particles,
        state === "forming-hero" ? heroTargets : domainTargets,
        { force: state === "domain-settled" },
      );

      if (state === "domain-settled") {
        draw();
        return;
      }

      scheduleTick();
    }

    function draw() {
      const scroll = getScrollOffset();

      const options = {
        scrollX: scroll.x,
        scrollY: scroll.y,
        baseRadius: getDotSpacing() * 0.45,
        color: textColor,
      };
      particleRenderer.draw(particles, options);
      window.dispatchEvent(
        new CustomEvent("particle-frame", { detail: { particles, options } }),
      );
    }

    function scheduleTick() {
      if (animationFrame === 0) {
        animationFrame = window.requestAnimationFrame(tick);
      }
    }

    function tick() {
      animationFrame = 0;

      if (particles.length === 0) {
        return;
      }

      const scrollY = window.scrollY;
      const scrollDelta = scrollY - lastFrameScrollY;
      lastFrameScrollY = scrollY;

      if (state === "page-ready" && (scrollDelta !== 0 || refreshPageTargets)) {
        updatePageTitle(scrollY, scrollDelta);
        if (isPageTitleSettled) {
          scheduleInteractionHint();
        }
      }

      let settledCount = 0;
      let settlingCount = 0;
      let hasLifecycleMotion = false;
      let hasPointerMotion = false;
      const spring = isChangingPageTitle
        ? 0.032
        : state === "forming-domain"
          ? 0.014
          : 0.018;
      const damping = isChangingPageTitle
        ? 0.76
        : state === "forming-domain"
          ? 0.878
          : 0.865;
      const repulsionRadius = getRepulsionRadius();
      let repulsionPointer: { active: boolean; x: number; y: number } = pointer;

      if (interactionHint.active) {
        const progress = Math.min(
          1,
          (window.performance.now() - interactionHint.startedAt) /
            getInteractionHintDuration(interactionHint.pattern),
        );
        const easedProgress = 0.5 - Math.cos(progress * Math.PI) / 2;

        if (interactionHint.pattern === "sweep") {
          interactionHint.x =
            interactionHint.startX +
            (interactionHint.endX - interactionHint.startX) * easedProgress;
        } else {
          const angle = Math.PI * easedProgress;

          interactionHint.x =
            interactionHint.centerX + Math.cos(angle) * interactionHint.radius;
          interactionHint.y =
            interactionHint.centerY - Math.sin(angle) * interactionHint.radius;
        }

        if (progress >= 1) {
          interactionHint.nextPattern =
            interactionHint.pattern === "sweep" ? "orbit" : null;
          interactionHint.active = false;
          scheduleInteractionHint();
        } else {
          repulsionPointer = interactionHint;
        }
      }

      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        const dx = particle.tx - particle.x;
        const dy = particle.ty - particle.y;
        let nextVx = particle.vx + dx * spring;
        let nextVy = particle.vy + dy * spring;
        let wasRepelled = false;

        if (repulsionPointer.active) {
          const pointerDx = particle.x - repulsionPointer.x;
          const pointerDy = particle.y - repulsionPointer.y;
          const pointerDistance = Math.hypot(pointerDx, pointerDy);

          if (pointerDistance > 0.001 && pointerDistance < repulsionRadius) {
            const falloff = 1 - pointerDistance / repulsionRadius;
            const force = falloff * falloff * POINTER_REPULSION_FORCE;
            const directionX = pointerDx / pointerDistance;
            const directionY = pointerDy / pointerDistance;
            // A sideways push breaks up rows aligned with the sweep.
            const side = index % 2 === 0 ? -1 : 1;
            const deflection = side * (0.18 + (index % 7) * 0.04);

            nextVx += (directionX - directionY * deflection) * force;
            nextVy += (directionY + directionX * deflection) * force;
            wasRepelled = true;
            hasPointerMotion = true;
          }
        }

        particle.vx = nextVx * damping;
        particle.vy = nextVy * damping;
        particle.x += particle.vx;
        particle.y += particle.vy;

        const distance = Math.hypot(
          particle.tx - particle.x,
          particle.ty - particle.y,
        );
        const speed = Math.hypot(particle.vx, particle.vy);
        const isSettled =
          !wasRepelled && distance < SETTLE_DISTANCE && speed < SETTLE_SPEED;

        if (isSettled) {
          particle.x = particle.tx;
          particle.y = particle.ty;
          particle.vx = 0;
          particle.vy = 0;
        }

        if (particle.mode === "retiring") {
          if (isSettled) {
            particle.opacity = 0;
            particle.scale = 0;
          } else {
            if (isChangingPageTitle) {
              particle.opacity *= 0.88;
            }
            hasLifecycleMotion = true;
          }
        } else {
          settlingCount += 1;
          if (isSettled) {
            settledCount += 1;
          }
          if (particle.opacity < 1) {
            particle.opacity = Math.min(1, particle.opacity + 0.15);
            hasLifecycleMotion = true;
          }
        }
      }

      particles = particles.filter(
        (particle) =>
          particle.mode !== "retiring" ||
          (particle.opacity > 0.02 && particle.scale > 0.04),
      );

      if (particles.length === 0) {
        return;
      }

      const settledRatio =
        settlingCount === 0 ? 1 : Math.min(1, settledCount / settlingCount);

      if (settledRatio > 0.96) {
        settledFrames += 1;
      } else {
        settledFrames = 0;
      }

      if (settledFrames > 12) {
        if (state === "forming-domain") {
          state = "domain-settled";
          settledFrames = 0;
        } else if (state === "page-ready") {
          lockPageTitle();
          settledFrames = 0;
        }
      }

      draw();

      const needsStateTransition =
        (state === "forming-domain" || state === "forming-hero") &&
        settledFrames <= 12;
      const needsPageTitleLock =
        state === "page-ready" && !isPageTitleSettled && settledFrames <= 12;
      const needsPointerReturn =
        state === "domain-settled" && (hasPointerMotion || settledRatio < 1);
      const needsInteractionHint = interactionHint.active;
      const needsThemeColorTransition =
        window.performance.now() < themeColorTransitionUntil;

      if (
        needsThemeColorTransition ||
        needsPointerReturn ||
        (state !== "domain-settled" &&
          (needsStateTransition ||
            needsPageTitleLock ||
            needsInteractionHint ||
            hasLifecycleMotion ||
            hasPointerMotion ||
            settledRatio < 1))
      ) {
        scheduleTick();
      }
    }

    resize();
    scheduleTick();

    window.addEventListener("resize", resize);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, {
      passive: true,
    });
    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerup", clearContactPointer);
    window.addEventListener("pointercancel", clearContactPointer);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", clearTouchPointer);
    window.addEventListener("touchcancel", clearTouchPointer);
    window.addEventListener("pointerleave", clearPointer);
    window.addEventListener("blur", clearPointer);
    window.addEventListener("particle-theme-change", handleThemeChange);
    document.fonts.addEventListener("loadingdone", refreshSectionFontTargets);
    const sectionResizeObserver = new ResizeObserver(schedulePageTargetRefresh);
    document.querySelectorAll(".home-index-section").forEach((section) => {
      sectionResizeObserver.observe(section);
    });

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.clearTimeout(heroMorphTimer);
      window.clearTimeout(pageRevealTimer);
      window.clearTimeout(interactionHintTimer);
      morphStepTimers.forEach((timer) => window.clearTimeout(timer));
      delete document.documentElement.dataset.homeReveal;
      delete document.documentElement.dataset.particlePage;
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", clearContactPointer);
      window.removeEventListener("pointercancel", clearContactPointer);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", clearTouchPointer);
      window.removeEventListener("touchcancel", clearTouchPointer);
      window.removeEventListener("pointerleave", clearPointer);
      window.removeEventListener("blur", clearPointer);
      window.removeEventListener("particle-theme-change", handleThemeChange);
      document.fonts.removeEventListener(
        "loadingdone",
        refreshSectionFontTargets,
      );
      sectionResizeObserver.disconnect();
      particleRenderer.dispose();
    };
  }, [heroText, introText, morphSteps]);

  return createElement(
    "div",
    {
      className: `particle-title ${isEnhanced ? "particle-title--enhanced" : ""}`,
    },
    createElement("canvas", {
      "aria-hidden": "true",
      className: "particle-title__canvas",
      ref: canvasRef,
    }),
    createElement(
      "h1",
      {
        className: "particle-title__fallback",
        id: titleId,
      },
      heroText,
    ),
  );
}
