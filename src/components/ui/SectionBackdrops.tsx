import { useId, useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';
import { useReducedMotion } from '../../lib/hooks';

const MASK_RADIAL = {
  WebkitMaskImage: 'radial-gradient(ellipse 94% 88% at 50% 50%, #000 52%, transparent 100%)',
  maskImage: 'radial-gradient(ellipse 94% 88% at 50% 50%, #000 52%, transparent 100%)',
};

const MASK_VERTICAL = {
  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%)',
  maskImage: 'linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%)',
};

/** 1. CarrierPartners: sweeping air-corridor contrails & carrier handoff pulses. */
export function AirCorridorsBackdrop() {
  const uid = useId().replace(/:/g, '');
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<SVGSVGElement>(null);
  const reduceMotion = useReducedMotion();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          layer.current,
          { xPercent: -3 },
          {
            xPercent: 3,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const lanes = [
    { id: 'c1', d: 'M -60 220 C 280 120, 620 260, 1260 90', gold: true, dur: '11s', begin: '-2s' },
    { id: 'c2', d: 'M -60 280 C 320 200, 740 310, 1260 175', gold: false, dur: '14s', begin: '-7s' },
    { id: 'c3', d: 'M -60 150 C 260 80, 680 175, 1260 40', gold: false, dur: '16s', begin: '-4s' },
  ];

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      style={MASK_RADIAL}
      aria-hidden="true"
    >
      <svg ref={layer} viewBox="0 0 1200 360" preserveAspectRatio="xMidYMid slice" className="h-full w-full scale-105">
        <defs>
          {lanes.map((l) => (
            <path key={l.id} id={`${uid}-${l.id}`} d={l.d} />
          ))}
        </defs>
        <g fill="none" strokeLinecap="round">
          {lanes.map((l, i) => (
            <path
              key={l.id}
              d={l.d}
              stroke={l.gold ? 'rgba(168,135,31,0.22)' : 'rgba(6,27,54,0.08)'}
              strokeWidth={l.gold ? '1.3' : '1'}
              className="map-route-dash"
              style={reduceMotion ? { strokeDasharray: '6 10' } : { strokeDasharray: '6 10', animationDelay: `${-i * 4}s` }}
            />
          ))}
        </g>
        {!reduceMotion &&
          lanes.map((l) => (
            <g key={`p-${l.id}`}>
              <circle r={l.gold ? '3' : '2.2'} fill={l.gold ? 'rgba(168,135,31,0.55)' : 'rgba(6,27,54,0.22)'} />
              <circle r={l.gold ? '7' : '5'} fill={l.gold ? 'rgba(212,175,55,0.16)' : 'rgba(6,27,54,0.06)'} />
              <animateMotion dur={l.dur} begin={l.begin} repeatCount="indefinite" rotate="auto">
                <mpath href={`#${uid}-${l.id}`} />
              </animateMotion>
            </g>
          ))}
      </svg>
    </div>
  );
}

/** 2. Services: crisp architectural parcel-grid with registration ticks & subtle scroll parallax. */
export function ParcelGridBackdrop() {
  const uid = useId().replace(/:/g, '');
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          grid.current,
          { yPercent: -4 },
          {
            yPercent: 4,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      style={MASK_VERTICAL}
      aria-hidden="true"
    >
      <svg ref={grid} viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full scale-105">
        <defs>
          <pattern id={`${uid}-grid`} width="96" height="96" patternUnits="userSpaceOnUse">
            <path d="M 96 0 L 0 0 0 96" fill="none" stroke="rgba(6,27,54,0.04)" strokeWidth="1" />
            <path d="M -4 0 L 4 0 M 0 -4 L 0 4" stroke="rgba(168,135,31,0.28)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="900" fill={`url(#${uid}-grid)`} />
        <line x1="-100" y1="740" x2="1300" y2="140" stroke="rgba(212,175,55,0.14)" strokeWidth="1.2" strokeDasharray="4 10" />
        <line x1="120" y1="900" x2="1260" y2="380" stroke="rgba(6,27,54,0.07)" strokeWidth="1" strokeDasharray="3 9" />
      </svg>
    </div>
  );
}

