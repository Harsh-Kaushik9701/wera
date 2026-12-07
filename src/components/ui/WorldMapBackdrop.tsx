import { useId, useRef } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import land110 from 'world-atlas/land-110m.json';
import { gsap, useGSAP } from '../../lib/gsap';
import { useReducedMotion } from '../../lib/hooks';

const MAP_W = 1200;
const MAP_H = 580;
const LAT_MAX = 82;
const LAT_MIN = -58;

function project(lat: number, lng: number): [number, number] {
  const clamped = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
  const x = ((lng + 180) / 360) * MAP_W;
  const y = ((LAT_MAX - clamped) / (LAT_MAX - LAT_MIN)) * MAP_H;
  return [x, y];
}

let cachedLandPath: string | null = null;

function getWorldLandPath(): string {
  if (cachedLandPath) return cachedLandPath;

  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const fc = feature(topo, topo.objects.land) as unknown as FeatureCollection<Polygon | MultiPolygon>;
  const parts: string[] = [];

  for (const f of fc.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      for (const ring of poly) {
        if (ring.length < 3) continue;
        // Skip Antarctica polygons below -60° so the bottom of the map frames the populated continents cleanly
        if (ring.every(([, lat]) => lat < -60)) continue;

        let prev = ring[0][0];
        let shift = 0;
        let sub = '';
        for (let i = 0; i < ring.length; i++) {
          const [rawLng, lat] = ring[i];
          if (rawLng - prev > 180) shift -= 360;
          else if (rawLng - prev < -180) shift += 360;
          prev = rawLng;
          const [x, y] = project(lat, rawLng + shift);
          sub += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        parts.push(`${sub}Z`);
      }
    }
  }

  cachedLandPath = parts.join('');
  return cachedLandPath;
}

type Hub = {
  id: string;
  label: string;
  x: number;
  y: number;
  primary?: boolean;
};

const HUBS: Hub[] = [
  { id: 'victoria', label: 'Canada Hub', ...coords(48.43, -123.36), primary: true },
  { id: 'nyc', label: 'North America East', ...coords(40.7, -74.0) },
  { id: 'brazil', label: 'South America', ...coords(-23.5, -46.6) },
  { id: 'london', label: 'Europe', ...coords(51.5, -0.1) },
  { id: 'dubai', label: 'Middle East', ...coords(25.2, 55.3) },
  { id: 'nairobi', label: 'Africa', ...coords(-1.3, 36.8) },
  { id: 'india', label: 'India Hub', ...coords(30.0, 76.5), primary: true },
  { id: 'singapore', label: 'Southeast Asia', ...coords(1.35, 103.8) },
  { id: 'tokyo', label: 'East Asia', ...coords(35.7, 139.7) },
  { id: 'queensland', label: 'Australia Hub', ...coords(-27.6, 152.9), primary: true },
];

function coords(lat: number, lng: number) {
  const [x, y] = project(lat, lng);
  return { x: Math.round(x), y: Math.round(y) };
}

type FlightRoute = {
  id: string;
  d: string;
  dur: string;
  begin: string;
  scale: number;
  accent?: boolean;
};

const ROUTES: FlightRoute[] = [
  {
    id: 'na-eu',
    d: 'M 353 171 Q 475 68 600 126',
    dur: '18s',
    begin: '-5s',
    scale: 1.05,
  },
  {
    id: 'eu-in',
    d: 'M 600 126 Q 740 90 855 215',
    dur: '16s',
    begin: '-11s',
    scale: 1.15,
    accent: true,
  },
  {
    id: 'in-au',
    d: 'M 855 215 Q 1030 265 1110 454',
    dur: '20s',
    begin: '-7s',
    scale: 1.2,
    accent: true,
  },
  {
    id: 'global-arc',
    d: 'M 190 135 Q 620 14 1066 192',
    dur: '28s',
    begin: '-16s',
    scale: 0.95,
  },
  {
    id: 'dubai-sa',
    d: 'M 445 437 Q 615 315 784 235',
    dur: '22s',
    begin: '-13s',
    scale: 1,
  },
  {
    id: 'af-sg',
    d: 'M 723 345 Q 840 278 946 334',
    dur: '17s',
    begin: '-3s',
    scale: 0.9,
  },
];

const PLANE_PATH =
  'M 11 0 C 9 -1.2 5 -1.4 2 -1.4 L -3.5 -10 L -5.5 -10 L -2.2 -1.4 L -7 -1.2 L -9.2 -4.2 L -10.8 -4.2 L -9.2 0 L -10.8 4.2 L -9.2 4.2 L -7 1.2 L -2.2 1.4 L -5.5 10 L -3.5 10 L 2 1.4 C 5 1.4 9 1.2 11 0 Z';

const PIN_PATH =
  'M 0 0 C -4.2 -5.2 -7 -8.8 -7 -12.6 A 7 7 0 1 1 7 -12.6 C 7 -8.8 4.2 -5.2 0 0 Z M 2.6 -12.6 A 2.6 2.6 0 1 0 -2.6 -12.6 A 2.6 2.6 0 1 0 2.6 -12.6 Z';

type WorldMapBackdropProps = {
  tone?: 'light' | 'dark';
  /** 'solid' renders smooth continent silhouettes; 'dotted' uses a halftone dot matrix. */
  mapStyle?: 'solid' | 'dotted';
  /** Shifts visibility subtly so light content sections stay effortless to read. */
  intensity?: 'soft' | 'medium';
  /** Adds subtle scroll-linked vertical parallax to the map layer. */
  parallax?: boolean;
  className?: string;
};

