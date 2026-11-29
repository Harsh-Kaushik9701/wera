/**
 * Scroll-driven "exploded view" of a Wera shipment — photoreal pass.
 *
 *  p = 0  Book        → the parcel exploded into its layers (item, bubble wrap, inner box, carton)
 *  p = 1  Collection  → layers nest, flaps fold with a little spring, Wera tape runs on, label + scan
 *  p = 2  Transit     → a pallet slides in, parcels are loaded under/around ours inside an air container (ULD)
 *  p = 3  Arrival     → the load is broken down onto a sorting floor; ours lifted & outlined
 *  p = 4  Delivery    → others are cleared into the distance, ours opens, the item rises out
 *
 * Realism: image-based studio lighting (procedural Lightformers, no downloads), soft shadow maps,
 * ambient occlusion (N8AO), AgX tone mapping, cardboard with real wall thickness + bump relief,
 * glossy tapes, transmissive bubble wrap, wooden pallet, aluminium ULD frame, fog for depth.
 * Smoothness: one damped progress value drives everything; objects slide, drop and settle
 * instead of scaling in; the renderer lowers resolution/effects on slower machines.
 */
import { createContext, lazy, memo, Suspense, useContext, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Grid, Html, Lightformer, PerformanceMonitor, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  bubbleTexture,
  cardboardBump,
  cardboardTexture,
  labelTexture,
  plainLabelTexture,
  stickerTexture,
  tapeTexture,
  woodTexture,
} from './textures';

