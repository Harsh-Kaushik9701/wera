/**
 * Scroll-driven "exploded view" of a Wera shipment.
 *
 *  p = 0  Book        → the parcel shown exploded into its layers (item, wrap, inner box, carton)
 *  p = 1  Collection  → layers nest together, flaps fold shut, Wera tape seals, label + scan
 *  p = 2  Transit     → other parcels fly in and stack under/around ours on a pallet inside an air container
 *  p = 3  Arrival     → the stack explodes onto a sorting grid; ours lifts, highlighted
 *  p = 4  Delivery    → the others clear, ours opens and the item rises out
 *
 * Everything is procedural (no model downloads) and driven from one eased progress value.
 */
import { createContext, useContext, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Grid, Html, Line, RoundedBox } from '@react-three/drei';
import type { Line2, LineSegments2 } from 'three-stdlib';
import * as THREE from 'three';
import { bubbleTexture, cardboardTexture, labelTexture, plainLabelTexture, tapeTexture } from './textures';

/* ── helpers ───────────────────────────────────────────────────────────────── */
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bump = (c: number, w: number, x: number) => smooth(c - w, c - w * 0.35, x) * (1 - smooth(c + w * 0.35, c + w, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Piecewise eased interpolation between [progress, value] keys. */
function keys(p: number, k: [number, number][]) {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    const [p0, v0] = k[i];
    const [p1, v1] = k[i + 1];
    if (p <= p1) return mix(v0, v1, smooth(p0, p1, p));
  }
  return k[k.length - 1][1];
}

/** Shared eased progress (0 … stages-1) */
const Progress = createContext<MutableRefObject<number>>({ current: 0 });

/* ── dimensions ────────────────────────────────────────────────────────────── */
const W = 1.1;
const H = 0.78;
const D = 0.86;
const FLOOR_STACK = -1.2; // pallet top / sorting floor
const OPEN = 1.95; // flap open angle (rad)

/* ── annotation tag (DOM overlay) ──────────────────────────────────────────── */
function Tag({ position, text, show }: { position: [number, number, number]; text: string; show: (p: number) => number }) {
  const prog = useContext(Progress);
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
        <span className="bg-gold/70 h-px w-7 shrink-0" />
        <span className="border-gold/40 bg-midnight/85 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">
          {text}
        </span>
      </div>
    </Html>
  );
}

