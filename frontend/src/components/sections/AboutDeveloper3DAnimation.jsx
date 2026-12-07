import React, { useEffect, useId, useRef, useState } from 'react';

/**
 * Isolated Pixar-inspired 3D volumetric animated illustration for the About section.
 *
 * Preserves the exact composition, blue palette, rounded illustration bounds,
 * and scene elements (potted plant, coding monitor, laptop, stacked books,
 * coffee mug, "Better Code Better Tomorrow" & "</>" speech bubbles) while
 * animating the 3D boy in a seamless loop:
 *   1. Sits naturally in front of the laptop & types briefly
 *   2. Turns head & gaze smoothly toward the viewer with a warm smile
 *   3. Raises his hand and waves "Hi"
 *   4. Lowers his hand naturally back to the keyboard
 *   5. Looks back toward the laptop screen with natural blinking
 *   6. Types smoothly on the keyboard and repeats seamlessly
 */
const LOOP_DURATION_MS = 9600;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const easeInOutCubic = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

const rangeProgress = (timeMs, startMs, endMs) => {
  if (timeMs <= startMs) return 0;
  if (timeMs >= endMs) return 1;
  return easeInOutCubic((timeMs - startMs) / (endMs - startMs));
};

const blinkAt = (timeMs, centerMs, durationMs = 210) => {
  const half = durationMs / 2;
  const dist = Math.abs(timeMs - centerMs);
  if (dist >= half) return 0;
  const u = 1 - dist / half;
  return Math.sin(u * Math.PI * 0.5) ** 2;
};

function computeAnimationState(tMs) {
  const t = ((tMs % LOOP_DURATION_MS) + LOOP_DURATION_MS) % LOOP_DURATION_MS;

  // Seamless 9.6s cycle:
  //   0.00s - 0.70s : Sits & types gently at laptop
  //   0.70s - 1.45s : Smoothly turns head & gaze toward viewer with warm smile
  //   1.25s - 1.95s : Raises foreground hand into friendly "Hi" greeting
  //   1.95s - 3.90s : Waves hand naturally
  //   3.90s - 4.65s : Lowers hand smoothly back to keyboard
  //   4.20s - 5.05s : Looks back toward laptop screen (with natural blink)
  //   4.80s - 9.60s : Types smoothly on keyboard with subtle breathing & loop

  let lookAtViewer = 0;
  if (t >= 700 && t < 1450) {
    lookAtViewer = rangeProgress(t, 700, 1450);
  } else if (t >= 1450 && t < 4200) {
    lookAtViewer = 1;
  } else if (t >= 4200 && t < 5050) {
    lookAtViewer = 1 - rangeProgress(t, 4200, 5050);
  }

  let waveArm = 0;
  if (t >= 1250 && t < 1950) {
    waveArm = rangeProgress(t, 1250, 1950);
  } else if (t >= 1950 && t < 3900) {
    waveArm = 1;
  } else if (t >= 3900 && t < 4650) {
    waveArm = 1 - rangeProgress(t, 3900, 4650);
  }

  let waveOsc = 0;
  if (t >= 1850 && t <= 4000) {
    const waveEnv =
      t < 2150
        ? rangeProgress(t, 1850, 2150)
        : t > 3700
        ? 1 - rangeProgress(t, 3700, 4000)
        : 1;
    const waveAnglePhase = ((t - 1900) / 1850) * Math.PI * 5;
    waveOsc = Math.sin(waveAnglePhase) * waveEnv;
  }

  let typingWeight = 1;
  if (t >= 600 && t < 1150) {
    typingWeight = 1 - rangeProgress(t, 600, 1150);
  } else if (t >= 1150 && t < 4550) {
    typingWeight = 0;
  } else if (t >= 4550 && t < 5150) {
    typingWeight = rangeProgress(t, 4550, 5150);
  }

  const blink = Math.max(
    blinkAt(t, 980, 200),
    blinkAt(t, 3050, 210),
    blinkAt(t, 4550, 200),
    blinkAt(t, 7350, 210)
  );

  const breath = Math.sin((t / LOOP_DURATION_MS) * Math.PI * 2);
  const typeBeatA = Math.sin((t / 138) * Math.PI) * typingWeight;
  const typeBeatB = Math.cos((t / 126) * Math.PI) * typingWeight;

  const floatBubble1 = Math.sin((t / LOOP_DURATION_MS) * Math.PI * 2) * 1.5;
  const floatBubble2 = Math.cos((t / LOOP_DURATION_MS) * Math.PI * 2 + 0.8) * 1.4;

  const cursorVisible = Math.floor(t / 460) % 2 === 0;
  const codePulse = (Math.sin((t / 700) * Math.PI) + 1) * 0.5;

  return {
    t,
    lookAtViewer,
    waveArm,
    waveOsc,
    typingWeight,
    blink,
    breath,
    typeBeatA,
    typeBeatB,
    floatBubble1,
    floatBubble2,
    cursorVisible,
    codePulse,
  };
}

/**
 * Generates a continuous smooth cubic/quadratic Bezier sleeve contour from
 * shoulder (S) through elbow (E) to wrist (W) with natural hoodie cloth bend.
 */
