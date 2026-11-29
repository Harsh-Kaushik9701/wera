import { useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';

/* ── Procedural textures (no downloads) ─────────────────────────────────────── */
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function cardboardTexture(seed = 7) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#c09062');
  grad.addColorStop(1, '#a97a4e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const r = rand(seed);
  // fibres
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '90,60,30' : '230,200,160'},${0.05 + r() * 0.07})`;
    g.lineWidth = r() * 1.2;
    const x = r() * 512;
    const y = r() * 512;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 8 + r() * 30, y + (r() - 0.5) * 2);
    g.stroke();
  }
  // speckles
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = `rgba(60,40,20,${r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1.3, 1.3);
  }
  // corrugation hint
  for (let y = 0; y < 512; y += 9) {
    g.fillStyle = 'rgba(255,255,255,0.025)';
    g.fillRect(0, y, 512, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function tapeTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#071d3a';
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = 'rgba(212,175,55,0.9)';
  g.fillRect(0, 8, 1024, 3);
  g.fillRect(0, 117, 1024, 3);
  g.font = '700 46px Sora Variable, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillStyle = '#D4AF37';
  for (let x = 20; x < 1024; x += 250) g.fillText('WERA', x, 66);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(0, 0, 1024, 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function labelTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbfaf6';
  g.fillRect(0, 0, 768, 512);
  g.fillStyle = '#061B36';
  g.fillRect(0, 0, 768, 110);
  g.fillStyle = '#D4AF37';
  g.font = '700 60px Sora Variable, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('WERA', 36, 58);
  g.font = '600 20px Manrope Variable, Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fillText('INTERNATIONAL COURIER', 470, 58);
  g.fillStyle = '#061B36';
  g.font = '700 22px Manrope Variable, Arial, sans-serif';
  g.fillText('FROM', 36, 160);
  g.fillText('SHIP TO', 400, 160);
  g.fillStyle = 'rgba(6,27,54,0.18)';
  for (let i = 0; i < 3; i++) {
    g.fillRect(36, 192 + i * 30, 300, 10);
    g.fillRect(400, 192 + i * 30, 330, 10);
  }
  // barcode (decorative)
  const r = rand(3);
  let x = 36;
  g.fillStyle = '#061B36';
  while (x < 560) {
    const w = 2 + Math.floor(r() * 6);
    g.fillRect(x, 320, w, 140);
    x += w + 2 + Math.floor(r() * 5);
  }
  g.strokeStyle = '#D4AF37';
  g.lineWidth = 5;
  g.strokeRect(600, 330, 128, 128);
  g.font = '800 30px Sora Variable, Arial, sans-serif';
  g.fillStyle = '#D4AF37';
  g.fillText('INTL', 625, 395);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const W = 1.7;
const H = 1.15;
const D = 1.25;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bump = (center: number, width: number, x: number) => Math.max(0, 1 - Math.abs(x - center) / width);

function Parcel({ progress, stages }: { progress: MutableRefObject<number>; stages: number }) {
  const group = useRef<THREE.Group>(null);
  const label = useRef<THREE.Mesh>(null);
  const streaks = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => ({ board: cardboardTexture(), tape: tapeTexture(), label: labelTexture() }), []);
  const eased = useRef(0);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    eased.current = THREE.MathUtils.damp(eased.current, progress.current * (stages - 1), 4, dt);
    const p = eased.current;
    const g = group.current!;
    const transit = bump(2, 1, p);
    g.rotation.y = -0.65 + p * 0.4 + Math.sin(t * 0.5) * 0.05;
    g.rotation.x = 0.22 + Math.sin(t * 0.4) * 0.03 - transit * 0.08;
    g.rotation.z = -transit * 0.14;
    g.position.y = Math.sin(t * 1.1) * 0.05 + transit * 0.25 - smooth(3.2, 4, p) * 0.12;
    g.position.x = transit * 0.15;

    const ls = 0.55 + smooth(0, 0.7, p) * 0.45;
    label.current!.scale.setScalar(ls);
    (label.current!.material as THREE.MeshStandardMaterial).opacity = smooth(0, 0.5, p) * 0.98 + 0.02;

    streaks.current!.children.forEach((m, i) => {
      const mesh = m as THREE.Mesh;
      mesh.position.x = 1.6 - ((t * 2.2 + i * 0.37) % 1) * 4.2;
      (mesh.material as THREE.MeshBasicMaterial).opacity = transit * 0.55;
    });

    const done = smooth(3.4, 4, p);
    ring.current!.scale.setScalar(0.6 + done * 0.55 + Math.sin(t * 2) * 0.02 * done);
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = done * 0.8;
  });

  return (
    <>
      <group ref={group}>
        {/* Box */}
        <mesh>
          <boxGeometry args={[W, H, D]} />
          <meshStandardMaterial map={tex.board} roughness={0.88} metalness={0} />
        </mesh>
        {/* Flap seam */}
        <mesh position={[0, H / 2 + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, 0.012]} />
          <meshBasicMaterial color="#6e4a28" transparent opacity={0.5} />
        </mesh>
        {/* Branded tape: top + down front/back */}
        <mesh position={[0, H / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[D + 0.002, 0.34]} />
          <meshStandardMaterial map={tex.tape} roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0, H / 2 - 0.2, D / 2 + 0.003]}>
          <planeGeometry args={[0.34, 0.4]} />
          <meshStandardMaterial color="#071d3a" roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0, H / 2 - 0.2, -D / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.34, 0.4]} />
          <meshStandardMaterial color="#071d3a" roughness={0.35} metalness={0.15} />
        </mesh>
        {/* Shipping label on the front face */}
        <mesh ref={label} position={[0.32, -0.16, D / 2 + 0.004]}>
          <planeGeometry args={[0.9, 0.6]} />
          <meshStandardMaterial map={tex.label} roughness={0.6} transparent />
        </mesh>
        {/* Gold handling mark on the side */}
        <mesh position={[W / 2 + 0.003, -0.2, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.09, 0.115, 48]} />
          <meshBasicMaterial color="#D4AF37" />
        </mesh>
      </group>

      {/* Transit streaks */}
      <group ref={streaks} position={[0, 0.25, -0.2]}>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} position={[0, -0.5 + i * 0.17, -0.3 - (i % 3) * 0.2]}>
            <planeGeometry args={[0.9 + (i % 3) * 0.4, 0.008]} />
            <meshBasicMaterial color="#E8CD73" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Delivered ring */}
      <mesh ref={ring} position={[0, -0.86, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 0.975, 96]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}

export default function Parcel3D({
  progress,
  stages,
  active,
}: {
  progress: MutableRefObject<number>;
  stages: number;
  active: boolean;
}) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.55, 4.6], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-hidden
    >
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#103D67', 0.7]} />
      <directionalLight position={[3, 5, 4]} intensity={2.1} color="#fff6e8" />
      <directionalLight position={[-4, 1, -3]} intensity={0.9} color="#E8CD73" />
      <Parcel progress={progress} stages={stages} />
      <ContactShadows position={[0, -0.88, 0]} opacity={0.4} scale={5} blur={2.6} far={2} resolution={512} color="#031020" />
    </Canvas>
  );
}