/* ── open-top box (5 planes) ───────────────────────────────────────────────── */
function OpenBox({ size: [w, h, d], material }: { size: [number, number, number]; material: THREE.Material }) {
  return (
    <group>
      <mesh position={[0, -h / 2, 0]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
        <planeGeometry args={[w, d]} />
      </mesh>
      <mesh position={[0, 0, d / 2]} material={material}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh position={[0, 0, -d / 2]} rotation={[0, Math.PI, 0]} material={material}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh position={[-w / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={material}>
        <planeGeometry args={[d, h]} />
      </mesh>
      <mesh position={[w / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={material}>
        <planeGeometry args={[d, h]} />
      </mesh>
    </group>
  );
}

/* ── the other shipments ───────────────────────────────────────────────────── */
type Other = {
  stack: [number, number, number]; // centre when stacked
  size: [number, number, number];
  sort: [number, number]; // x,z on the sorting floor
  tint: string;
  label?: boolean;
};
const L1 = FLOOR_STACK + 0.4; // bottom layer centre (h = 0.8)
const OTHERS: Other[] = [
  // bottom layer — the parcels under ours
  { stack: [-1, L1, 0], size: [0.94, 0.8, 0.9], sort: [-2.25, -0.5], tint: '#f1e4d2', label: true },
  { stack: [0, L1, 0], size: [0.96, 0.8, 0.9], sort: [-0.75, -0.5], tint: '#e6d3b8' },
  { stack: [1, L1, 0], size: [0.92, 0.8, 0.88], sort: [0.75, -0.5], tint: '#f4ebde', label: true },
  { stack: [-1, L1, -1], size: [0.95, 0.8, 0.9], sort: [2.25, -0.5], tint: '#dcc6a6' },
  { stack: [0, L1, -1], size: [0.94, 0.8, 0.92], sort: [-2.25, -1.85], tint: '#efe0ca', label: true },
  { stack: [1, L1, -1], size: [0.96, 0.8, 0.9], sort: [-0.75, -1.85], tint: '#e3cfb2' },
  // top layer — alongside ours
  { stack: [-1.05, -0.4 + 0.31, 0], size: [0.9, 0.62, 0.86], sort: [0.75, -1.85], tint: '#f6efe4', label: true },
  { stack: [1.05, -0.4 + 0.25, 0], size: [0.88, 0.5, 0.8], sort: [2.25, -1.85], tint: '#e9d8bf' },
  { stack: [-0.75, -0.4 + 0.35, -1], size: [1.4, 0.7, 0.9], sort: [-2.25, 0.85], tint: '#ddc9ab', label: true },
  { stack: [0.75, -0.4 + 0.225, -1], size: [1.36, 0.45, 0.9], sort: [2.25, 0.85], tint: '#f0e3d0' },
];

function OtherParcel({
  o,
  i,
  board,
  tape,
  label,
}: {
  o: Other;
  i: number;
  board: THREE.Texture;
  tape: THREE.Material;
  label: THREE.Texture;
}) {
  const prog = useContext(Progress);
  const ref = useRef<THREE.Group>(null);
  const [w, h, d] = o.size;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: board, color: o.tint, roughness: 0.9 }), [board, o.tint]);
  const from = useMemo(() => {
    const dir = new THREE.Vector3(o.stack[0], 0, o.stack[2] + 0.5);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, -1);
    dir.normalize();
    return new THREE.Vector3(o.stack[0] + dir.x * 3.2, o.stack[1] + 2.6, o.stack[2] + dir.z * 3.2);
  }, [o]);
  const spin = useMemo(() => (i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.3), [i]);

  useFrame(() => {
    const p = prog.current;
    const g = ref.current!;
    const a = smooth(1.12 + i * 0.045, 1.6 + i * 0.045, p); // fly in & stack
    const q = smooth(2.2 + i * 0.04, 2.7 + i * 0.04, p); // to sorting floor
    const e = smooth(3.22 + i * 0.02, 3.55 + i * 0.02, p); // clear away
    const s = a * (1 - e);
    g.visible = s > 0.002;
    if (!g.visible) return;
    const sx = mix(from.x, o.stack[0], a);
    const sy = mix(from.y, o.stack[1], a);
    const sz = mix(from.z, o.stack[2], a);
    const fx = o.sort[0];
    const fy = FLOOR_STACK + h / 2;
    const fz = o.sort[1];
    g.position.set(mix(sx, fx, q) + fx * e * 0.8, mix(sy, fy, q) + Math.sin(q * Math.PI) * 0.9, mix(sz, fz, q) + fz * e * 0.8);
    g.rotation.set(0, (1 - a) * spin + Math.sin(q * Math.PI) * 0.25 * spin, (1 - a) * spin * 0.3);
    g.scale.setScalar(Math.max(0.001, s));
  });

  return (
    <group ref={ref} visible={false}>
      <mesh material={mat}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, h / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} material={tape}>
        <planeGeometry args={[0.16, d + 0.004]} />
      </mesh>
      {o.label && (
        <mesh position={[w * 0.18, -h * 0.05, d / 2 + 0.003]}>
          <planeGeometry args={[Math.min(0.42, w * 0.45), Math.min(0.26, h * 0.4)]} />
          <meshStandardMaterial map={label} roughness={0.7} />
        </mesh>
      )}
    </group>
  );
}