function buildOrganicSleevePath(sx, sy, ex, ey, wx, wy, rS = 17, rE = 13, rW = 8.4) {
  const norm = (dx, dy) => {
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };

  const [nx1, ny1] = norm(ex - sx, ey - sy);
  const [nx2, ny2] = norm(wx - ex, wy - ey);

  let bx = nx1 + nx2;
  let by = ny1 + ny2;
  const blen = Math.hypot(bx, by) || 1;
  bx /= blen;
  by /= blen;

  const sOut = [sx + nx1 * rS, sy + ny1 * rS];
  const sIn = [sx - nx1 * rS, sy - ny1 * rS];

  const eOut = [ex + bx * rE, ey + by * rE];
  const eIn = [ex - bx * (rE * 0.86), ey - by * (rE * 0.86)];

  const wOut = [wx + nx2 * rW, wy + ny2 * rW];
  const wIn = [wx - nx2 * rW, wy - ny2 * rW];

  const mid1Out = [(sOut[0] + eOut[0]) / 2, (sOut[1] + eOut[1]) / 2];
  const mid2Out = [(eOut[0] + wOut[0]) / 2, (eOut[1] + wOut[1]) / 2];
  const mid2In = [(wIn[0] + eIn[0]) / 2, (wIn[1] + eIn[1]) / 2];
  const mid1In = [(eIn[0] + sIn[0]) / 2, (eIn[1] + sIn[1]) / 2];

  const sleeveD = [
    `M ${sOut[0].toFixed(1)},${sOut[1].toFixed(1)}`,
    `L ${mid1Out[0].toFixed(1)},${mid1Out[1].toFixed(1)}`,
    `Q ${eOut[0].toFixed(1)},${eOut[1].toFixed(1)} ${mid2Out[0].toFixed(1)},${mid2Out[1].toFixed(1)}`,
    `L ${wOut[0].toFixed(1)},${wOut[1].toFixed(1)}`,
    `L ${wIn[0].toFixed(1)},${wIn[1].toFixed(1)}`,
    `L ${mid2In[0].toFixed(1)},${mid2In[1].toFixed(1)}`,
    `Q ${eIn[0].toFixed(1)},${eIn[1].toFixed(1)} ${mid1In[0].toFixed(1)},${mid1In[1].toFixed(1)}`,
    `L ${sIn[0].toFixed(1)},${sIn[1].toFixed(1)}`,
    'Z',
  ].join(' ');

  const highlightD = `M ${mid1Out[0].toFixed(1)},${mid1Out[1].toFixed(1)} Q ${(eOut[0] - bx * 2).toFixed(
    1
  )},${(eOut[1] - by * 2).toFixed(1)} ${mid2Out[0].toFixed(1)},${mid2Out[1].toFixed(1)}`;

  return { sleeveD, highlightD };
}