/** 3. WhyWera: dark orbital radar compass rings & telemetry beacons. */
export function OrbitalRadarBackdrop() {
  const root = useRef<HTMLDivElement>(null);
  const groupRef = useRef<SVGGElement>(null);
  const reduceMotion = useReducedMotion();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          groupRef.current,
          { y: -28 },
          {
            y: 28,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const beacons = [
    { x: 260, y: 210, delay: '0s' },
    { x: 960, y: 270, delay: '1.1s' },
    { x: 410, y: 650, delay: '2.2s' },
    { x: 840, y: 610, delay: '0.7s' },
  ];

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      style={MASK_RADIAL}
      aria-hidden="true"
    >
      <svg viewBox="0 0 1200 820" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <g ref={groupRef}>
          {/* Concentric rotating orbital rings */}
          <g transform="translate(600, 410)">
            <circle r="190" fill="none" stroke="rgba(212,175,55,0.14)" strokeWidth="1" strokeDasharray="2 8" />
            <g className={reduceMotion ? '' : 'radar-spin-slow'}>
              <circle r="290" fill="none" stroke="rgba(159,183,211,0.11)" strokeWidth="1" strokeDasharray="10 14 2 14" />
              <circle cx="290" cy="0" r="3" fill="rgba(232,205,115,0.55)" />
              <circle cx="-290" cy="0" r="2.2" fill="rgba(159,183,211,0.38)" />
            </g>
            <g className={reduceMotion ? '' : 'radar-spin-reverse'}>
              <circle r="410" fill="none" stroke="rgba(212,175,55,0.12)" strokeWidth="1.1" strokeDasharray="4 12" />
              <path d="M 0 -410 A 410 410 0 0 1 290 -290" fill="none" stroke="rgba(232,205,115,0.34)" strokeWidth="1.6" />
            </g>
            <circle r="540" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          </g>

          {/* Telemetry coordinate crosshairs & pulsing beacons */}
          {beacons.map((b, i) => (
            <g key={i} transform={`translate(${b.x}, ${b.y})`}>
              {!reduceMotion && (
                <circle
                  r="4"
                  fill="none"
                  stroke="rgba(232,205,115,0.38)"
                  strokeWidth="1"
                  className="map-hub-pulse"
                  style={{ animationDelay: b.delay }}
                />
              )}
              <path d="M -6 0 L 6 0 M 0 -6 L 0 6" stroke="rgba(212,175,55,0.32)" strokeWidth="1" />
              <circle r="2" fill="rgba(232,205,115,0.65)" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** 4. About: editorial parcel wireframes & logistics blueprint lines with dual-speed scroll drift. */
export function LogisticsBlueprintBackdrop() {
  const root = useRef<HTMLDivElement>(null);
  const slowLayer = useRef<SVGGElement>(null);
  const fastLayer = useRef<SVGGElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          slowLayer.current,
          { y: -32 },
          { y: 32, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
        gsap.fromTo(
          fastLayer.current,
          { y: 48, rotate: -2 },
          {
            y: -48,
            rotate: 2,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      style={MASK_VERTICAL}
      aria-hidden="true"
    >
      <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        {/* Background blueprint guidelines */}
        <g ref={slowLayer} fill="none">
          <path d="M -80 620 L 1280 180" stroke="rgba(6,27,54,0.06)" strokeWidth="1" strokeDasharray="6 8" />
          <path d="M -80 710 L 1280 270" stroke="rgba(168,135,31,0.14)" strokeWidth="1" strokeDasharray="3 9" />
          <circle cx="980" cy="180" r="140" stroke="rgba(6,27,54,0.045)" strokeWidth="1" />
          <circle cx="980" cy="180" r="95" stroke="rgba(168,135,31,0.12)" strokeWidth="1" strokeDasharray="4 6" />
        </g>

        {/* Isometric parcel wireframes & shipping stamp motifs */}
        <g ref={fastLayer} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Isometric box 1 (top right) */}
          <g transform="translate(1030, 160) scale(1.15)" stroke="rgba(6,27,54,0.1)">
            <polygon points="0,-28 28,-14 0,0 -28,-14" />
            <polygon points="-28,-14 0,0 0,32 -28,18" />
            <polygon points="28,-14 0,0 0,32 28,18" />
            <line x1="-14" y1="-21" x2="14" y2="-7" stroke="rgba(168,135,31,0.28)" />
          </g>
          {/* Isometric box 2 (lower center-left) */}
          <g transform="translate(520, 620) scale(0.9)" stroke="rgba(6,27,54,0.08)">
            <polygon points="0,-28 28,-14 0,0 -28,-14" />
            <polygon points="-28,-14 0,0 0,32 -28,18" />
            <polygon points="28,-14 0,0 0,32 28,18" />
            <line x1="-14" y1="-21" x2="14" y2="-7" stroke="rgba(168,135,31,0.22)" />
          </g>
          {/* Minimalist airmail chevron emblem */}
          <g transform="translate(690, 110)" stroke="rgba(168,135,31,0.24)" strokeWidth="1.2">
            <rect x="-28" y="-16" width="56" height="32" rx="4" />
            <path d="M -28 -14 L 0 4 L 28 -14" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/** 5. FAQ: serene jet-stream contour waves drifting across the snow backdrop. */
export function JetStreamWavesBackdrop() {
  const root = useRef<HTMLDivElement>(null);
  const waveGroup = useRef<SVGGElement>(null);
  const reduceMotion = useReducedMotion();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          waveGroup.current,
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const waves = [
    { d: 'M -120 180 C 260 90, 560 270, 940 160 C 1140 100, 1260 150, 1340 130', gold: false, delay: '0s' },
    { d: 'M -120 260 C 240 175, 580 340, 960 230 C 1160 170, 1260 220, 1340 200', gold: true, delay: '-4s' },
    { d: 'M -120 430 C 280 350, 620 510, 980 390 C 1160 330, 1260 375, 1340 360', gold: false, delay: '-8s' },
    { d: 'M -120 510 C 300 430, 640 590, 1000 470 C 1180 410, 1270 450, 1340 435', gold: true, delay: '-2s' },
  ];

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      style={MASK_RADIAL}
      aria-hidden="true"
    >
      <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full scale-105">
        <g ref={waveGroup} fill="none" strokeLinecap="round">
          {waves.map((w, i) => (
            <path
              key={i}
              d={w.d}
              stroke={w.gold ? 'rgba(168,135,31,0.2)' : 'rgba(6,27,54,0.08)'}
              strokeWidth={w.gold ? '1.25' : '1'}
              strokeDasharray={w.gold ? '5 9' : 'none'}
              className={reduceMotion ? '' : 'jet-wave-float'}
              style={reduceMotion ? undefined : { animationDelay: w.delay }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