/* ── container outline + pallet ────────────────────────────────────────────── */
function AirContainer() {
  const prog = useContext(Progress);
  const line = useRef<Line2 | LineSegments2>(null);
  const pallet = useRef<THREE.Mesh>(null);
  const points = useMemo(() => {
    const prof: [number, number][] = [
      [-1.75, -1.32],
      [1.75, -1.32],
      [1.75, 0.5],
      [1.3, 0.95],
      [-1.75, 0.95],
    ];
    const zf = 0.68;
    const zb = -1.68;
    const segs: [number, number, number][] = [];
    for (let i = 0; i < prof.length; i++) {
      const [x0, y0] = prof[i];
      const [x1, y1] = prof[(i + 1) % prof.length];
      segs.push([x0, y0, zf], [x1, y1, zf], [x0, y0, zb], [x1, y1, zb], [x0, y0, zf], [x0, y0, zb]);
    }
    return segs;
  }, []);
  useFrame(() => {
    const p = prog.current;
    const v = smooth(1.55, 1.95, p) * (1 - smooth(2.2, 2.45, p));
    if (line.current) {
      line.current.visible = v > 0.01;
      (line.current.material as THREE.Material & { opacity: number }).opacity = v * 0.85;
    }
    const pv = smooth(1.1, 1.45, p) * (1 - smooth(2.25, 2.55, p));
    pallet.current!.visible = pv > 0.01;
    pallet.current!.scale.set(Math.max(0.001, pv), Math.max(0.001, pv), Math.max(0.001, pv));
  });
  return (
    <>
      <Line ref={line} points={points} segments color="#D4AF37" lineWidth={1.3} transparent opacity={0} toneMapped={false} />
      <mesh ref={pallet} position={[0, FLOOR_STACK - 0.065, -0.5]} visible={false}>
        <boxGeometry args={[3.3, 0.13, 2.2]} />
        <meshStandardMaterial color="#0f2d52" roughness={0.7} metalness={0.2} />
      </mesh>
    </>
  );
}