export default function AboutDeveloper3DAnimation({
  variant = 'desktop',
  className = '',
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const svgRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [anim, setAnim] = useState(() => computeAnimationState(0));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    mq.addListener(handler);
    return () => mq.removeListener(handler);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setAnim(computeAnimationState(0));
      return undefined;
    }

    let rafId = null;
    let isVisible = false;
    let startPerf = null;

    const tick = (now) => {
      if (!isVisible) return;
      if (startPerf === null) startPerf = now;
      setAnim(computeAnimationState(now - startPerf));
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (isVisible) return;
      isVisible = true;
      if (startPerf === null) startPerf = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      isVisible = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined' && svgRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && entry.isIntersecting) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(svgRef.current);
    } else {
      startLoop();
    }

    return () => {
      stopLoop();
      if (observer && svgRef.current) observer.unobserve(svgRef.current);
    };
  }, [reducedMotion]);

  const id = (name) => `${uid}-${name}`;

  const {
    lookAtViewer,
    waveArm,
    waveOsc,
    typingWeight,
    blink,
    breath,
    typeBeatA,
    typeBeatB,
    floatBubble1,
    floatBubble2,
    cursorVisible,
    codePulse,
  } = anim;

  const torsoY = breath * 0.85 + Math.abs(typeBeatA) * 0.38;

  // Expressive head turn: noticeably focused down-left toward laptop -> turns warmly toward viewer
  const headX = lookAtViewer * 4.2;
  const headY = torsoY * 0.85 - lookAtViewer * 1.6 + waveOsc * 0.65;
  const headTilt = -4.6 + lookAtViewer * 8.2 + waveOsc * 3.2 + typeBeatA * 0.38;

  // Pronounced 2.5D facial parallax inside cranium
  const faceParallaxX = -7.2 + lookAtViewer * 8.0;
  const faceParallaxY = 2.0 - lookAtViewer * 2.2;
  const leftEyeScaleX = 0.84 + lookAtViewer * 0.17;
  const rightEarShiftX = lookAtViewer * 2.4;
  const leftEarOpacity = Math.max(0, (lookAtViewer - 0.38) / 0.62);

  // Gaze vector: clearly aimed down-left at laptop vs front-center at viewer
  const gazeX = -2.8 + lookAtViewer * 2.9;
  const gazeY = 1.4 - lookAtViewer * 1.4;

  const browLift = -lookAtViewer * 1.6 - Math.max(0, waveOsc) * 0.4;
  const smileWidth = 7.4 + lookAtViewer * 4.4;
  const smileDepth = 2.3 + lookAtViewer * 3.2;

  const eyeOpenScaleY = Math.max(0.06, 1 - blink * 0.94);

  // Back/right hand tucked cleanly near keyboard behind laptop edge
  const backHandY = typeBeatB * 1.8;
  const backHandX = typeBeatA * 0.7;

  // Foreground arm seamless kinematics
  const sx = 335;
  const sy = 179 + torsoY;

  const ex = 315 + waveArm * 54 + waveOsc * 4.5 + typeBeatA * 0.9;
  const ey = 236 - waveArm * 24 + torsoY * 0.7 + Math.abs(typeBeatA) * 1.1;

  const wx = 263 + waveArm * 124 + waveOsc * 13.0 + typeBeatA * 1.1;
  const wy = 264 - waveArm * 102 + Math.abs(waveOsc) * 2.8 + typeBeatA * 1.8;

  const sleeve = buildOrganicSleevePath(sx, sy, ex, ey, wx, wy, 17, 13.0, 8.4);
  const wristAngle = (Math.atan2(wy - ey, wx - ex) * 180) / Math.PI;
  const waveHandAngle = 5 + waveOsc * 18;

  // Lift wrist gracefully before opening palm
  const typingLiftTilt = waveArm * -28;
  const typingHandOpacity = clamp01(1 - (waveArm - 0.2) / 0.3);
  const openHandOpacity = clamp01((waveArm - 0.28) / 0.34);

  const screenGlowOpacity = 0.18 + codePulse * 0.1 + typingWeight * 0.08;

  const defaultClass =
    variant === 'mobile'
      ? 'w-full h-auto object-contain select-none drop-shadow-sm pointer-events-none'
      : 'w-full h-auto max-h-[300px] sm:max-h-[360px] lg:max-h-[440px] object-contain drop-shadow-xs transition-transform duration-300 hover:scale-[1.02] select-none';

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 446 293"
      width="446"
      height="293"
      role="img"
      aria-label="Developer Working Illustration - Better Code Better Tomorrow"
      className={`${defaultClass} ${className}`.trim()}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id={id('softShadow')} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="3" floodColor="#072254" floodOpacity="0.13" />
        </filter>
        <filter id={id('bubbleShadow')} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="3.5" floodColor="#0a4ab8" floodOpacity="0.17" />
        </filter>
        <filter id={id('aoBlur')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
        <filter id={id('softGlow')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>

        {/* Character 3D Shading Gradients */}
        <radialGradient id={id('skin3d')} cx="38%" cy="32%" r="68%" fx="34%" fy="25%">
          <stop offset="0%" stopColor="#ffe4d1" />
          <stop offset="48%" stopColor="#ffc3a3" />
          <stop offset="84%" stopColor="#ee9d78" />
          <stop offset="100%" stopColor="#d9815d" />
        </radialGradient>

        <radialGradient id={id('skinHand3d')} cx="36%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#ffe5d4" />
          <stop offset="56%" stopColor="#ffc09f" />
          <stop offset="100%" stopColor="#e08c68" />
        </radialGradient>

        <radialGradient id={id('ear3d')} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#ffc8ab" />
          <stop offset="70%" stopColor="#ee9c78" />
          <stop offset="100%" stopColor="#d87f5b" />
        </radialGradient>

        <radialGradient id={id('cheekBlush')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff7c6e" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#ff8b7d" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ff8b7d" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={id('hair3d')} cx="36%" cy="24%" r="76%">
          <stop offset="0%" stopColor="#1b3e73" />
          <stop offset="36%" stopColor="#0a2046" />
          <stop offset="80%" stopColor="#03122c" />
          <stop offset="100%" stopColor="#01091a" />
        </radialGradient>

        <linearGradient id={id('hairSheen')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6596ed" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#2654a8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#03122c" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={id('iris3d')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2e1206" />
          <stop offset="60%" stopColor="#562812" />
          <stop offset="90%" stopColor="#80421e" />
          <stop offset="100%" stopColor="#1d0a03" />
        </radialGradient>

        <radialGradient id={id('hoodieBody3d')} cx="42%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#358aff" />
          <stop offset="38%" stopColor="#086bff" />
          <stop offset="80%" stopColor="#0050d4" />
          <stop offset="100%" stopColor="#003699" />
        </radialGradient>

        <linearGradient id={id('hoodCollar3d')} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#2f85ff" />
          <stop offset="55%" stopColor="#005ef0" />
          <stop offset="100%" stopColor="#003696" />
        </linearGradient>

        <linearGradient id={id('hoodInside3d')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#00266e" />
          <stop offset="100%" stopColor="#0041b0" />
        </linearGradient>

        <linearGradient id={id('sleeve3d')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3288ff" />
          <stop offset="52%" stopColor="#076aff" />
          <stop offset="100%" stopColor="#0041b5" />
        </linearGradient>

        <linearGradient id={id('backSleeve3d')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0055db" />
          <stop offset="100%" stopColor="#003394" />
        </linearGradient>

        {/* Scene Prop Gradients */}
        <linearGradient id={id('bubble1Grad')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#5aa4ff" />
          <stop offset="55%" stopColor="#2b84ff" />
          <stop offset="100%" stopColor="#1467eb" />
        </linearGradient>

        <linearGradient id={id('bubble2Grad')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2684ff" />
          <stop offset="60%" stopColor="#0066f5" />
          <stop offset="100%" stopColor="#0049c7" />
        </linearGradient>

        <linearGradient id={id('monitorGrad')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#03409c" />
          <stop offset="55%" stopColor="#01317a" />
          <stop offset="100%" stopColor="#012054" />
        </linearGradient>

        <linearGradient id={id('laptopLid3d')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#287ce0" />
          <stop offset="48%" stopColor="#165cb8" />
          <stop offset="100%" stopColor="#0a3478" />
        </linearGradient>

        <linearGradient id={id('laptopBase3d')} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#072252" />
          <stop offset="65%" stopColor="#0b3175" />
          <stop offset="100%" stopColor="#051b42" />
        </linearGradient>

        <linearGradient id={id('leafLight3d')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1599c7" />
          <stop offset="55%" stopColor="#0174a3" />
          <stop offset="100%" stopColor="#014d70" />
        </linearGradient>

        <linearGradient id={id('leafDark3d')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0884b0" />
          <stop offset="55%" stopColor="#026592" />
          <stop offset="100%" stopColor="#014161" />
        </linearGradient>

        <linearGradient id={id('pot3d')} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f0f6fc" />
          <stop offset="100%" stopColor="#d2e4f8" />
        </linearGradient>

        <linearGradient id={id('mug3d')} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#156df2" />
          <stop offset="42%" stopColor="#0052d4" />
          <stop offset="100%" stopColor="#00308a" />
        </linearGradient>

        <linearGradient id={id('bookBlue3d')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#5aa2ff" />
          <stop offset="50%" stopColor="#2679ff" />
          <stop offset="100%" stopColor="#0c52cc" />
        </linearGradient>

        <linearGradient id={id('bookRed3d')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="50%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>

        <clipPath id={id('eyeLeftClip')}>
          <path d="M-5.4,0.4 C-5.4,-4.4 5.4,-4.4 5.4,0.4 C5.4,4.4 -5.4,4.4 -5.4,0.4 Z" />
        </clipPath>
        <clipPath id={id('eyeRightClip')}>
          <path d="M-5.6,0.4 C-5.6,-4.6 5.6,-4.6 5.6,0.4 C5.6,4.6 -5.6,4.6 -5.6,0.4 Z" />
        </clipPath>
        <clipPath id={id('smileClip')}>
          <path
            d={`M${(-smileWidth * 0.62).toFixed(2)},-0.4 Q0,0.4 ${(smileWidth * 0.62).toFixed(
              2
            )},-0.4 Q0,${(smileDepth * 1.15).toFixed(2)} ${(-smileWidth * 0.62).toFixed(2)},-0.4 Z`}
          />
        </clipPath>
      </defs>

      {/* Subtle Ground Baseline */}
      <ellipse cx="226" cy="288.5" rx="212" ry="3.0" fill="#cfe2fb" opacity="0.68" />
      <rect x="6" y="286.6" width="434" height="1.6" rx="0.8" fill="#639fe8" opacity="0.65" />

      {/* Sparkles */}
      <g opacity="0.72">
        <path d="M111 41 V53 M105 47 H117" stroke="#85b9fb" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M412 2 V16 M405 9 H419" stroke="#85b9fb" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* Speech Bubble 1 */}
      <g transform={`translate(0, ${floatBubble1.toFixed(2)})`} filter={`url(#${id('bubbleShadow')})`}>
        <rect x="138" y="13" width="97" height="79" rx="10" fill={`url(#${id('bubble1Grad')})`} />
        <rect
          x="139"
          y="14"
          width="95"
          height="77"
          rx="9"
          fill="none"
          stroke="#9bcaff"
          strokeWidth="0.9"
          opacity="0.55"
        />
        <path d="M192 91 L204 103 L204 91 Z" fill="#1b70f0" />
        <text
          x="186.5"
          y="33"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="11.5"
          fontWeight="700"
          fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
          letterSpacing="0.1"
        >
          <tspan x="186.5" dy="0">Better</tspan>
          <tspan x="186.5" dy="14.5">Code</tspan>
          <tspan x="186.5" dy="14.5">Better</tspan>
          <tspan x="186.5" dy="14.5">Tomorrow</tspan>
        </text>
      </g>

      {/* Speech Bubble 2 */}
      <g transform={`translate(0, ${floatBubble2.toFixed(2)})`} filter={`url(#${id('bubbleShadow')})`}>
        <rect x="345" y="47" width="81" height="53" rx="8" fill={`url(#${id('bubble2Grad')})`} />
        <rect
          x="346"
          y="48"
          width="79"
          height="51"
          rx="7"
          fill="none"
          stroke="#6eb2ff"
          strokeWidth="0.9"
          opacity="0.5"
        />
        <path d="M353 99 L343 113 L364 99 Z" fill="#0056db" />
        <path d="M372 99 L367 109 L381 99 Z" fill="#0052d4" />
        <g stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M374 66 L365 73.5 L374 81" />
          <path d="M389 64 L382 83" />
          <path d="M396 66 L405 73.5 L396 81" />
        </g>
      </g>

      {/* Left Plant */}
      <g filter={`url(#${id('softShadow')})`}>
        <g stroke="#024d73" strokeWidth="1.7" fill="none" strokeLinecap="round">
          <path d="M46 234 Q42 190 42 130" />
          <path d="M46 234 Q24 202 18 175" />
          <path d="M47 234 Q63 200 66 155" />
          <path d="M47 234 Q68 220 67 205" />
          <path d="M45 234 Q30 220 26 206" />
        </g>
        <path d="M42 162 C25 148 21 116 32 95 C49 110 56 142 42 162 Z" fill={`url(#${id('leafDark3d')})`} />
        <path d="M42 161 Q35 128 32 97" stroke="#4cc4ec" strokeWidth="0.9" fill="none" opacity="0.55" />
        <path d="M38 202 C14 196 2 178 1 163 C21 164 38 182 38 202 Z" fill={`url(#${id('leafLight3d')})`} />
        <path d="M36 200 Q18 181 3 165" stroke="#5ed4fa" strokeWidth="0.9" fill="none" opacity="0.5" />
        <path d="M51 178 C53 151 71 131 87 125 C86 149 70 171 51 178 Z" fill={`url(#${id('leafLight3d')})`} />
        <path d="M52 176 Q70 150 85 127" stroke="#5ed4fa" strokeWidth="0.9" fill="none" opacity="0.5" />
        <path d="M54 218 C54 203 63 191 73 189 C73 203 65 215 54 218 Z" fill={`url(#${id('leafDark3d')})`} />
        <path d="M42 221 C32 212 24 202 22 193 C34 196 41 207 42 221 Z" fill={`url(#${id('leafDark3d')})`} />
        <path d="M25 241 L69 241 L64 274 L30 274 Z" fill={`url(#${id('pot3d')})`} stroke="#70a7eb" strokeWidth="1" />
        <rect x="22" y="234" width="50" height="8.5" rx="2" fill="#ffffff" stroke="#5c9ce8" strokeWidth="1" />
        <path d="M26 242.5 L68 242.5 L67.6 245 L26.4 245 Z" fill="#9bc2f2" opacity="0.55" />
        <path d="M26 274 L68 274 L65.5 287 L28.5 287 Z" fill="#013a8c" />
        <path d="M27 274 L43 274 L42 287 L28.5 287 Z" fill="#0853ba" opacity="0.65" />
      </g>

      {/* Background Monitor */}
      <g filter={`url(#${id('softShadow')})`}>
        <rect x="145" y="198" width="18" height="20" fill="#89b8f5" />
        <rect x="145" y="198" width="6" height="20" fill="#b4d4fc" opacity="0.7" />
        <rect x="106" y="123" width="116" height="77" rx="7" fill={`url(#${id('monitorGrad')})`} />
        <rect
          x="107"
          y="124"
          width="114"
          height="75"
          rx="6"
          fill="none"
          stroke="#357de0"
          strokeWidth="1"
          opacity="0.6"
        />
        <path d="M107 129 C107 125 110 124 114 124 L172 124 L132 199 L107 199 Z" fill="#ffffff" opacity="0.045" />
        <circle cx="114.5" cy="131.5" r="2.1" fill="#ff5f57" />
        <circle cx="121.5" cy="131.5" r="2.1" fill="#febc2e" />
        <circle cx="128.5" cy="131.5" r="2.1" fill="#28c840" />
        <rect x="210" y="130" width="5" height="3" rx="1" fill="#3a7de0" opacity="0.7" />

        <g opacity={0.85 + codePulse * 0.15}>
          <rect x="122" y="141" width="3" height="2.4" rx="1" fill="#3e7ad6" />
          <rect x="122" y="150" width="3" height="2.4" rx="1" fill="#3e7ad6" />
          <rect x="122" y="160" width="3" height="2.4" rx="1" fill="#3e7ad6" />
          <rect x="122" y="170" width="3" height="2.4" rx="1" fill="#3e7ad6" />
          <rect x="122" y="180" width="3" height="2.4" rx="1" fill="#3e7ad6" />

          <rect x="131" y="141" width="21" height="2.6" rx="1.3" fill="#ffffff" />
          <rect x="155" y="141" width="8" height="2.6" rx="1.3" fill="#46a3ff" />
          <rect x="135" y="150" width="51" height="2.8" rx="1.4" fill="#ffffff" />
          <rect x="135" y="160" width="34" height="2.8" rx="1.4" fill="#f7b7b7" />
          <rect x="172" y="160" width="3" height="2.8" rx="1.4" fill="#67b8ff" />
          <rect x="178" y="160" width="27" height="2.8" rx="1.4" fill="#39a2ff" />
          <rect x="135" y="170" width="23" height="2.8" rx="1.4" fill="#7be0ff" />
          <rect x="161" y="170" width="36" height="2.8" rx="1.4" fill="#ffffff" />
          <rect x="135" y="180" width="16" height="2.8" rx="1.4" fill="#ffffff" />
          <rect
            x="153"
            y="180"
            width={(22 + codePulse * 12).toFixed(1)}
            height="2.8"
            rx="1.4"
            fill="#1f8bff"
          />
          {cursorVisible && (
            <rect
              x={(177 + codePulse * 12).toFixed(1)}
              y="179"
              width="2"
              height="5"
              rx="0.6"
              fill="#72e3ff"
            />
          )}
        </g>
      </g>

      {/* 1. Back / Right Arm (tucked naturally down onto keyboard behind laptop) */}
      <g transform={`translate(${backHandX.toFixed(2)}, ${(torsoY + backHandY).toFixed(2)})`}>
        <path
          d="M254 180 C237 198 221 224 212 260 L232 266 C241 236 254 210 266 190 Z"
          fill={`url(#${id('backSleeve3d')})`}
        />
        <path
          d="M204 268 C207 262 218 263 222 268 C224 273 219 281 211 282 C204 282 201 274 204 268 Z"
          fill={`url(#${id('skinHand3d')})`}
        />
      </g>

      {/* 2. Hood & Torso */}
      <g transform={`translate(0, ${torsoY.toFixed(2)})`}>
        <path
          d="M270 144 C278 128 324 123 342 136 C354 146 358 159 351 168 C342 174 285 166 270 144 Z"
          fill={`url(#${id('hoodCollar3d')})`}
        />
        <path
          d="M275 147 C286 135 322 134 338 147 C344 154 337 165 316 167 C292 169 272 158 275 147 Z"
          fill={`url(#${id('hoodInside3d')})`}
        />

        <path
          d="M274 150 C252 159 239 190 232 225 C228 245 232 271 236 287 L366 287 C373 262 372 214 363 184 C356 158 341 146 322 145 Z"
          fill={`url(#${id('hoodieBody3d')})`}
        />

        <path
          d="M244 186 C252 173 267 168 279 178 C273 215 266 250 262 285 L237 285 C233 252 236 215 244 186 Z"
          fill="#63b1ff"
          opacity={screenGlowOpacity.toFixed(2)}
          filter={`url(#${id('softGlow')})`}
        />

        <path
          d="M326 146 C346 149 359 162 364 185 C370 212 371 248 366 281"
          fill="none"
          stroke="#75b6ff"
          strokeWidth="1.4"
          opacity="0.48"
          strokeLinecap="round"
        />

        <path
          d="M311 190 Q306 238 302 287 L330 287 Q327 238 318 190 Z"
          fill="#00389e"
          opacity="0.18"
        />

        <path
          d="M284 148 L311 151 L296 173 Z"
          fill="#f8fbff"
          stroke="#dbeafe"
          strokeWidth="0.6"
        />

        <path d="M276 132 L305 134 L303 160 C297 166 283 165 276 155 Z" fill="#f7ab89" />
        <ellipse
          cx="289"
          cy="141"
          rx="13.5"
          ry="6.5"
          fill="#c46b48"
          opacity="0.42"
          filter={`url(#${id('aoBlur')})`}
        />

        <path
          d="M268 144 C264 157 276 174 297 177 C320 179 341 166 347 154 C349 147 342 141 335 142 C328 149 313 161 297 161 C282 161 275 150 273 142 Z"
          fill={`url(#${id('hoodCollar3d')})`}
          stroke="#0044b8"
          strokeWidth="0.7"
        />
        <path
          d="M272 159 C280 171 297 175 315 172 C329 169 340 161 345 153"
          fill="none"
          stroke="#5ca7ff"
          strokeWidth="1.15"
          opacity="0.6"
          strokeLinecap="round"
        />

        <path
          d="M280 174 C279 189 278 205 278 216"
          stroke="#003594"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M280 174 C279 189 278 205 278 216"
          stroke="#55a1ff"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.7"
          fill="none"
        />
        <circle cx="278" cy="217" r="1.5" fill="#002b7a" />

        <path
          d="M308 175 C309 189 310 203 310 213"
          stroke="#003594"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M308 175 C309 189 310 203 310 213"
          stroke="#55a1ff"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.7"
          fill="none"
        />
        <circle cx="310" cy="214" r="1.5" fill="#002b7a" />
      </g>

      {/* 3. PIXAR-INSPIRED 3D HEAD (Cuter proportions, warm smiling D-mouth, 2.5D head turn) */}
      <g
        transform={`translate(${(284 + headX).toFixed(2)}, ${(112 + headY).toFixed(
          2
        )}) rotate(${headTilt.toFixed(2)}, 0, 32)`}
      >
        <path
          d="M-33,-22 C-39,-4 -32,12 -24,18 L24,20 C35,11 40,-11 34,-31 C27,-53 -24,-56 -33,-22 Z"
          fill="#020c1f"
        />

        <g opacity={leftEarOpacity.toFixed(2)} transform={`translate(${(-28 - rightEarShiftX * 0.35).toFixed(2)}, 3)`}>
          <ellipse cx="0" cy="0" rx="6.2" ry="9.0" fill={`url(#${id('ear3d')})`} />
          <path d="M-2,-4 C-4,0 -3,4 0,5" stroke="#c97250" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </g>

        {/* Slightly softer, rounder Pixar cranium */}
        <path
          d="M-29,-32 C-31,-9 -29,16 -13,29 C-3,36 9,36 18.5,29 C30.5,18 32.5,-10 29.5,-33 C26.5,-50 -25,-50 -29,-32 Z"
          fill={`url(#${id('skin3d')})`}
        />

        <path
          d="M-27,-6 C-27,10 -20,23 -9,30 C-16,20 -20,7 -21,-8 Z"
          fill="#a9d4ff"
          opacity={((1 - lookAtViewer * 0.65) * 0.22).toFixed(2)}
          filter={`url(#${id('aoBlur')})`}
        />

        <path
          d="M-28,-19 C-15,-13 7,-13 23,-19 C23,-31 -25,-32 -28,-19 Z"
          fill="#c96d49"
          opacity="0.28"
          filter={`url(#${id('aoBlur')})`}
        />

        {/* Facial Features */}
        <g transform={`translate(${faceParallaxX.toFixed(2)}, ${faceParallaxY.toFixed(2)})`}>
          <ellipse cx="-14" cy="10.5" rx="7.6" ry="4.4" fill={`url(#${id('cheekBlush')})`} />
          <ellipse cx="14" cy="10.5" rx="7.6" ry="4.4" fill={`url(#${id('cheekBlush')})`} />

          {/* Left Eye */}
          <g transform={`translate(-10.5, -0.5) scale(${leftEyeScaleX.toFixed(3)}, 1)`}>
            <ellipse cx="0" cy="0.2" rx="6.0" ry="5.5" fill="#d98866" opacity="0.2" />
            <g transform={`scale(1, ${eyeOpenScaleY.toFixed(3)})`}>
              <g clipPath={`url(#${id('eyeLeftClip')})`}>
                <path d="M-5.6,0.4 C-5.6,-4.6 5.6,-4.6 5.6,0.4 C5.6,4.6 -5.6,4.6 -5.6,0.4 Z" fill="#ffffff" />
                <path d="M-5.6,-1.6 A6,4 0 0,1 5.6,-1.6 L5.6,-5 L-5.6,-5 Z" fill="#dbe3ef" opacity="0.7" />
                <g transform={`translate(${gazeX.toFixed(2)}, ${gazeY.toFixed(2)})`}>
                  <circle cx="0" cy="0.2" r="4.1" fill={`url(#${id('iris3d')})`} />
                  <circle cx="0" cy="0.2" r="2.2" fill="#0d0705" />
                  <circle cx="-1.3" cy="-1.2" r="1.4" fill="#ffffff" />
                  <circle cx="1.3" cy="1.5" r="0.65" fill="#ffffff" opacity="0.85" />
                </g>
              </g>
              <path
                d="M-5.5,-0.5 C-3,-5.0 3,-5.0 5.5,-0.5"
                fill="none"
                stroke="#182238"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M-4.2,3.4 Q0,4.5 4.2,3.4"
                fill="none"
                stroke="#d68260"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.65"
              />
            </g>
            {blink > 0.6 && (
              <path
                d="M-5,0.8 Q0,2.6 5,0.8"
                fill="none"
                stroke="#3d241c"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Right Eye */}
          <g transform="translate(11.5, -0.5)">
            <ellipse cx="0" cy="0.2" rx="6.2" ry="5.7" fill="#d98866" opacity="0.2" />
            <g transform={`scale(1, ${eyeOpenScaleY.toFixed(3)})`}>
              <g clipPath={`url(#${id('eyeRightClip')})`}>
                <path d="M-5.8,0.4 C-5.8,-4.8 5.8,-4.8 5.8,0.4 C5.8,4.8 -5.8,4.8 -5.8,0.4 Z" fill="#ffffff" />
                <path d="M-5.8,-1.7 A6,4 0 0,1 5.8,-1.7 L5.8,-5 L-5.8,-5 Z" fill="#dbe3ef" opacity="0.7" />
                <g transform={`translate(${gazeX.toFixed(2)}, ${gazeY.toFixed(2)})`}>
                  <circle cx="0" cy="0.2" r="4.2" fill={`url(#${id('iris3d')})`} />
                  <circle cx="0" cy="0.2" r="2.25" fill="#0d0705" />
                  <circle cx="-1.3" cy="-1.2" r="1.45" fill="#ffffff" />
                  <circle cx="1.3" cy="1.5" r="0.65" fill="#ffffff" opacity="0.85" />
                </g>
              </g>
              <path
                d="M-5.7,-0.5 C-3,-5.2 3,-5.2 5.7,-0.5"
                fill="none"
                stroke="#182238"
                strokeWidth="2.15"
                strokeLinecap="round"
              />
              <path
                d="M-4.4,3.6 Q0,4.7 4.4,3.6"
                fill="none"
                stroke="#d68260"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.65"
              />
            </g>
            {blink > 0.6 && (
              <path
                d="M-5.2,0.8 Q0,2.6 5.2,0.8"
                fill="none"
                stroke="#3d241c"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Relaxed Confident Eyebrows */}
          <g transform={`translate(0, ${browLift.toFixed(2)})`}>
            <path
              d="M-16,-7.5 C-12.5,-9.8 -7,-9.8 -4.2,-8.0"
              fill="none"
              stroke="#0c172b"
              strokeWidth="3.0"
              strokeLinecap="round"
            />
            <path
              d="M5.2,-8.0 C8.2,-9.9 14,-9.8 17.5,-7.4"
              fill="none"
              stroke="#0c172b"
              strokeWidth="3.1"
              strokeLinecap="round"
            />
          </g>

          {/* Soft Pixar Nose */}
          <g transform={`translate(${(-0.4 + lookAtViewer * 1.2).toFixed(2)}, 4.8)`}>
            <path
              d="M-1.2,-2.2 C-2.8,2.2 -3.3,5.4 0.3,6.0 C3.4,6.4 4.4,3.6 2.9,0.8"
              fill="#f19c75"
              opacity="0.68"
            />
            <ellipse cx="0.2" cy="2.8" rx="2.4" ry="2.0" fill="#ffd9c4" opacity="0.72" />
            <path
              d="M-2.0,5.6 Q0.5,7.0 2.9,5.6"
              fill="none"
              stroke="#c46a49"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.65"
            />
          </g>

          {/* Warm D-Shaped Greeting Smile -> Relaxed Focused Smile */}
          <g transform="translate(0.8, 17.0)">
            {lookAtViewer > 0.45 ? (
              <g opacity={Math.min(1, (lookAtViewer - 0.45) / 0.35).toFixed(2)}>
                {/* Mouth Interior */}
                <path
                  d={`M${(-smileWidth * 0.62).toFixed(2)},-0.4 Q0,0.4 ${(smileWidth * 0.62).toFixed(
                    2
                  )},-0.4 Q0,${(smileDepth * 1.15).toFixed(2)} ${(-smileWidth * 0.62).toFixed(2)},-0.4 Z`}
                  fill="#6e1e1c"
                />
                {/* Soft Teeth & Tongue Inside Clipped Smile */}
                <g clipPath={`url(#${id('smileClip')})`}>
                  <ellipse cx="0" cy={smileDepth * 0.85} rx={smileWidth * 0.38} ry="2.6" fill="#eb6c6c" />
                  <rect
                    x={-smileWidth * 0.6}
                    y="-1"
                    width={smileWidth * 1.2}
                    height="2.7"
                    rx="1"
                    fill="#ffffff"
                  />
                </g>
                <path
                  d={`M${(-smileWidth * 0.62).toFixed(2)},-0.4 Q0,0.4 ${(smileWidth * 0.62).toFixed(
                    2
                  )},-0.4 Q0,${(smileDepth * 1.15).toFixed(2)} ${(-smileWidth * 0.62).toFixed(2)},-0.4 Z`}
                  fill="none"
                  stroke="#9c3f31"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <path
                d={`M${(-smileWidth * 0.65).toFixed(2)},-0.5 Q0,${smileDepth.toFixed(
                  2
                )} ${(smileWidth * 0.65).toFixed(2)},-0.5`}
                fill="none"
                stroke="#a84936"
                strokeWidth="2.0"
                strokeLinecap="round"
              />
            )}
            <path
              d="M-2.8,5.2 Q0,6.2 2.8,5.2"
              fill="none"
              stroke="#ffe2d0"
              strokeWidth="1.0"
              strokeLinecap="round"
              opacity="0.6"
            />
          </g>
        </g>

        {/* Near Ear */}
        <g transform={`translate(${(29 - rightEarShiftX).toFixed(2)}, 2.5)`}>
          <ellipse cx="0" cy="0" rx="7.0" ry="9.6" fill={`url(#${id('ear3d')})`} />
          <path d="M-2,-4.5 C2.5,-4.5 3.5,2 0.5,5.5" stroke="#c97250" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <circle cx="0.5" cy="1.2" r="2.0" fill="#d9815d" opacity="0.55" />
        </g>

        {/* Lush Sculpted 3D Hair Crown & Soft Temple Locks */}
        <g transform={`translate(${(faceParallaxX * 0.35).toFixed(2)}, 0)`}>
          <path
            d="M-34,-17 C-40,-34 -26,-51 -3,-54 C16,-56 33,-46 38,-27 C41,-14 36,-1 30,-1 C28,-12 24,-15 20,-13 C17,-20 11,-22 0,-19 C-13,-16 -26,-15 -34,-17 Z"
            fill={`url(#${id('hair3d')})`}
          />
          <path d="M-24,-22 C-17,-14 -6,-13 5,-21 C-3,-26 -16,-26 -24,-22 Z" fill="#071a3b" />
          <path d="M-31,-19 C-33,-11 -30,-4 -26,0 C-26,-7 -26,-13 -24,-18 Z" fill="#061634" />
          <path d="M17,-50 C23,-56 27,-53 25,-45 Z" fill="#0a2046" />
          <path d="M21,-15 L26,-2 C28,-3 30,-10 28,-18 Z" fill="#061634" />
          <path
            d="M-23,-36 C-10,-48 12,-48 26,-35 C14,-41 -9,-40 -23,-36 Z"
            fill={`url(#${id('hairSheen')})`}
          />
          <path
            d="M-12,-28 C-1,-34 12,-33 19,-25"
            fill="none"
            stroke="#467ad6"
            strokeWidth="1.8"
            opacity="0.34"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* FRONT LAPTOP */}
      <g filter={`url(#${id('softShadow')})`}>
        <path
          d="M172 280 L275 280 C278 280 278 287.5 274 287.5 L125 287.5 Z"
          fill={`url(#${id('laptopBase3d')})`}
        />
        <path d="M204 280.5 L269 280.5" stroke="#4795ff" strokeWidth="1.2" opacity="0.65" />

        <path
          d="M78 212 C77 212 76 213.5 76.5 215.5 L103 285.5 C103.8 287 105 287.5 107 287.5 L211 287.5 C212.5 287.5 213.2 286 212.5 284 L191 215.5 C190.2 213 188.5 212 186 212 Z"
          fill={`url(#${id('laptopLid3d')})`}
        />
        <path
          d="M78 212.8 L186 212.8 C188 212.8 189.2 213.8 190 216 L211.5 285.5"
          fill="none"
          stroke="#6eb3ff"
          strokeWidth="1.6"
          opacity="0.85"
          strokeLinecap="round"
        />
        <path d="M77.5 214.5 L104 285.5" fill="none" stroke="#4590ed" strokeWidth="1.3" opacity="0.65" />

        <circle cx="143" cy="251.5" r="10.2" fill="#3b8bf0" opacity="0.9" />
        <circle cx="142.2" cy="250.5" r="10.2" fill="none" stroke="#7dc1ff" strokeWidth="0.9" opacity="0.55" />
      </g>

      {/* FOREGROUND SEAMLESS SLEEVE & HAND (Hand rendered before sleeve cuff so wrist emerges naturally) */}
      <g>
        {/* 1) Typing Hand Pose */}
        {typingHandOpacity > 0.01 && (
          <g
            opacity={typingHandOpacity.toFixed(2)}
            transform={`translate(${wx.toFixed(2)}, ${wy.toFixed(2)}) rotate(${typingLiftTilt.toFixed(2)})`}
          >
            <path
              d="M4,-5.0 C-6,-7.0 -17,-6.5 -25,-1.5 C-31,2.5 -35,9.5 -32.5,14.5 C-30,17 -26,14 -22,10.5 C-19,15 -14,16 -9,13.5 C-3,14.5 5,12 7.5,5.5 C9,0.5 6.5,-3.5 4,-5.0 Z"
              fill={`url(#${id('skinHand3d')})`}
            />
            <g transform={`translate(0, ${(Math.sin((anim.t / 110) * Math.PI) * 1.3 * typingWeight).toFixed(2)})`}>
              <path
                d="M-23,1 C-28,5 -31.5,9.5 -29.5,13.5 C-27.5,15.5 -23,12 -20,7.5"
                fill={`url(#${id('skinHand3d')})`}
                stroke="#d6805c"
                strokeWidth="0.6"
              />
            </g>
            <g transform={`translate(0, ${(Math.cos((anim.t / 110) * Math.PI) * 1.3 * typingWeight).toFixed(2)})`}>
              <path
                d="M-18,3.5 C-22,7.5 -25.5,11.5 -23.5,15 C-21.5,16.5 -17.5,13 -15,8.5"
                fill={`url(#${id('skinHand3d')})`}
                stroke="#d6805c"
                strokeWidth="0.6"
              />
            </g>
            <path
              d="M-9.5,6.5 C-13.5,11 -17,15 -13,17.5 C-10,18.5 -6.5,14 -4.5,9.5"
              fill={`url(#${id('skinHand3d')})`}
              stroke="#d6805c"
              strokeWidth="0.6"
            />
            <ellipse cx="-13" cy="-1.2" rx="6.5" ry="2.0" fill="#ffe9d9" opacity="0.6" />
          </g>
        )}

        {/* 2) Open Waving 3D Hand ("Hi!") */}
        {openHandOpacity > 0.01 && (
          <g
            opacity={openHandOpacity.toFixed(2)}
            transform={`translate(${wx.toFixed(2)}, ${wy.toFixed(2)}) rotate(${waveHandAngle.toFixed(
              2
            )}) scale(${(0.88 + openHandOpacity * 0.14).toFixed(3)})`}
            filter={`url(#${id('softShadow')})`}
          >
            {/* Wrist stem tucked cleanly inside cuff */}
            <path
              d={[
                'M -6,7',
                'L -6,2',
                'C -8,-3 -10,-6 -13,-10',
                'C -16,-13 -20,-15 -18.5,-18.5',
                'C -17,-21.5 -13,-19 -10.5,-14.5',
                'C -11,-22 -12.5,-30 -10,-32.5',
                'C -7.5,-34.5 -5,-31.5 -4.2,-20.5',
                'C -4,-28 -4.2,-36.5 -1.2,-37.5',
                'C 1.8,-38 2.8,-30 2.4,-20',
                'C 4,-27.5 5.5,-34.5 8,-34',
                'C 10.5,-33.5 10.2,-25.5 8,-18',
                'C 10.5,-24 12.8,-28.5 15,-27.5',
                'C 17.2,-26.5 16,-19.5 12,-12',
                'C 11.5,-5 9.5,1 6,3',
                'L 6,7 Z',
              ].join(' ')}
              fill={`url(#${id('skinHand3d')})`}
            />
            <g stroke="#d8825e" strokeWidth="0.85" fill="none" strokeLinecap="round" opacity="0.65">
              <path d="M-4.3,-18.5 Q-4,-14 -3.8,-12" />
              <path d="M2.3,-18.5 Q2.2,-14 2.0,-12" />
              <path d="M7.9,-17.0 Q7.4,-13.5 6.8,-11.5" />
              <path d="M-6,-9 Q1,-11 6,-5.5" opacity="0.8" />
            </g>
            <ellipse cx="0.5" cy="-9.5" rx="5.5" ry="4.8" fill="#ffe9da" opacity="0.46" />
          </g>
        )}

        {/* Continuous Bezier Sleeve Over Wrist */}
        <path d={sleeve.sleeveD} fill={`url(#${id('sleeve3d')})`} />
        <path
          d={sleeve.highlightD}
          fill="none"
          stroke="#6fb5ff"
          strokeWidth="2.0"
          opacity="0.48"
          strokeLinecap="round"
        />
        <g transform={`translate(${wx.toFixed(2)}, ${wy.toFixed(2)}) rotate(${wristAngle.toFixed(2)})`}>
          <rect
            x="-6.5"
            y="-8.4"
            width="6.8"
            height="16.8"
            rx="3.0"
            fill="#0052db"
            stroke="#59a4ff"
            strokeWidth="0.7"
          />
        </g>
      </g>

      {/* Right Element: Books & Coffee Mug */}
      <g filter={`url(#${id('softShadow')})`}>
        <rect x="363" y="270" width="77" height="17" rx="3.5" fill={`url(#${id('bookRed3d')})`} />
        <rect x="368" y="273" width="72" height="11" rx="2" fill="#ffffff" />
        <path d="M368 271.2 L437 271.2" stroke="#fca5a5" strokeWidth="0.9" opacity="0.55" />

        <rect x="368" y="253" width="69" height="17" rx="4.5" fill={`url(#${id('bookBlue3d')})`} />
        <rect x="371" y="256" width="61" height="11" rx="2" fill="#ffffff" />
        <path d="M432 253 C436 253 438 256 438 261.5 C438 267 436 270 432 270 Z" fill="#1761d9" />
        <path d="M372 254.2 L431 254.2" stroke="#85beff" strokeWidth="1" opacity="0.7" />

        <ellipse cx="408" cy="253.5" rx="14" ry="2.2" fill="#002b7a" opacity="0.32" />

        <path
          d="M420 227 C429 227 432 232 431 238 C430 244 425 246 419 245"
          fill="none"
          stroke="#0044b8"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <path
          d="M389 221.5 L423 221.5 L420 248.5 C419.5 251.5 417 253 413 253 L399 253 C395 253 392.5 251.5 392 248.5 Z"
          fill={`url(#${id('mug3d')})`}
        />
        <ellipse cx="406" cy="221.5" rx="17" ry="2.4" fill="#1b74f5" />
        <ellipse cx="406" cy="221.5" rx="14.5" ry="1.4" fill="#00266b" />
        <path d="M393.5 225 L395.5 249" stroke="#6db2ff" strokeWidth="2.4" opacity="0.45" strokeLinecap="round" />

        <g opacity="0.32" stroke="#9ec7ff" strokeWidth="1.3" fill="none" strokeLinecap="round">
          <path d={`M402 ${(216 + breath * 1.4).toFixed(1)} Q399 211 403 ${(206 + breath * 1.2).toFixed(1)}`} />
          <path d={`M410 ${(215 - breath * 1.2).toFixed(1)} Q413 210 409 ${(205 - breath * 1.0).toFixed(1)}`} />
        </g>
      </g>
    </svg>
  );
}
