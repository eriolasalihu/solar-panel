import { ContactShadows, OrbitControls, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

// A small solar farm: single-axis trackers that turn to follow a sun moving
// east → west, plus a battery unit. Everything is procedural, so the scene
// needs no model or texture downloads.

const ROWS = 3;
const COLS = 5;
const PANEL_W = 1.7;
const PANEL_D = 1.05;
// Fixed tilt toward the viewer so the cells face the camera; the sun backlights them.
const TILT = 0.42;
const SUN_RADIUS = 6;

/** Sun position for a given time; shared by the sun mesh, light and trackers. */
const sunPosition = (t: number, target: THREE.Vector3) => {
  // Swing between morning (east) and evening (west) instead of setting.
  const angle = Math.PI / 2 + Math.sin(t * 0.18) * 0.95;
  // Low and behind the array, so the whole arc stays inside the camera frame.
  return target.set(Math.cos(angle) * SUN_RADIUS, Math.sin(angle) * 1.6, -7);
};

/** Photovoltaic cell pattern drawn once on a canvas. */
const usePanelTexture = () =>
  useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 210;
    const ctx = canvas.getContext('2d')!;

    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#16335c');
    bg.addColorStop(0.55, '#0c1f3d');
    bg.addColorStop(1, '#1d4275');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cols = 10;
    const rows = 6;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    ctx.strokeStyle = 'rgba(160, 196, 235, 0.55)';
    ctx.lineWidth = 2;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, canvas.height);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(canvas.width, r * ch);
      ctx.stroke();
    }
    // Thin busbars across each cell.
    ctx.strokeStyle = 'rgba(200, 220, 245, 0.18)';
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (const f of [0.33, 0.66]) {
        ctx.beginPath();
        ctx.moveTo(0, r * ch + ch * f);
        ctx.lineTo(canvas.width, r * ch + ch * f);
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);

/** Radial alpha so the ground fades into the background instead of ending in an edge. */
const useGroundFade = () =>
  useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#9a9a9a');
    g.addColorStop(0.8, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }, []);

/** Soft radial glow used as a sprite around the sun. */
const useGlowTexture = () =>
  useMemo(() => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    g.addColorStop(0, 'rgba(255, 214, 120, 1)');
    g.addColorStop(0.25, 'rgba(255, 170, 40, 0.55)');
    g.addColorStop(1, 'rgba(255, 140, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }, []);

const Sun = () => {
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.DirectionalLight>(null);
  const glow = useGlowTexture();
  // Start where the animation starts, so the first (or only, with reduced
  // motion) frame already has the sun in place.
  const start = useMemo(() => sunPosition(0, new THREE.Vector3()), []);

  useFrame(({ clock }) => {
    if (!group.current || !light.current) return;
    sunPosition(clock.elapsedTime, group.current.position);
    light.current.position.copy(group.current.position);
  });

  return (
    <>
      <group ref={group} position={start}>
        <mesh>
          <sphereGeometry args={[0.55, 32, 32]} />
          <meshBasicMaterial color='#ffd166' toneMapped={false} />
        </mesh>
        <sprite scale={4.2}>
          <spriteMaterial map={glow} transparent depthWrite={false} />
        </sprite>
      </group>
      <directionalLight
        ref={light}
        position={start}
        intensity={3}
        color='#ffe2b0'
      />
    </>
  );
};

type TrackerProps = {
  position: [number, number, number];
  texture: THREE.Texture;
};

const Tracker = ({ position, texture }: TrackerProps) => {
  const axis = useRef<THREE.Group>(null);
  const sun = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    if (!axis.current) return;
    sunPosition(clock.elapsedTime, sun);
    // Single-axis tracker: roll toward the sun's east-west position.
    const target = -Math.atan2(sun.x - position[0], sun.y) * 0.6;
    axis.current.rotation.z = THREE.MathUtils.lerp(
      axis.current.rotation.z,
      target,
      0.05,
    );
  });

  return (
    <group position={position}>
      {/* Post */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 0.7, 12]} />
        <meshStandardMaterial color='#9aa7b8' metalness={0.6} roughness={0.4} />
      </mesh>
      <group ref={axis} position={[0, 0.72, 0]}>
        <group rotation={[TILT, 0, 0]}>
          {/* Aluminium frame */}
          <mesh>
            <boxGeometry args={[PANEL_W + 0.06, 0.05, PANEL_D + 0.06]} />
            <meshStandardMaterial
              color='#cfd8e3'
              metalness={0.8}
              roughness={0.3}
            />
          </mesh>
          {/* Cells */}
          <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[PANEL_W, PANEL_D]} />
            <meshPhysicalMaterial
              map={texture}
              metalness={0.35}
              roughness={0.22}
              clearcoat={1}
              clearcoatRoughness={0.08}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};

const Battery = () => {
  const led = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (led.current) {
      led.current.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 2.4);
    }
  });

  return (
    <group position={[5.6, 0, 0.6]}>
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[0.9, 1.3, 0.6]} />
        <meshStandardMaterial
          color='#f1f5f9'
          metalness={0.2}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.85, 0.305]}>
        <planeGeometry args={[0.5, 0.06]} />
        <meshStandardMaterial
          ref={led}
          color='#f59e0b'
          emissive='#f59e0b'
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const SolarFarm = () => {
  const texture = usePanelTexture();
  const groundFade = useGroundFade();

  const positions = useMemo(() => {
    const list: [number, number, number][] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        list.push([
          (c - (COLS - 1) / 2) * 2.0 - 0.6,
          0,
          (r - (ROWS - 1) / 2) * 1.75,
        ]);
      }
    }
    return list;
  }, []);

  return (
    <>
      {positions.map((p) => (
        <Tracker key={p.join(',')} position={p} texture={texture} />
      ))}
      <Battery />
      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
        <circleGeometry args={[7.5, 64]} />
        <meshStandardMaterial
          color='#24364f'
          roughness={1}
          transparent
          alphaMap={groundFade}
          depthWrite={false}
        />
      </mesh>
      <ContactShadows
        position={[0, 0.002, 0]}
        scale={20}
        blur={2.4}
        opacity={0.55}
        far={4}
      />
    </>
  );
};

type SolarSceneProps = {
  /** False when the user prefers reduced motion: render one still frame. */
  animate?: boolean;
};

const SolarScene = ({ animate = true }: SolarSceneProps) => (
  <Canvas
    frameloop={animate ? 'always' : 'demand'}
    dpr={[1, 2]}
    camera={{ position: [7.5, 5.2, 9.5], fov: 36 }}
    gl={{ alpha: true, antialias: true }}
  >
    <hemisphereLight args={['#bcd4ff', '#1b2a40', 1.1]} />
    {/* Cool sky fill from the viewer's side so the cell pattern reads. */}
    <directionalLight position={[6, 8, 10]} intensity={0.9} color='#9ec5ff' />
    <Sun />
    <SolarFarm />
    <Sparkles
      count={60}
      scale={[14, 4, 8]}
      position={[0, 2.2, 0]}
      size={2.2}
      speed={animate ? 0.35 : 0}
      color='#fbbf24'
      opacity={0.7}
    />
    <OrbitControls
      enableZoom={false}
      enablePan={false}
      autoRotate={animate}
      autoRotateSpeed={0.35}
      minPolarAngle={0.7}
      maxPolarAngle={1.25}
      target={[0, 0.6, 0]}
    />
  </Canvas>
);

export default SolarScene;
