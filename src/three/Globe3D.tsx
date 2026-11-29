import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import land110 from 'world-atlas/land-110m.json';
import { networkIllustration } from '../config/site';

const R = 1;
const DEG = Math.PI / 180;

export function latLngToVec3(lat: number, lng: number, r = R) {
  const phi = (90 - lat) * DEG;
  const theta = (lng + 180) * DEG;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

/* ── Land mask → dotted sphere ─────────────────────────────────────────────── */
function buildLandMask() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const topo = land110 as unknown as Topology<{ land: GeometryCollection }>;
  const fc = feature(topo, topo.objects.land) as unknown as FeatureCollection<Polygon | MultiPolygon>;
  g.fillStyle = '#fff';
  for (const f of fc.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      // Unwrap longitudes so rings crossing the antimeridian stay continuous,
      // then draw at -360/0/+360 offsets (the canvas clips the excess).
      const rings = poly.map((ring) => {
        let prev = ring[0][0];
        let shift = 0;
        return ring.map(([lng, lat]) => {
          if (lng - prev > 180) shift -= 360;
          else if (lng - prev < -180) shift += 360;
          prev = lng;
          return [lng + shift, lat] as const;
        });
      });
      for (const off of [-360, 0, 360]) {
        g.beginPath();
        for (const ring of rings) {
          ring.forEach(([lng, lat], i) => {
            const x = ((lng + off + 180) / 360) * W;
            const y = ((90 - lat) / 180) * H;
            if (i === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
          });
          g.closePath();
        }
        g.fill('evenodd');
      }
    }
  }
  const data = g.getImageData(0, 0, W, H).data;
  return (lat: number, lng: number) => {
    const x = Math.min(W - 1, Math.max(0, Math.floor(((lng + 180) / 360) * W)));
    const y = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)));
    return data[(y * W + x) * 4] > 128;
  };
}

function useLandDots(samples = 26000) {
  return useMemo(() => {
    const isLand = buildLandMask();
    const pos: number[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < samples; i++) {
      const y = 1 - (i / (samples - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * i;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      const lat = Math.asin(y) / DEG;
      // invert latLngToVec3 for longitude
      const lng = ((Math.atan2(z, -x) / DEG + 360) % 360) - 180;
      if (lat < -56) continue; // keep Antarctica out for a cleaner silhouette
      if (isLand(lat, lng)) pos.push(x * R * 1.001, y * R * 1.001, z * R * 1.001);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return geo;
  }, [samples]);
}

const dotMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSize: { value: 2.4 * Math.min(window.devicePixelRatio, 2) }, uColor: { value: new THREE.Color('#9fb7d3') } },
    vertexShader: /* glsl */ `
      uniform float uSize;
      varying float vFacing;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normalize(position));
        vFacing = dot(n, normalize(-mv.xyz));
        gl_PointSize = uSize * (3.2 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFacing;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float edge = smoothstep(0.5, 0.15, d);
        float a = edge * smoothstep(-0.05, 0.45, vFacing) * 0.9;
        gl_FragColor = vec4(uColor, a);
      }`,
  });

const atmosphereMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        float i = pow(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 3.0);
        gl_FragColor = vec4(0.25, 0.48, 0.78, 1.0) * i * 0.9;
      }`,
  });

/* ── Arcs + travelling particles ───────────────────────────────────────────── */
type Route = {
  name: string;
  curve: THREE.CubicBezierCurve3;
  points: THREE.Vector3[];
  end: THREE.Vector3;
  speed: number;
  offset: number;
};

function useRoutes(): Route[] {
  return useMemo(() => {
    const { hub, destinations } = networkIllustration;
    const a = latLngToVec3(hub.lat, hub.lng);
    return destinations.map((d, i) => {
      const b = latLngToVec3(d.lat, d.lng);
      const dist = a.distanceTo(b);
      const lift = 1 + dist * 0.17;
      const c1 = a.clone().lerp(b, 0.25).normalize().multiplyScalar(lift);
      const c2 = a.clone().lerp(b, 0.75).normalize().multiplyScalar(lift);
      const curve = new THREE.CubicBezierCurve3(a, c1, c2, b);
      return { name: d.name, curve, points: curve.getPoints(80), end: b, speed: 0.09 + (i % 3) * 0.02, offset: i * 0.13 };
    });
  }, []);
}

function Particles({ routes }: { routes: Route[] }) {
  const PER = 3;
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let k = 0;
    routes.forEach((r) => {
      for (let j = 0; j < PER; j++) {
        const u = (t * r.speed + r.offset + j * 0.045) % 1;
        tmp.position.copy(r.curve.getPointAt(u));
        const s = (1 - j * 0.3) * (0.6 + Math.sin(u * Math.PI) * 0.6);
        tmp.scale.setScalar(s);
        tmp.updateMatrix();
        ref.current!.setMatrixAt(k++, tmp.matrix);
      }
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, routes.length * PER]}>
      <sphereGeometry args={[0.011, 10, 10]} />
      <meshBasicMaterial color="#F3DC8A" toneMapped={false} />
    </instancedMesh>
  );
}

function Marker({
  pos,
  label,
  hub,
  onHover,
}: {
  pos: THREE.Vector3;
  label: string;
  hub?: boolean;
  onHover: (v: string | null) => void;
}) {
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize()), [pos]);
  const seed = useMemo(() => Math.random() * 3, []);
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.6 + seed) % 1;
    ring.current!.scale.setScalar(1 + t * (hub ? 2.6 : 1.8));
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = (1 - t) * (hover ? 0.95 : 0.6);
  });
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHover(true);
    onHover(label);
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    setHover(false);
    onHover(null);
    document.body.style.cursor = '';
  };
  return (
    <group position={pos.clone().multiplyScalar(1.003)} quaternion={q}>
      <mesh>
        <circleGeometry args={[hub ? 0.022 : 0.014, 24]} />
        <meshBasicMaterial color={hover ? '#FFF2C4' : '#E8CD73'} toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[hub ? 0.03 : 0.02, hub ? 0.036 : 0.025, 40]} />
        <meshBasicMaterial color="#D4AF37" transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh onPointerOver={over} onPointerOut={out} visible={false}>
        <circleGeometry args={[0.07, 12]} />
        <meshBasicMaterial />
      </mesh>
      {hover && (
        <Html center distanceFactor={4} position={[0, 0, 0.02]} style={{ pointerEvents: 'none' }}>
          <div className="border-gold/40 bg-midnight/85 -translate-y-7 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap text-white backdrop-blur">
            {label}
            {networkIllustration.showIllustrativeNote && <span className="text-gold-light/80"> · illustrative</span>}
          </div>
        </Html>
      )}
    </group>
  );
}

function Globe({ onHover, spin }: { onHover: (v: string | null) => void; spin: boolean }) {
  const spinRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin && spinRef.current) spinRef.current.rotation.y += dt * 0.08;
  });
  const dots = useLandDots();
  const routes = useRoutes();
  const dotMat = useMemo(dotMaterial, []);
  const atmo = useMemo(atmosphereMaterial, []);
  const { hub } = networkIllustration;
  const hubPos = useMemo(() => latLngToVec3(hub.lat, hub.lng), [hub.lat, hub.lng]);

  return (
    <group rotation={[0.18, 0, 0]}>
      <group ref={spinRef}>
        <mesh>
          <sphereGeometry args={[R * 0.995, 64, 64]} />
          <meshStandardMaterial color="#082448" roughness={0.9} metalness={0.1} emissive="#061B36" emissiveIntensity={0.6} />
        </mesh>
        <points geometry={dots} material={dotMat} />
        <mesh scale={1.18} material={atmo}>
          <sphereGeometry args={[R, 48, 48]} />
        </mesh>
        {routes.map((r) => (
          <Line key={r.name} points={r.points} color="#D4AF37" lineWidth={1.1} transparent opacity={0.55} toneMapped={false} />
        ))}
        <Particles routes={routes} />
        <Marker pos={hubPos} label={hub.name} hub onHover={onHover} />
        {routes.map((r) => (
          <Marker key={r.name} pos={r.end} label={r.name} onHover={onHover} />
        ))}
      </group>
    </group>
  );
}

export default function Globe3D({ active, onHover }: { active: boolean; onHover: (v: string | null) => void }) {
  const { hub } = networkIllustration;
  const cam = useMemo(() => latLngToVec3(hub.lat * 0.6 + 8, hub.lng - 25, 3.7).toArray(), [hub.lat, hub.lng]);
  const [dragging, setDragging] = useState(false);
  // Touch devices: no drag controls (they would block page scrolling) — the globe spins on its own.
  const [fine] = useState(() => window.matchMedia('(pointer: fine)').matches);
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={fine ? [1, 1.75] : [1, 1.5]}
      camera={{ position: cam as [number, number, number], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onPointerDown={() => setDragging(true)}
      onPointerUp={() => setDragging(false)}
      style={fine ? { cursor: dragging ? 'grabbing' : 'grab' } : undefined}
    >
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 3, 5]} intensity={1.2} color="#bcd4f0" />
      <Globe onHover={onHover} spin={!fine} />
      {fine && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.06}
          rotateSpeed={0.55}
          autoRotate={!dragging}
          autoRotateSpeed={0.45}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.72}
        />
      )}
    </Canvas>
  );
}