/* ── easing helpers ────────────────────────────────────────────────────────── */
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lin = (a: number, b: number, x: number) => clamp01((x - a) / (b - a));
const smooth = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  return t * t * (3 - 2 * t);
};
const easeInOut = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOut = (a: number, b: number, x: number) => 1 - Math.pow(1 - lin(a, b, x), 3);
const easeIn = (a: number, b: number, x: number) => Math.pow(lin(a, b, x), 2.2);
/** Ease with a small spring overshoot — used for flaps and drops settling. */
const settle = (a: number, b: number, x: number) => {
  const t = lin(a, b, x);
  const c1 = 0.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const bump = (c: number, w: number, x: number) => smooth(c - w, c - w * 0.35, x) * (1 - smooth(c + w * 0.35, c + w, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function keys(p: number, k: [number, number][]) {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    const [p0, v0] = k[i];
    const [p1, v1] = k[i + 1];
    if (p <= p1) return mix(v0, v1, easeInOut(p0, p1, p));
  }
  return k[k.length - 1][1];
}

/** Post-processing lives in its own chunk so phones never download it. */
const Effects = lazy(() => import('./JourneyEffects'));

const Progress = createContext<MutableRefObject<number>>({ current: 0 });
/** Phone mode: lighter rendering, compact labels, camera framed for a narrow viewport */
const Mobile = createContext(false);

/* ── world dimensions (floor is y = 0) ─────────────────────────────────────── */
const W = 1.1;
const H = 0.78;
const D = 0.86;
const T = 0.014; // corrugated wall thickness
const PALLET_TOP = 0.16;
const LAYER2 = PALLET_TOP + 0.8; // top of the bottom layer
const OPEN_FB = 1.98;
const OPEN_SIDE = 1.82;
const BG = '#061a35';

/* ── materials & textures (built once) ─────────────────────────────────────── */
function useKit(mobile = false) {
  return useMemo(() => {
    const bumpMap = cardboardBump(5);
    const board = (seed: number, from?: string, to?: string) =>
      new THREE.MeshStandardMaterial({
        map: cardboardTexture(seed, from, to),
        bumpMap,
        bumpScale: 1.4,
        roughness: 0.9,
        metalness: 0,
      });
    const inside = board(8, '#b38250', '#9c6f45');
    inside.side = THREE.BackSide;
    return {
      carton: board(7),
      cartonInside: inside,
      others: [board(13), board(17, '#c99b6b', '#b0845a'), board(23, '#b9895a', '#a27346'), board(29, '#cfa676', '#b68a5e')],
      inner: new THREE.MeshStandardMaterial({
        map: cardboardTexture(21, '#f6f2ea', '#e8e0d3'),
        bumpMap,
        bumpScale: 0.6,
        roughness: 0.75,
      }),
      weraTape: new THREE.MeshPhysicalMaterial({ map: tapeTexture(), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18 }),
      weraTapePlain: new THREE.MeshPhysicalMaterial({
        color: '#081f3d',
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.18,
      }),
      brownTape: new THREE.MeshPhysicalMaterial({
        color: '#b88a52',
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0.88,
      }),
      label: new THREE.MeshStandardMaterial({ map: labelTexture(), roughness: 0.6, transparent: true }),
      plainLabel: new THREE.MeshStandardMaterial({ map: plainLabelTexture(), roughness: 0.62 }),
      fragile: new THREE.MeshStandardMaterial({ map: stickerTexture('fragile'), roughness: 0.5 }),
      up: new THREE.MeshStandardMaterial({ map: stickerTexture('up'), roughness: 0.55 }),
      wrap: mobile
        ? new THREE.MeshStandardMaterial({
            color: '#e8f1fb',
            roughness: 0.3,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            bumpMap: bubbleTexture(),
            bumpScale: 3,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#eef5fc',
            roughness: 0.28,
            transmission: 0.92,
            thickness: 0.25,
            ior: 1.35,
            bumpMap: bubbleTexture(),
            bumpScale: 3,
          }),
      giftBox: new THREE.MeshPhysicalMaterial({ color: '#0c2a50', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      ribbon: new THREE.MeshPhysicalMaterial({ color: '#d9b34a', metalness: 0.85, roughness: 0.28 }),
      wood: new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.85 }),
      aluminium: new THREE.MeshStandardMaterial({ color: '#c9d2dc', metalness: 0.9, roughness: 0.32, transparent: true }),
      panel: new THREE.MeshPhysicalMaterial({
        color: '#9fc0e6',
        roughness: 0.15,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };
  }, [mobile]);
}
type Kit = ReturnType<typeof useKit>;

/* ── annotation tag (DOM overlay) ──────────────────────────────────────────── */
function Tag({ position, text, show }: { position: [number, number, number]; text: string; show: (p: number) => number }) {
  const prog = useContext(Progress);
  const mobile = useContext(Mobile);
  const el = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const o = show(prog.current);
    if (!el.current) return;
    el.current.style.opacity = o.toFixed(3);
    el.current.style.transform = `translate3d(${((1 - o) * -10).toFixed(1)}px,-50%,0)`;
    el.current.style.visibility = o < 0.01 ? 'hidden' : 'visible';
  });
  return (
    <Html position={position} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div ref={el} className="flex items-center gap-2 whitespace-nowrap" style={{ opacity: 0, visibility: 'hidden' }}>
        <span className="bg-gold h-1.5 w-1.5 shrink-0 rounded-full shadow-[0_0_0_4px_rgba(212,175,55,0.2)]" />
        <span className={`bg-gold/70 h-px shrink-0 ${mobile ? 'w-3' : 'w-7'}`} />
        <span
          className={`border-gold/40 bg-midnight/85 rounded-full border font-semibold tracking-wide text-white backdrop-blur-sm ${mobile ? 'px-2 py-0.5 text-[9.5px]' : 'px-2.5 py-1 text-[11px]'}`}
        >
          {text}
        </span>
      </div>
    </Html>
  );
}

/* ── open-top box with real wall thickness ─────────────────────────────────── */
function OpenBox({ size: [w, h, d], outer }: { size: [number, number, number]; outer: THREE.Material }) {
  return (
    <group>
      <mesh position={[0, -h / 2 + T / 2, 0]} material={outer} castShadow receiveShadow>
        <boxGeometry args={[w, T, d]} />
      </mesh>
      <mesh position={[0, 0, d / 2 - T / 2]} material={outer} castShadow receiveShadow>
        <boxGeometry args={[w, h, T]} />
      </mesh>
      <mesh position={[0, 0, -d / 2 + T / 2]} material={outer} castShadow receiveShadow>
        <boxGeometry args={[w, h, T]} />
      </mesh>
      <mesh position={[-w / 2 + T / 2, 0, 0]} material={outer} castShadow receiveShadow>
        <boxGeometry args={[T, h, d - 2 * T]} />
      </mesh>
      <mesh position={[w / 2 - T / 2, 0, 0]} material={outer} castShadow receiveShadow>
        <boxGeometry args={[T, h, d - 2 * T]} />
      </mesh>
    </group>
  );
}

/* ── the other shipments ───────────────────────────────────────────────────── */
type Other = {
  stack: [number, number, number];
  size: [number, number, number];
  sort: [number, number];
  mat: number;
  sticker?: 'label' | 'fragile' | 'up';
  /** bottom layer slides in along the pallet from the back; top layer is lowered in */
  load: [number, number];
  unload: [number, number];
  layer: 1 | 2;
  jitter: number;
};
const L1Y = PALLET_TOP + 0.4;
const OTHERS: Other[] = [
  {
    stack: [-1, L1Y, 0],
    size: [0.94, 0.8, 0.9],
    sort: [-2.25, -0.5],
    mat: 0,
    sticker: 'label',
    load: [1.3, 1.5],
    unload: [2.42, 2.72],
    layer: 1,
    jitter: 0.02,
  },
  {
    stack: [0, L1Y, 0],
    size: [0.96, 0.8, 0.9],
    sort: [-0.75, -0.5],
    mat: 1,
    sticker: 'fragile',
    load: [1.33, 1.53],
    unload: [2.4, 2.7],
    layer: 1,
    jitter: -0.015,
  },
  {
    stack: [1, L1Y, 0],
    size: [0.92, 0.8, 0.88],
    sort: [0.75, -0.5],
    mat: 2,
    sticker: 'label',
    load: [1.36, 1.56],
    unload: [2.44, 2.74],
    layer: 1,
    jitter: 0.025,
  },
  {
    stack: [-1, L1Y, -1],
    size: [0.95, 0.8, 0.9],
    sort: [2.25, -0.5],
    mat: 3,
    sticker: 'up',
    load: [1.45, 1.65],
    unload: [2.5, 2.8],
    layer: 1,
    jitter: -0.02,
  },
  {
    stack: [0, L1Y, -1],
    size: [0.94, 0.8, 0.92],
    sort: [-2.25, -1.85],
    mat: 0,
    sticker: 'label',
    load: [1.48, 1.68],
    unload: [2.52, 2.82],
    layer: 1,
    jitter: 0.012,
  },
  {
    stack: [1, L1Y, -1],
    size: [0.96, 0.8, 0.9],
    sort: [-0.75, -1.85],
    mat: 2,
    load: [1.51, 1.71],
    unload: [2.55, 2.85],
    layer: 1,
    jitter: -0.018,
  },
  {
    stack: [-1.05, LAYER2 + 0.31, 0],
    size: [0.9, 0.62, 0.86],
    sort: [0.75, -1.85],
    mat: 1,
    sticker: 'label',
    load: [1.82, 1.95],
    unload: [2.15, 2.45],
    layer: 2,
    jitter: 0.03,
  },
  {
    stack: [1.05, LAYER2 + 0.25, 0],
    size: [0.88, 0.5, 0.8],
    sort: [2.25, -1.85],
    mat: 3,
    sticker: 'fragile',
    load: [1.85, 1.97],
    unload: [2.18, 2.48],
    layer: 2,
    jitter: -0.025,
  },
  {
    stack: [-0.75, LAYER2 + 0.35, -1],
    size: [1.4, 0.7, 0.9],
    sort: [-2.25, 0.85],
    mat: 2,
    sticker: 'label',
    load: [1.78, 1.92],
    unload: [2.2, 2.5],
    layer: 2,
    jitter: 0.015,
  },
  {
    stack: [0.75, LAYER2 + 0.225, -1],
    size: [1.36, 0.45, 0.9],
    sort: [2.25, 0.85],
    mat: 0,
    sticker: 'up',
    load: [1.8, 1.93],
    unload: [2.22, 2.52],
    layer: 2,
    jitter: -0.02,
  },
];

function OtherParcel({ o, i, kit }: { o: Other; i: number; kit: Kit }) {
  const prog = useContext(Progress);
  const ref = useRef<THREE.Group>(null);
  const [w, h, d] = o.size;
  const exitDir = useMemo(() => new THREE.Vector2(o.sort[0], o.sort[1] - 0.3).normalize(), [o.sort]);

  useFrame(() => {
    const p = prog.current;
    const g = ref.current!;
    const e = easeIn(3.18 + i * 0.015, 3.58 + i * 0.015, p);
    g.visible = p > o.load[0] && e < 0.999;
    if (!g.visible) return;
    const inT = o.layer === 1 ? easeOut(o.load[0], o.load[1], p) : settle(o.load[0], o.load[1], p);
    const q = easeInOut(o.unload[0], o.unload[1], p);

    let x = o.stack[0];
    let y = o.stack[1];
    let z = o.stack[2];
    if (o.layer === 1) z = mix(-7, o.stack[2], inT);
    else y = mix(o.stack[1] + 3.2, o.stack[1], inT);

    x = mix(x, o.sort[0], q);
    z = mix(z, o.sort[1], q);
    y = mix(y, h / 2, q) + Math.sin(q * Math.PI) * 0.28;

    x += exitDir.x * e * 10;
    z += exitDir.y * e * 10;

    g.position.set(x, y, z);
    g.rotation.set(0, o.jitter + Math.sin(q * Math.PI) * 0.12 * (i % 2 ? 1 : -1), 0);
  });

  return (
    <group ref={ref} visible={false}>
      <RoundedBox args={[w, h, d]} radius={0.012} smoothness={2} material={kit.others[o.mat]} castShadow receiveShadow />
      <mesh position={[0, h / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} material={kit.brownTape} receiveShadow>
        <planeGeometry args={[0.16, d + 0.004]} />
      </mesh>
      <mesh position={[0, h / 2 - 0.07, d / 2 + 0.002]} material={kit.brownTape}>
        <planeGeometry args={[0.16, 0.14]} />
      </mesh>
      <mesh position={[0, h / 2 - 0.07, -d / 2 - 0.002]} rotation={[0, Math.PI, 0]} material={kit.brownTape}>
        <planeGeometry args={[0.16, 0.14]} />
      </mesh>
      {o.sticker === 'label' && (
        <mesh position={[w * 0.18, -h * 0.06, d / 2 + 0.003]} material={kit.plainLabel}>
          <planeGeometry args={[Math.min(0.42, w * 0.45), Math.min(0.26, h * 0.4)]} />
        </mesh>
      )}
      {o.sticker === 'fragile' && (
        <mesh position={[-w * 0.24, -h * 0.05, d / 2 + 0.003]} material={kit.fragile}>
          <planeGeometry args={[0.2, 0.2]} />
        </mesh>
      )}
      {o.sticker === 'up' && (
        <mesh position={[w / 2 + 0.003, h * 0.12, 0]} rotation={[0, Math.PI / 2, 0]} material={kit.up}>
          <planeGeometry args={[0.2, 0.2]} />
        </mesh>
      )}
    </group>
  );
}

/* ── wooden pallet (slides in & out along the floor) ───────────────────────── */
function Pallet({ kit }: { kit: Kit }) {
  const prog = useContext(Progress);
  const ref = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const out: { pos: [number, number, number]; size: [number, number, number] }[] = [];
    const L = 3.3;
    const Dd = 2.2;
    for (let i = 0; i < 7; i++) out.push({ pos: [0, 0.145, -Dd / 2 + 0.1 + i * ((Dd - 0.2) / 6)], size: [L, 0.03, 0.2] });
    for (const z of [-Dd / 2 + 0.1, 0, Dd / 2 - 0.1]) out.push({ pos: [0, 0.115, z], size: [L, 0.03, 0.2] });
    for (const x of [-L / 2 + 0.1, 0, L / 2 - 0.1])
      for (const z of [-Dd / 2 + 0.1, 0, Dd / 2 - 0.1]) out.push({ pos: [x, 0.065, z], size: [0.2, 0.07, 0.2] });
    for (const x of [-L / 2 + 0.1, 0, L / 2 - 0.1]) out.push({ pos: [x, 0.015, 0], size: [0.2, 0.03, Dd] });
    return out;
  }, []);
  useFrame(() => {
    const p = prog.current;
    ref.current!.position.z = mix(-8, -0.5, easeOut(1.05, 1.32, p)) - easeIn(2.7, 2.95, p) * 10;
    ref.current!.visible = p > 1.05 && p < 2.95;
  });
  return (
    <group ref={ref} visible={false}>
      {parts.map((b, i) => (
        <mesh key={i} position={b.pos} material={kit.wood} castShadow receiveShadow>
          <boxGeometry args={b.size} />
        </mesh>
      ))}
    </group>
  );
}

/* ── aluminium ULD frame with faint polycarbonate panels ───────────────────── */
function AirContainer({ kit }: { kit: Kit }) {
  const prog = useContext(Progress);
  const ref = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const prof: [number, number][] = [
      [-1.75, 0],
      [1.75, 0],
      [1.75, 1.82],
      [1.3, 2.27],
      [-1.75, 2.27],
    ];
    const zf = 0.68;
    const zb = -1.68;
    const segs: [THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 0; i < prof.length; i++) {
      const [x0, y0] = prof[i];
      const [x1, y1] = prof[(i + 1) % prof.length];
      segs.push([new THREE.Vector3(x0, y0, zf), new THREE.Vector3(x1, y1, zf)]);
      segs.push([new THREE.Vector3(x0, y0, zb), new THREE.Vector3(x1, y1, zb)]);
      segs.push([new THREE.Vector3(x0, y0, zf), new THREE.Vector3(x0, y0, zb)]);
    }
    const up = new THREE.Vector3(0, 1, 0);
    const beams = segs.map(([a, b]) => {
      const dir = b.clone().sub(a);
      return {
        pos: a.clone().add(b).multiplyScalar(0.5),
        len: dir.length(),
        quat: new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()),
      };
    });
    const shape = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
    return { beams, shape, zf, zb };
  }, []);
  useFrame(() => {
    const p = prog.current;
    const v = smooth(1.62, 1.9, p) * (1 - smooth(2.08, 2.3, p));
    ref.current!.visible = v > 0.01;
    kit.aluminium.opacity = v;
    kit.panel.opacity = v * 0.1;
  });
  return (
    <group ref={ref} visible={false}>
      {geo.beams.map((b, i) => (
        <mesh key={i} position={b.pos} quaternion={b.quat} material={kit.aluminium}>
          <cylinderGeometry args={[0.022, 0.022, b.len, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 0, geo.zf]} material={kit.panel}>
        <shapeGeometry args={[geo.shape]} />
      </mesh>
      <mesh position={[0, 0, geo.zb]} material={kit.panel}>
        <shapeGeometry args={[geo.shape]} />
      </mesh>
    </group>
  );
}

/* ── our parcel (carton ▸ inner box ▸ bubble wrap ▸ item) ──────────────────── */
function OurParcel({ kit }: { kit: Kit }) {
  const prog = useContext(Progress);
  const root = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const wrap = useRef<THREE.Group>(null);
  const item = useRef<THREE.Group>(null);
  const flapF = useRef<THREE.Group>(null);
  const flapB = useRef<THREE.Group>(null);
  const flapL = useRef<THREE.Group>(null);
  const flapR = useRef<THREE.Group>(null);
  const tapeTop = useRef<THREE.Group>(null);
  const tapeFront = useRef<THREE.Group>(null);
  const tapeBack = useRef<THREE.Group>(null);
  const label = useRef<THREE.Mesh>(null);
  const scan = useRef<THREE.Mesh>(null);
  const outline = useRef<THREE.LineSegments>(null);
  const glow = useRef<THREE.PointLight>(null);
  const outlineGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.05, H + 0.05, D + 0.05)), []);

  useFrame((state) => {
    const p = prog.current;
    const t = state.clock.elapsedTime;
    const r = root.current!;
    const handled = smooth(1.1, 1.3, p) * (1 - smooth(3.45, 3.75, p)); // no idle float while being handled

    r.position.set(
      0,
      keys(p, [
        [0, H / 2],
        [1.12, H / 2],
        [1.42, LAYER2 + H / 2 + 1.05],
        [1.72, LAYER2 + H / 2 + 1.05],
        [1.86, LAYER2 + H / 2 + 0.005],
        [2.02, LAYER2 + H / 2 + 0.005],
        [2.4, H / 2 + 0.3],
        [3.3, H / 2 + 0.3],
        [3.7, H / 2],
      ]) +
        Math.sin(t * 1.1) * 0.025 * (1 - handled),
      keys(p, [
        [0, 0],
        [2.02, 0],
        [2.4, 0.95],
        [3.3, 0.95],
        [3.7, 0],
      ]),
    );
    r.rotation.y =
      keys(p, [
        [0, -0.45],
        [1, -0.3],
        [1.12, -0.3],
        [1.42, 0],
        [3.3, 0],
        [3.75, -0.42],
      ]) +
      Math.sin(t * 0.5) * 0.03 * (1 - handled);

    // nested layers collapse (0 → 1); inner box + item rise at delivery
    inner.current!.position.y = -0.12 + (1 - easeInOut(0.24, 0.42, p)) * 1.05 + easeInOut(3.7, 3.96, p) * 0.5;
    wrap.current!.position.y = -0.06 + (1 - easeInOut(0.14, 0.3, p)) * 0.65;
    item.current!.position.y = -0.07 + (1 - easeInOut(0.04, 0.2, p)) * 0.6 + easeInOut(3.76, 4, p) * 0.55;
    item.current!.rotation.y = easeInOut(3.76, 4, p) * (0.35 + Math.sin(t * 0.6) * 0.15);

    // flaps fold in with a small spring and open again on delivery
    const side = 1 - settle(0.36, 0.5, p) + smooth(3.6, 3.84, p);
    const fb = 1 - settle(0.46, 0.62, p) + smooth(3.5, 3.74, p);
    flapF.current!.rotation.x = OPEN_FB * fb;
    flapB.current!.rotation.x = -OPEN_FB * 0.96 * fb;
    flapL.current!.rotation.z = OPEN_SIDE * side;
    flapR.current!.rotation.z = -OPEN_SIDE * 1.04 * side;

    // Wera tape runs on front-to-back (texture isn't stretched), then down the faces; peeled at delivery
    const peel = 1 - smooth(3.38, 3.5, p);
    const tp = smooth(0.62, 0.84, p) * peel;
    tapeTop.current!.visible = tp > 0.01;
    tapeTop.current!.scale.z = Math.max(0.0001, tp);
    kit.weraTape.map!.repeat.x = Math.max(0.0001, tp);
    const tf = smooth(0.82, 0.92, p) * peel;
    tapeFront.current!.visible = tapeBack.current!.visible = tf > 0.01;
    tapeFront.current!.scale.y = tapeBack.current!.scale.y = Math.max(0.0001, tf);

    // label slides on, then the scanner sweeps
    const lp = easeOut(0.84, 1, p);
    label.current!.visible = lp > 0.01;
    label.current!.position.x = 0.24 + (1 - lp) * 0.4;
    label.current!.rotation.z = (1 - lp) * 0.25;
    kit.label.opacity = lp;
    const sv = bump(1, 0.32, p);
    scan.current!.visible = sv > 0.01;
    scan.current!.position.y = -0.12 + Math.sin(t * 2.4) * 0.15;
    (scan.current!.material as THREE.MeshBasicMaterial).opacity = sv;

    const hl = smooth(1.9, 2.0, p) * (1 - smooth(3.3, 3.5, p));
    outline.current!.visible = hl > 0.01;
    (outline.current!.material as THREE.LineBasicMaterial).opacity = hl * (0.7 + Math.sin(t * 2.5) * 0.2);

    glow.current!.intensity = smooth(3.82, 4, p) * 1.6;
  });

  const exploded = (p: number) => 1 - smooth(0.02, 0.18, p);

  return (
    <group ref={root}>
      {/* Outer carton: real wall thickness + darker inside */}
      <OpenBox size={[W, H, D]} outer={kit.carton} />
      <mesh material={kit.cartonInside} receiveShadow>
        <boxGeometry args={[W - 2 * T - 0.001, H - 0.004, D - 2 * T - 0.001]} />
      </mesh>
      <group ref={flapF} position={[0, H / 2 + T / 2 + 0.002, D / 2 - T / 2]}>
        <mesh position={[0, 0, -D / 4 + T / 2]} material={kit.carton} castShadow receiveShadow>
          <boxGeometry args={[W, T, D / 2 - T / 2]} />
        </mesh>
      </group>
      <group ref={flapB} position={[0, H / 2 + T / 2 + 0.002, -D / 2 + T / 2]}>
        <mesh position={[0, 0, D / 4 - T / 2]} material={kit.carton} castShadow receiveShadow>
          <boxGeometry args={[W, T, D / 2 - T / 2]} />
        </mesh>
      </group>
      <group ref={flapL} position={[-W / 2 + T / 2, H / 2 - T / 2, 0]}>
        <mesh position={[D / 4, 0, 0]} material={kit.carton} castShadow receiveShadow>
          <boxGeometry args={[D / 2, T, D - 2 * T - 0.01]} />
        </mesh>
      </group>
      <group ref={flapR} position={[W / 2 - T / 2, H / 2 - T / 2, 0]}>
        <mesh position={[-D / 4, 0, 0]} material={kit.carton} castShadow receiveShadow>
          <boxGeometry args={[D / 2, T, D - 2 * T - 0.01]} />
        </mesh>
      </group>

      {/* Wera tape */}
      <group ref={tapeTop} position={[0, H / 2 + T + 0.005, D / 2]}>
        <mesh position={[0, 0, -D / 2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={kit.weraTape} receiveShadow>
          <planeGeometry args={[D + 0.006, 0.3]} />
        </mesh>
      </group>
      <group ref={tapeFront} position={[0, H / 2 + T, D / 2 + 0.003]}>
        <mesh position={[0, -0.13, 0]} material={kit.weraTapePlain}>
          <planeGeometry args={[0.3, 0.26]} />
        </mesh>
      </group>
      <group ref={tapeBack} position={[0, H / 2 + T, -D / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, -0.13, 0]} material={kit.weraTapePlain}>
          <planeGeometry args={[0.3, 0.26]} />
        </mesh>
      </group>

      {/* Label + scanner */}
      <mesh ref={label} position={[0.24, -0.12, D / 2 + 0.004]} material={kit.label}>
        <planeGeometry args={[0.54, 0.36]} />
      </mesh>
      <mesh ref={scan} position={[0.24, -0.12, D / 2 + 0.03]}>
        <planeGeometry args={[0.68, 0.01]} />
        <meshBasicMaterial
          color="#FFE9A8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <lineSegments ref={outline} geometry={outlineGeo}>
        <lineBasicMaterial color="#E8CD73" transparent opacity={0} toneMapped={false} />
      </lineSegments>

      {/* Inner box ▸ wrap ▸ item */}
      <group ref={inner}>
        <OpenBox size={[0.82, 0.52, 0.6]} outer={kit.inner} />
        <Tag position={[0.48, 0, 0]} text="Inner box" show={exploded} />
        <group ref={wrap}>
          <RoundedBox args={[0.66, 0.38, 0.46]} radius={0.08} smoothness={4} material={kit.wrap} />
          <Tag position={[0.4, 0, 0]} text="Protective wrap" show={exploded} />
          <group ref={item}>
            <RoundedBox args={[0.42, 0.2, 0.3]} radius={0.01} smoothness={2} material={kit.giftBox} castShadow receiveShadow />
            <mesh material={kit.ribbon} castShadow>
              <boxGeometry args={[0.425, 0.205, 0.045]} />
            </mesh>
            <mesh material={kit.ribbon} castShadow>
              <boxGeometry args={[0.05, 0.205, 0.305]} />
            </mesh>
            <mesh
              position={[-0.045, 0.118, 0]}
              rotation={[Math.PI / 2, 0.5, 0]}
              scale={[1, 1, 0.55]}
              material={kit.ribbon}
              castShadow
            >
              <torusGeometry args={[0.04, 0.011, 10, 24]} />
            </mesh>
            <mesh
              position={[0.045, 0.118, 0]}
              rotation={[Math.PI / 2, -0.5, 0]}
              scale={[1, 1, 0.55]}
              material={kit.ribbon}
              castShadow
            >
              <torusGeometry args={[0.04, 0.011, 10, 24]} />
            </mesh>
            <pointLight ref={glow} color="#FFE3A0" intensity={0} distance={1.4} position={[0, 0.3, 0.25]} />
            <Tag position={[0.3, 0, 0]} text="Your item" show={exploded} />
            <Tag position={[0.3, 0.14, 0]} text="Delivered & unboxed" show={(p) => smooth(3.9, 4, p)} />
          </group>
        </group>
      </group>

      <Tag position={[W / 2 + 0.06, -0.1, 0]} text="Wera outer carton" show={exploded} />
      <Tag position={[W / 2, 0.05, D / 2]} text="Sealed, labelled & scanned" show={(p) => bump(1, 0.32, p)} />
      <Tag position={[W / 2, H / 2 + 0.06, 0]} text="Your parcel" show={(p) => smooth(1.9, 2, p) * (1 - smooth(3.2, 3.35, p))} />
    </group>
  );
}

/* ── studio floor, delivery ring, lights, camera ───────────────────────────── */
function Floor() {
  const prog = useContext(Progress);
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const d = smooth(3.82, 4, prog.current);
    ring.current!.visible = d > 0.01;
    ring.current!.scale.setScalar(0.62 + d * 0.48 + Math.sin(state.clock.elapsedTime * 1.6) * 0.012);
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = d * 0.85;
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#081f3e" roughness={0.92} metalness={0.05} />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        args={[40, 40]}
        cellSize={0.25}
        cellThickness={0.5}
        cellColor="#123a66"
        sectionSize={1}
        sectionThickness={0.9}
        sectionColor="#1c4d80"
        fadeDistance={18}
        fadeStrength={1.8}
        infiniteGrid
      />
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[0.95, 0.972, 128]} />
        <meshBasicMaterial color="#E8CD73" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Lights() {
  const mobile = useContext(Mobile);
  return (
    <>
      {/* image-based studio lighting from light shapes — no HDR download */}
      <Environment resolution={mobile ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 6, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 6, 1]} />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[-6, 2.5, 3]}
          rotation={[0, Math.PI / 2.5, 0]}
          scale={[6, 3, 1]}
          color="#dce8ff"
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[6, 2, -2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[5, 3, 1]}
          color="#ffe4b0"
        />
        <Lightformer form="ring" intensity={0.8} position={[0, 1, -8]} scale={4} color="#8fb4e8" />
      </Environment>
      <hemisphereLight args={['#dfe8f5', '#081a33', 0.35]} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={1.6}
        color="#fff1dc"
        castShadow
        shadow-mapSize={mobile ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
      <directionalLight position={[-6, 3, -5]} intensity={0.55} color="#E8CD73" />
    </>
  );
}