/** Subtle animated world map watermark with dashed flight routes, flying planes, and hub pins. */
export function WorldMapBackdrop({
  tone = 'light',
  mapStyle = 'solid',
  intensity = 'medium',
  parallax = true,
  className = '',
}: WorldMapBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const reduceMotion = useReducedMotion();
  const landPath = getWorldLandPath();

  useGSAP(
    () => {
      if (!parallax) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          svgRef.current,
          { yPercent: -5, scale: 1.08 },
          {
            yPercent: 5,
            scale: 1.08,
            ease: 'none',
            scrollTrigger: { trigger: rootRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [parallax] },
  );

  const isDark = tone === 'dark';
  const soft = intensity === 'soft';

  const landFill = isDark
    ? soft
      ? 'rgba(159, 183, 211, 0.045)'
      : 'rgba(159, 183, 211, 0.075)'
    : soft
      ? 'rgba(6, 27, 54, 0.036)'
      : 'rgba(6, 27, 54, 0.055)';
  const dotFill = isDark ? 'rgba(159, 183, 211, 0.24)' : 'rgba(6, 27, 54, 0.17)';
  const landStroke = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(6, 27, 54, 0.05)';
  const routeStroke = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(6, 27, 54, 0.13)';
  const accentRouteStroke = isDark ? 'rgba(212, 175, 55, 0.34)' : 'rgba(168, 135, 31, 0.24)';
  const planeFill = isDark ? 'rgba(232, 205, 115, 0.62)' : 'rgba(6, 27, 54, 0.26)';
  const accentPlaneFill = isDark ? 'rgba(232, 205, 115, 0.78)' : 'rgba(168, 135, 31, 0.45)';
  const pinFill = isDark ? 'rgba(232, 205, 115, 0.38)' : 'rgba(6, 27, 54, 0.19)';
  const primaryPinFill = isDark ? 'rgba(212, 175, 55, 0.68)' : 'rgba(168, 135, 31, 0.42)';
  const pulseStroke = isDark ? 'rgba(232, 205, 115, 0.45)' : 'rgba(168, 135, 31, 0.32)';

  return (
    <div
      ref={rootRef}
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none ${className}`}
      style={{
        WebkitMaskImage: 'radial-gradient(ellipse 92% 88% at 50% 50%, #000 55%, transparent 100%)',
        maskImage: 'radial-gradient(ellipse 92% 88% at 50% 50%, #000 55%, transparent 100%)',
      }}
      aria-hidden="true"
    >
      <svg ref={svgRef} viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          {ROUTES.map((r) => (
            <path key={r.id} id={`${uid}-${r.id}`} d={r.d} />
          ))}
          {mapStyle === 'dotted' && (
            <pattern id={`${uid}-dots`} width="7" height="7" patternUnits="userSpaceOnUse">
              <circle cx="3.5" cy="3.5" r="1.35" fill={dotFill} />
            </pattern>
          )}
        </defs>

        {/* World continents watermark */}
        <path
          d={landPath}
          fill={mapStyle === 'dotted' ? `url(#${uid}-dots)` : landFill}
          stroke={mapStyle === 'dotted' ? 'none' : landStroke}
          strokeWidth="0.6"
          fillRule="evenodd"
        />

        {/* Subtle latitude/arc guide curves for depth */}
        <g fill="none" stroke={routeStroke} strokeWidth="0.8" strokeDasharray="3 8" opacity="0.5">
          <ellipse cx="600" cy="310" rx="520" ry="220" />
          <ellipse cx="600" cy="300" rx="390" ry="165" />
        </g>

        {/* Dashed flight routes */}
        <g fill="none" strokeLinecap="round">
          {ROUTES.map((r, i) => (
            <path
              key={r.id}
              d={r.d}
              stroke={r.accent ? accentRouteStroke : routeStroke}
              strokeWidth={r.accent ? '1.35' : '1.05'}
              className="map-route-dash"
              style={
                reduceMotion
                  ? { strokeDasharray: '4 7' }
                  : {
                      strokeDasharray: '4 7',
                      animationDelay: `${-i * 3.5}s`,
                    }
              }
            />
          ))}
        </g>

        {/* Location pins & pulsing primary hubs */}
        <g>
          {HUBS.map((h, i) => (
            <g key={h.id} transform={`translate(${h.x}, ${h.y})`}>
              {h.primary && !reduceMotion && (
                <circle
                  cx="0"
                  cy="0"
                  r="4"
                  fill="none"
                  stroke={pulseStroke}
                  strokeWidth="1.2"
                  className="map-hub-pulse"
                  style={{ animationDelay: `${i * 0.45}s` }}
                />
              )}
              <circle cx="0" cy="0" r={h.primary ? '2.6' : '1.8'} fill={h.primary ? primaryPinFill : pinFill} />
              <path
                d={PIN_PATH}
                fill={h.primary ? primaryPinFill : pinFill}
                fillRule="evenodd"
                transform={`translate(0, -2) scale(${h.primary ? 1.05 : 0.85})`}
              />
            </g>
          ))}
        </g>

        {/* Flying airplanes along curved paths */}
        <g>
          {ROUTES.map((r) => (
            <g key={`plane-${r.id}`}>
              {reduceMotion ? (
                <g transform={`translate(${r.accent ? 920 : 520}, ${r.accent ? 225 : 130}) scale(${r.scale})`}>
                  <path d={PLANE_PATH} fill={r.accent ? accentPlaneFill : planeFill} />
                </g>
              ) : (
                <g>
                  <path d={PLANE_PATH} fill={r.accent ? accentPlaneFill : planeFill} transform={`scale(${r.scale})`} />
                  <animateMotion dur={r.dur} begin={r.begin} repeatCount="indefinite" rotate="auto">
                    <mpath href={`#${uid}-${r.id}`} />
                  </animateMotion>
                </g>
              )}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