/* ── our parcel (nested: carton ▸ inner box ▸ wrap ▸ item) ─────────────────── */
function OurParcel({
  board,
  innerBoard,
  tapeTex,
  labelTex,
  bubbles,
}: {
  board: THREE.Texture;
  innerBoard: THREE.Texture;
  tapeTex: THREE.Texture;
  labelTex: THREE.Texture;
  bubbles: THREE.Texture;
}) {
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
  const label = useRef<THREE.Mesh>(null);
  const scan = useRef<THREE.Mesh>(null);
  const outline = useRef<THREE.LineSegments>(null);
  const glow = useRef<THREE.PointLight>(null);

  const m = useMemo(
    () => ({
      carton: new THREE.MeshStandardMaterial({ map: board, roughness: 0.88, side: THREE.DoubleSide }),
      inner: new THREE.MeshStandardMaterial({ map: innerBoard, color: '#fbf7f0', roughness: 0.85, side: THREE.DoubleSide }),
      tape: new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.35, metalness: 0.15 }),
      tapePlain: new THREE.MeshStandardMaterial({ color: '#071d3a', roughness: 0.35, metalness: 0.15 }),
      outlineGeo: new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.04, H + 0.04, D + 0.04)),
    }),
    [board, innerBoard, tapeTex],
  );

  useFrame((state) => {
    const p = prog.current;
    const t = state.clock.elapsedTime;
    const r = root.current!;

    // root transform
    const inStack = smooth(1.3, 1.8, p) * (1 - smooth(3.3, 3.7, p));
    r.position.set(
      0,
      keys(p, [
        [0, 0],
        [2.25, 0],
        [3, -0.5],
        [3.35, -0.5],
        [4, 0],
      ]) +
        Math.sin(t * 1.1) * 0.035 * (1 - inStack),
      keys(p, [
        [0, 0],
        [2.25, 0],
        [3, 0.95],
        [3.35, 0.95],
        [4, 0],
      ]),
    );
    r.rotation.y =
      keys(p, [
        [0, -0.45],
        [1, -0.3],
        [1.35, -0.3],
        [1.75, 0],
        [3.3, 0],
        [4, -0.4],
      ]) +
      Math.sin(t * 0.5) * 0.04 * (1 - inStack);

    // nested layers collapse (0 → 1) and re-open at delivery (3.7 → 4)
    inner.current!.position.y = -0.12 + (1 - smooth(0.24, 0.42, p)) * 1.05 + smooth(3.68, 3.95, p) * 0.5;
    wrap.current!.position.y = -0.06 + (1 - smooth(0.14, 0.3, p)) * 0.65;
    item.current!.position.y = -0.07 + (1 - smooth(0.04, 0.2, p)) * 0.6 + smooth(3.75, 4, p) * 0.55;
    item.current!.rotation.y = smooth(3.75, 4, p) * Math.sin(t * 0.8) * 0.3;

    // flaps
    const side = 1 - smooth(0.36, 0.5, p) + smooth(3.62, 3.86, p);
    const fb = 1 - smooth(0.46, 0.62, p) + smooth(3.5, 3.74, p);
    flapF.current!.rotation.x = OPEN * fb;
    flapB.current!.rotation.x = -OPEN * fb;
    flapL.current!.rotation.z = OPEN * side;
    flapR.current!.rotation.z = -OPEN * side;

    // tape draws on, label pops, scanner sweeps
    const tp = smooth(0.62, 0.86, p) * (1 - smooth(3.38, 3.5, p));
    tapeTop.current!.visible = tp > 0.01;
    tapeTop.current!.scale.z = Math.max(0.0001, tp);
    const tf = smooth(0.82, 0.94, p) * (1 - smooth(3.38, 3.5, p));
    tapeFront.current!.visible = tf > 0.01;
    tapeFront.current!.scale.y = Math.max(0.0001, tf);
    const lp = smooth(0.84, 1, p);
    label.current!.visible = lp > 0.01;
    label.current!.scale.setScalar(Math.max(0.0001, lp));
    const sv = bump(1, 0.32, p);
    scan.current!.visible = sv > 0.01;
    scan.current!.position.y = -0.12 + Math.sin(t * 2.6) * 0.15;
    (scan.current!.material as THREE.MeshBasicMaterial).opacity = sv * 0.95;

    // highlight in the stack / sorting
    const hl = smooth(1.55, 1.9, p) * (1 - smooth(3.3, 3.6, p));
    outline.current!.visible = hl > 0.01;
    (outline.current!.material as THREE.LineBasicMaterial).opacity = hl * (0.75 + Math.sin(t * 3) * 0.2);

    glow.current!.intensity = smooth(3.8, 4, p) * 2.2;
  });

  const exploded = (p: number) => 1 - smooth(0.02, 0.18, p);

  return (
    <group ref={root}>
      {/* Outer carton */}
      <OpenBox size={[W, H, D]} material={m.carton} />
      <group ref={flapF} position={[0, H / 2 + 0.002, D / 2]}>
        <mesh position={[0, 0, -D / 4]} rotation={[-Math.PI / 2, 0, 0]} material={m.carton}>
          <planeGeometry args={[W, D / 2]} />
        </mesh>
      </group>
      <group ref={flapB} position={[0, H / 2 + 0.002, -D / 2]}>
        <mesh position={[0, 0, D / 4]} rotation={[-Math.PI / 2, 0, 0]} material={m.carton}>
          <planeGeometry args={[W, D / 2]} />
        </mesh>
      </group>
      <group ref={flapL} position={[-W / 2, H / 2 - 0.002, 0]}>
        <mesh position={[D / 4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.carton}>
          <planeGeometry args={[D / 2, D - 0.01]} />
        </mesh>
      </group>
      <group ref={flapR} position={[W / 2, H / 2 - 0.002, 0]}>
        <mesh position={[-D / 4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.carton}>
          <planeGeometry args={[D / 2, D - 0.01]} />
        </mesh>
      </group>

      {/* Wera tape: top strip draws from front to back, then down the front */}
      <group ref={tapeTop} position={[0, H / 2 + 0.006, D / 2]}>
        <mesh position={[0, 0, -D / 2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={m.tape}>
          <planeGeometry args={[D + 0.004, 0.3]} />
        </mesh>
      </group>
      <group ref={tapeFront} position={[0, H / 2, D / 2 + 0.004]}>
        <mesh position={[0, -0.16, 0]} material={m.tapePlain}>
          <planeGeometry args={[0.3, 0.32]} />
        </mesh>
      </group>

      {/* Shipping label + scanner */}
      <mesh ref={label} position={[0.24, -0.12, D / 2 + 0.005]}>
        <planeGeometry args={[0.54, 0.36]} />
        <meshStandardMaterial map={labelTex} roughness={0.6} />
      </mesh>
      <mesh ref={scan} position={[0.24, -0.12, D / 2 + 0.03]}>
        <planeGeometry args={[0.66, 0.012]} />
        <meshBasicMaterial
          color="#F3DC8A"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <lineSegments ref={outline} geometry={m.outlineGeo}>
        <lineBasicMaterial color="#D4AF37" transparent opacity={0} toneMapped={false} />
      </lineSegments>

      {/* Inner box ▸ wrap ▸ item */}
      <group ref={inner}>
        <OpenBox size={[0.82, 0.52, 0.6]} material={m.inner} />
        <Tag position={[0.48, 0, 0]} text="Inner box" show={exploded} />
        <group ref={wrap}>
          <RoundedBox args={[0.66, 0.38, 0.46]} radius={0.07} smoothness={3}>
            <meshStandardMaterial map={bubbles} color="#e7f0fa" transparent opacity={0.5} roughness={0.15} depthWrite={false} />
          </RoundedBox>
          <Tag position={[0.4, 0, 0]} text="Protective wrap" show={exploded} />
          <group ref={item}>
            <mesh>
              <boxGeometry args={[0.42, 0.2, 0.3]} />
              <meshStandardMaterial color="#0d2b52" roughness={0.35} metalness={0.25} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.43, 0.205, 0.05]} />
              <meshStandardMaterial color="#D4AF37" roughness={0.3} metalness={0.8} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.06, 0.205, 0.305]} />
              <meshStandardMaterial color="#D4AF37" roughness={0.3} metalness={0.8} />
            </mesh>
            <pointLight ref={glow} color="#F3DC8A" intensity={0} distance={1.6} position={[0, 0.3, 0.2]} />
            <Tag position={[0.3, 0, 0]} text="Your item" show={exploded} />
            <Tag position={[0.3, 0.12, 0]} text="Delivered & unboxed" show={(p) => smooth(3.88, 4, p)} />
          </group>
        </group>
      </group>

      <Tag position={[W / 2 + 0.06, -0.1, 0]} text="Wera outer carton" show={exploded} />
      <Tag position={[W / 2, 0.05, D / 2]} text="Sealed, labelled & scanned" show={(p) => bump(1, 0.32, p)} />
      <Tag
        position={[W / 2, H / 2 + 0.05, 0]}
        text="Your parcel"
        show={(p) => smooth(1.8, 1.95, p) * (1 - smooth(3.2, 3.35, p))}
      />
    </group>
  );
}

