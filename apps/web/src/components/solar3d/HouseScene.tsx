import { ContactShadows } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { usePanelTexture } from './textures';

// A small solar-powered house on a platform, for the dashboard's flow card.
// Procedural like the farm: no model files to download.

const BODY = { w: 3.6, h: 1.8, d: 2.6 };
const BASE_Y = 0.25; // top of the platform
const ROOF_PITCH = 0.5; // rad
const halfD = BODY.d / 2;
const eaveY = BASE_Y + BODY.h;
const ridgeRise = halfD * Math.tan(ROOF_PITCH);
const slabLength = halfD / Math.cos(ROOF_PITCH) + 0.18;

/** Triangle that closes the roof at each end of the house. */
const useGableGeometry = () =>
  useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-halfD, 0);
    shape.lineTo(halfD, 0);
    shape.lineTo(0, ridgeRise);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

const Window = ({
  position,
  size,
  rotationY = 0,
}: {
  position: [number, number, number];
  size: [number, number];
  rotationY?: number;
}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    {/* Frame */}
    <mesh position={[0, 0, -0.005]}>
      <planeGeometry args={[size[0] + 0.08, size[1] + 0.08]} />
      <meshStandardMaterial color='#475569' />
    </mesh>
    {/* Glass with a warm interior glow */}
    <mesh>
      <planeGeometry args={size} />
      <meshStandardMaterial
        color='#6f8fbf'
        emissive='#ffcf99'
        emissiveIntensity={0.12}
        metalness={0.1}
        roughness={0.2}
      />
    </mesh>
  </group>
);

const House = ({ animate }: { animate: boolean }) => {
  const group = useRef<THREE.Group>(null);
  const panelTexture = usePanelTexture();
  const gable = useGableGeometry();

  // A slow sway so the model reads as 3D without spinning away.
  useFrame(({ clock }) => {
    if (group.current && animate) {
      group.current.rotation.y =
        -0.45 + Math.sin(clock.elapsedTime * 0.35) * 0.18;
    }
  });

  const panels = [-1.15, 0, 1.15].flatMap((x) =>
    [-0.36, 0.36].map((z) => [x, z] as const),
  );

  return (
    <group ref={group} rotation={[0, -0.45, 0]}>
      {/* Platform */}
      <mesh position={[0, BASE_Y / 2, 0]}>
        <boxGeometry args={[6.4, BASE_Y, 5]} />
        <meshStandardMaterial color='#e2e8f0' roughness={0.9} />
      </mesh>
      {/* Deck in front of the house */}
      <mesh position={[-1.2, BASE_Y + 0.03, 1.7]}>
        <boxGeometry args={[3.6, 0.06, 1.3]} />
        <meshStandardMaterial color='#cbd5e1' roughness={0.8} />
      </mesh>
      {/* Glass railing along the deck */}
      <mesh position={[-1.2, BASE_Y + 0.25, 2.38]}>
        <boxGeometry args={[3.6, 0.45, 0.03]} />
        <meshPhysicalMaterial
          color='#e0f2fe'
          transparent
          opacity={0.35}
          roughness={0.05}
        />
      </mesh>

      {/* Walls */}
      <mesh position={[0.4, BASE_Y + BODY.h / 2, -0.4]}>
        <boxGeometry args={[BODY.w, BODY.h, BODY.d]} />
        <meshStandardMaterial color='#f8fafc' roughness={0.6} />
      </mesh>
      <Window
        position={[-0.25, BASE_Y + 0.85, -0.4 + halfD + 0.006]}
        size={[1.7, 1.25]}
      />
      <Window
        position={[1.55, BASE_Y + 0.95, -0.4 + halfD + 0.006]}
        size={[0.8, 0.8]}
      />
      <Window
        position={[0.4 + BODY.w / 2 + 0.006, BASE_Y + 0.95, -0.4]}
        size={[1.4, 0.8]}
        rotationY={Math.PI / 2}
      />

      {/* Roof: two sloped slabs over the walls, gables at the ends */}
      <group position={[0.4, eaveY, -0.4]}>
        {[1, -1].map((side) => (
          <group
            key={side}
            position={[0, ridgeRise / 2, (side * halfD) / 2]}
            rotation={[side * ROOF_PITCH, 0, 0]}
          >
            <mesh>
              <boxGeometry args={[BODY.w + 0.3, 0.1, slabLength]} />
              <meshStandardMaterial color='#94a3b8' roughness={0.5} />
            </mesh>
            {/* Panels on the slope that faces the viewer */}
            {side === 1 &&
              panels.map(([x, z]) => (
                <mesh
                  key={`${x},${z}`}
                  position={[x, 0.056, z]}
                  rotation={[-Math.PI / 2, 0, 0]}
                >
                  <planeGeometry args={[1.08, 0.66]} />
                  <meshPhysicalMaterial
                    map={panelTexture}
                    metalness={0.25}
                    roughness={0.35}
                    clearcoat={0.4}
                    clearcoatRoughness={0.3}
                  />
                </mesh>
              ))}
          </group>
        ))}
        {[1, -1].map((side) => (
          <mesh
            key={side}
            geometry={gable}
            position={[(side * BODY.w) / 2, 0, 0]}
            rotation={[0, (side * Math.PI) / 2, 0]}
          >
            <meshStandardMaterial color='#f1f5f9' side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>

      {/* Potted plant on the deck */}
      <group position={[-2.5, BASE_Y + 0.06, 1.6]}>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.16, 0.12, 0.3, 16]} />
          <meshStandardMaterial color='#f1f5f9' />
        </mesh>
        <mesh position={[0, 0.48, 0]}>
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color='#65a30d' roughness={0.8} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, 0.001, 0]}
        scale={12}
        blur={2.6}
        opacity={0.35}
        far={3}
      />
    </group>
  );
};

type HouseSceneProps = {
  /** False when the user prefers reduced motion: render one still frame. */
  animate?: boolean;
};

const HouseScene = ({ animate = true }: HouseSceneProps) => (
  <Canvas
    frameloop={animate ? 'always' : 'demand'}
    dpr={[1, 2]}
    camera={{ position: [12, 10, 15], fov: 26 }}
    gl={{ alpha: true, antialias: true }}
    onCreated={({ camera }) => camera.lookAt(0, 1.1, 0)}
  >
    <hemisphereLight args={['#ffffff', '#dbe3ee', 1.8]} />
    <directionalLight position={[5, 9, 6]} intensity={1.8} color='#fff7ed' />
    <directionalLight position={[-6, 4, -2]} intensity={0.4} color='#dbeafe' />
    <House animate={animate} />
  </Canvas>
);

export default HouseScene;