function Rig({ target, stages, fit }: { target: MutableRefObject<number>; stages: number; fit: number }) {
  const prog = useContext(Progress);
  const look = useMemo(() => new THREE.Vector3(), []);
  const pointer = useRef({ x: 0, y: 0 });
  useFrame((state, dt) => {
    // damped follow of the scroll position — irons out jitter from wheel / trackpad input
    prog.current = THREE.MathUtils.damp(prog.current, target.current * (stages - 1), 2.6, Math.min(dt, 0.1));
    pointer.current.x = THREE.MathUtils.damp(pointer.current.x, state.pointer.x, 2.5, dt);
    pointer.current.y = THREE.MathUtils.damp(pointer.current.y, state.pointer.y, 2.5, dt);
    const p = prog.current;
    const t = state.clock.elapsedTime;
    const dist =
      keys(p, [
        [0, 7.6],
        [1, 5.9],
        [2, 9.6],
        [3, 12.6],
        [4, 6.2],
      ]) * fit;
    const ty = keys(p, [
      [0, 1.6],
      [1, 0.82],
      [2, 1.05],
      [3, 0.55],
      [4, 1.1],
    ]);
    const tz = keys(p, [
      [0, 0],
      [1, 0],
      [2, -0.45],
      [3, -0.35],
      [4, 0],
    ]);
    const el =
      keys(p, [
        [0, 0.4],
        [1, 0.3],
        [2, 0.46],
        [3, 0.66],
        [4, 0.36],
      ]) +
      pointer.current.y * 0.035;
    const th =
      keys(p, [
        [0, 0.72],
        [1, 0.5],
        [2, 0.82],
        [3, 0.55],
        [4, 0.45],
      ]) +
      pointer.current.x * 0.09 +
      Math.sin(t * 0.15) * 0.025;
    state.camera.position.set(
      Math.sin(th) * Math.cos(el) * dist,
      ty + Math.sin(el) * dist,
      tz + Math.cos(th) * Math.cos(el) * dist,
    );
    // narrow frames: aim slightly right of the subject so labels (which extend right) stay in view
    const shift = fit > 1 ? 0.32 * fit : 0;
    look.set(Math.cos(th) * shift, ty, tz - Math.sin(th) * shift);
    state.camera.position.x += look.x;
    state.camera.position.z += look.z - tz;
    state.camera.lookAt(look);
  });
  return null;
}

