import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../themes';
import type { ThemeId } from '../types';

type ConfettiBurstProps = {
  triggerKey: string | null;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  color: string;
  shape: 'rect' | 'circle';
  alpha: number;
};

const PALETTES: Record<ThemeId, readonly string[]> = {
  a: ['#B4411F', '#D99B26', '#4E7A51', '#8FB366', '#2A1D16', '#E07A5F'],
  b: ['#FF2A92', '#00A69C', '#FFD23F', '#FF8A65', '#3A5BFF', '#141414'],
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createBurstParticles(
  width: number,
  height: number,
  colors: readonly string[],
): Particle[] {
  const particles: Particle[] = [];
  const total = 96;
  const originY = Math.min(height * 0.28, 220);

  for (let i = 0; i < total; i++) {
    const group = i % 3;
    const isLeft = group === 0;
    const isRight = group === 1;

    const x = isLeft
      ? width * (0.12 + Math.random() * 0.14)
      : isRight
        ? width * (0.74 + Math.random() * 0.14)
        : width * (0.3 + Math.random() * 0.4);

    const baseVx = isLeft ? 3.5 + Math.random() * 6 : isRight ? -(3.5 + Math.random() * 6) : (Math.random() - 0.5) * 6;
    const baseVy = isLeft || isRight ? -(6 + Math.random() * 7) : -(4 + Math.random() * 6);

    particles.push({
      x,
      y: originY + (Math.random() - 0.5) * 32,
      vx: baseVx,
      vy: baseVy,
      size: 6 + Math.random() * 6,
      aspect: 0.45 + Math.random() * 0.55,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.18,
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: 0.08 + Math.random() * 0.12,
      color: colors[i % colors.length],
      shape: i % 5 === 0 ? 'circle' : 'rect',
      alpha: 1,
    });
  }

  return particles;
}

export function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!triggerKey || prefersReducedMotion()) {
      setActive(false);
      return;
    }
    setActive(true);
  }, [triggerKey]);

  useEffect(() => {
    if (!active || !triggerKey) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const particles = createBurstParticles(width, height, PALETTES[theme]);
    const startTime = performance.now();
    const durationMs = 3000;
    let lastTime = startTime;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min((now - lastTime) / 16.667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const fadeProgress = elapsed > 2000 ? Math.min(1, (elapsed - 2000) / 1000) : 0;
      let anyVisible = false;

      for (const p of particles) {
        p.vx *= 0.985 ** dt;
        p.vy = p.vy * (0.99 ** dt) + 0.24 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.tilt += p.tiltSpeed * dt;
        p.alpha = Math.max(0, 1 - fadeProgress);

        if (p.alpha <= 0.01 || p.y > height + 40) {
          continue;
        }
        anyVisible = true;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        const flutter = Math.max(0.2, Math.abs(Math.cos(p.tilt)));
        ctx.scale(1, flutter);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const w = p.size;
          const h = p.size * p.aspect;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();
      }

      if (elapsed < durationMs && anyVisible) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        setActive(false);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, triggerKey, theme]);

  if (!active) return null;

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />;
}