/* ── floor (grid + contact shadow) and camera rig ──────────────────────────── */
function Floor() {
  const prog = useContext(Progress);
  const g = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const p = prog.current;
    g.current!.position.y = keys(p, [
      [0, -0.42],
      [1.3, -0.42],
      [1.8, -1.33],
      [2.2, -1.33],
      [2.6, -1.2],
      [3.4, -1.2],
      [3.8, -0.42],
    ]);
    const d = smooth(3.8, 4, p);
    ring.current!.visible = d > 0.01;
    ring.current!.scale.setScalar(0.6 + d * 0.5 + Math.sin(state.clock.elapsedTime * 2) * 0.015);
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = d * 0.8;
  });
  return (
    <group ref={g}>
      <Grid
        position={[0, -0.003, 0]}
        args={[30, 30]}
        cellSize={0.25}
        cellThickness={0.6}
        cellColor="#16406b"
        sectionSize={1}
        sectionThickness={1}
        sectionColor="#2b5f93"
        fadeDistance={16}
        fadeStrength={1.6}
        infiniteGrid
      />
      <ContactShadows opacity={0.6} scale={14} blur={2.4} far={3.2} resolution={512} color="#000814" />
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[0.95, 0.975, 96]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Rig({ target, stages }: { target: MutableRefObject<number>; stages: number }) {
  const prog = useContext(Progress);
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    prog.current = THREE.MathUtils.damp(prog.current, target.current * (stages - 1), 3.2, Math.min(dt, 0.05));
    const p = prog.current;
    const t = state.clock.elapsedTime;
    const dist = keys(p, [
      [0, 7.6],
      [1, 5.9],
      [2, 9.4],
      [3, 12.6],
      [4, 6.2],
    ]);
    const ty = keys(p, [
      [0, 0.8],
      [1, 0.02],
      [2, -0.3],
      [3, -0.65],
      [4, 0.3],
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
        [2, 0.5],
        [3, 0.66],
        [4, 0.36],
      ]) +
      state.pointer.y * 0.04;
    const th =
      keys(p, [
        [0, 0.72],
        [1, 0.5],
        [2, 0.82],
        [3, 0.55],
        [4, 0.45],
      ]) +
      state.pointer.x * 0.1 +
      Math.sin(t * 0.2) * 0.03;
    state.camera.position.set(
      Math.sin(th) * Math.cos(el) * dist,
      ty + Math.sin(el) * dist,
      tz + Math.cos(th) * Math.cos(el) * dist,
    );
    look.set(0, ty, tz);
    state.camera.lookAt(look);
  });
  return null;
}