function Scene({ target, stages, hq }: { target: MutableRefObject<number>; stages: number; hq: boolean }) {
  const mobile = useContext(Mobile);
  const kit = useKit(mobile);
  // the shots were composed for a ~1.15 landscape frame; narrower frames pull the camera back
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const fit = Math.max(1, 1.12 / aspect);
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 13 * fit, 30 * fit]} />
      <Rig target={target} stages={stages} fit={fit} />
      <Lights />
      <Floor />
      <OurParcel kit={kit} />
      <Pallet kit={kit} />
      {OTHERS.map((o, i) => (
        <OtherParcel key={i} o={o} i={i} kit={kit} />
      ))}
      <AirContainer kit={kit} />
      <Tag position={[-1.75, 2.27, 0.68]} text="Consolidated air container" show={(p) => bump(2, 0.3, p)} />
      <Tag position={[-2.25, 1.0, -1.85]} text="Sorted by destination" show={(p) => bump(3, 0.3, p)} />
      {!mobile && (
        <Suspense fallback={null}>
          <Effects hq={hq} />
        </Suspense>
      )}
    </>
  );
}

function JourneyScene3D({
  progress,
  stages,
  active,
  mobile = false,
}: {
  progress: MutableRefObject<number>;
  stages: number;
  active: boolean;
  /** lighter phone rendering: no post-processing, cheaper materials, capped resolution */
  mobile?: boolean;
}) {
  const eased = useRef(0);
  const maxDpr = mobile ? 1.5 : 1.75;
  const [dpr, setDpr] = useState(mobile ? 1.25 : 1.5);
  const [hq, setHq] = useState(true);
  const degraded = useRef(false);
  // degrade once and stay there — switching effects back and forth would cause visible hitches
  const degrade = () => {
    if (degraded.current) return;
    degraded.current = true;
    setDpr(1);
    setHq(false);
  };
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={dpr}
      shadows="soft"
      camera={{ position: [5, 3.5, 5.5], fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: mobile, powerPreference: 'high-performance', stencil: false }}
      // phones render without the post-processing stack, so tone-map in the renderer instead
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
      }}
      style={mobile ? { pointerEvents: 'none' } : undefined}
      aria-hidden
    >
      {/* keeps the frame rate smooth on slower machines by lowering resolution / effects */}
      <PerformanceMonitor
        onIncline={() => !degraded.current && setDpr(Math.min(window.devicePixelRatio, maxDpr))}
        onDecline={degrade}
        onFallback={degrade}
        flipflops={3}
      />
      <Mobile.Provider value={mobile}>
        <Progress.Provider value={eased}>
          <Scene target={progress} stages={stages} hq={hq} />
        </Progress.Provider>
      </Mobile.Provider>
    </Canvas>
  );
}

export default memo(JourneyScene3D);
