import React, { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../utils/assetUrl';
import { createVideoMatteCompositor } from '../../utils/videoMatteCompositor';

/**
 * Displays the user's original silent, automatically looping animation video in the
 * exact About section right-side slot with zero visible box, card, border, or rounded
 * container, compositing away the studio backdrop so the character blends naturally
 * into the page's pure white background.
 */
export default function AboutDeveloper3DAnimation({
  variant = 'desktop',
  className = '',
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [isDesktopViewport, setIsDesktopViewport] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return variant === 'desktop';
    }
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [matteUnavailable, setMatteUnavailable] = useState(false);

  const isActiveVariant =
    (variant === 'desktop' && isDesktopViewport) ||
    (variant === 'mobile' && !isDesktopViewport);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onDesktopChange = (e) => setIsDesktopViewport(e.matches);
    const onMotionChange = (e) => setReducedMotion(e.matches);

    setIsDesktopViewport(mqDesktop.matches);
    setReducedMotion(mqMotion.matches);

    if (typeof mqDesktop.addEventListener === 'function') {
      mqDesktop.addEventListener('change', onDesktopChange);
      mqMotion.addEventListener('change', onMotionChange);
      return () => {
        mqDesktop.removeEventListener('change', onDesktopChange);
        mqMotion.removeEventListener('change', onMotionChange);
      };
    }

    mqDesktop.addListener(onDesktopChange);
    mqMotion.addListener(onMotionChange);
    return () => {
      mqDesktop.removeListener(onDesktopChange);
      mqMotion.removeListener(onMotionChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!video) return undefined;

    const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;

    if (isJsdom) return undefined;

    const compositor = canvas ? createVideoMatteCompositor(video, canvas) : null;
    if (!compositor && canvas) {
      setMatteUnavailable(true);
    }

    let cancelled = false;
    let rafId = null;
    let vfcId = null;
    let inViewport = true;
    let lastMediaTime = -1;

    const syncCanvasSize = () => {
      if (!compositor) return;
      compositor.resize(video.videoWidth || 1920, video.videoHeight || 1080);
    };
    syncCanvasSize();

    const safePause = () => {
      if (!video.paused && typeof video.pause === 'function') {
        try {
          video.pause();
        } catch {
          // Ignore pause race on unmounted media
        }
      }
    };

    const drawLatest = (force = false) => {
      if (cancelled || !compositor) return;
      if (force || video.currentTime !== lastMediaTime) {
        lastMediaTime = video.currentTime;
        compositor.renderFrame();
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (vfcId !== null && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(vfcId);
        vfcId = null;
      }
    };

    const scheduleFrame = () => {
      if (cancelled || !isActiveVariant || !inViewport || reducedMotion) return;

      if (typeof video.requestVideoFrameCallback === 'function') {
        vfcId = video.requestVideoFrameCallback(() => {
          vfcId = null;
          drawLatest(true);
          scheduleFrame();
        });
      } else {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          drawLatest(false);
          scheduleFrame();
        });
      }
    };

    const syncPlayback = () => {
      const visible = isActiveVariant && inViewport && (container?.offsetParent !== null);
      if (visible && !reducedMotion) {
        if (typeof video.play === 'function') {
          const p = video.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
        drawLatest(true);
        if (rafId === null && vfcId === null) scheduleFrame();
      } else {
        stopLoop();
        safePause();
        if (visible && reducedMotion) drawLatest(true);
      }
    };

    const onLoadedData = () => {
      syncCanvasSize();
      drawLatest(true);
    };

    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('seeked', onLoadedData);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      resizeObserver = new ResizeObserver(() => {
        syncCanvasSize();
        drawLatest(true);
      });
      resizeObserver.observe(container);
    }

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined' && container) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.target === container) {
              inViewport = entry.isIntersecting;
              syncPlayback();
            }
          });
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(container);
    }

    syncPlayback();

    return () => {
      cancelled = true;
      stopLoop();
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('seeked', onLoadedData);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      safePause();
    };
  }, [isActiveVariant, reducedMotion]);

  const containerClass =
    variant === 'mobile'
      ? `w-full aspect-video relative select-none pointer-events-none ${className}`.trim()
      : `w-full lg:-ml-[7%] lg:-mr-[7%] lg:min-w-[114%] xl:-ml-[8%] xl:-mr-[12%] xl:min-w-[120%] aspect-video max-h-[300px] sm:max-h-[360px] lg:max-h-[340px] relative select-none ${className}`.trim();

  return (
    <div
      ref={containerRef}
      className={containerClass}
      style={{ background: 'transparent' }}
      aria-label="Developer Working Animation - Better Code Better Tomorrow"
    >
      <video
        ref={videoRef}
        src={assetUrl('about-developer-video.mp4')}
        width="1920"
        height="1080"
        autoPlay={!reducedMotion}
        loop
        muted
        playsInline
        disablePictureInPicture
        preload="auto"
        className={
          matteUnavailable
            ? 'w-full h-full object-contain block'
            : 'absolute w-px h-px opacity-0 pointer-events-none'
        }
        style={matteUnavailable ? { background: 'transparent' } : undefined}
      />
      {!matteUnavailable && isActiveVariant && (
        <canvas
          ref={canvasRef}
          width="1920"
          height="1080"
          className="w-full h-full block select-none"
          style={{ background: 'transparent' }}
        />
      )}
    </div>
  );
}