function Scene({ target, stages }: { target: MutableRefObject<number>; stages: number }) {
  const tex = useMemo(
    () => ({
      board: cardboardTexture(7),
      inner: cardboardTexture(21, '#f3ede3', '#e4dacb'),
      others: cardboardTexture(13),
      tape: tapeTexture(),
      label: labelTexture(),
      plainLabel: plainLabelTexture(),
      bubbles: bubbleTexture(),
    }),
    [],
  );
  const plainTape = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c9a06a', roughness: 0.4, transparent: true, opacity: 0.9 }),
    [],
  );
  return (
    <>
      <Rig target={target} stages={stages} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={['#e3ecf7', '#0b2342', 0.75]} />
      <directionalLight position={[4, 6, 5]} intensity={2.2} color="#fff4e2" />
      <directionalLight position={[-5, 2.5, -4]} intensity={0.9} color="#E8CD73" />
      <Floor />
      <OurParcel board={tex.board} innerBoard={tex.inner} tapeTex={tex.tape} labelTex={tex.label} bubbles={tex.bubbles} />
      {OTHERS.map((o, i) => (
        <OtherParcel key={i} o={o} i={i} board={tex.others} tape={plainTape} label={tex.plainLabel} />
      ))}
      <AirContainer />
      <Tag position={[-1.75, 0.95, 0.68]} text="Consolidated air container" show={(p) => bump(2, 0.32, p)} />
      <Tag position={[-2.25, -0.25, -1.85]} text="Sorted by destination" show={(p) => bump(3, 0.32, p)} />
    </>
  );
}

export default function JourneyScene3D({
  progress,
  stages,
  active,
  children,
}: {
  progress: MutableRefObject<number>;
  stages: number;
  active: boolean;
  children?: ReactNode;
}) {
  const eased = useRef(0);
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [5, 3.5, 5.5], fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-hidden
    >
      <Progress.Provider value={eased}>
        <Scene target={progress} stages={stages} />
        {children}
      </Progress.Provider>
    </Canvas>
  );
}
