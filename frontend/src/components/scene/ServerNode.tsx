import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DeviceModel } from './models/DeviceModel';
import { ModelErrorBoundary } from './models/ModelErrorBoundary';
import { SERVER_COLOR, SERVER_MODEL_PATH } from './sceneConstants';

export type ServerActivity = 'idle' | 'broadcasting' | 'aggregating';

interface ServerNodeProps {
  position?: [number, number, number];
  activity?: ServerActivity;
  isPlaying?: boolean;
  speed?: number;
}

const ACTIVITY_COLORS: Record<ServerActivity, string> = {
  idle: SERVER_COLOR,
  broadcasting: '#38bdf8',
  aggregating: '#f59e0b',
};

function ServerPlaceholder() {
  return (
    <mesh position={[0, 1.25, 0]}>
      <boxGeometry args={[1.4, 2.5, 1.4]} />
      <meshStandardMaterial color={SERVER_COLOR} wireframe />
    </mesh>
  );
}

export function ServerNode({
  position = [0, 0, 0],
  activity = 'idle',
  isPlaying = true,
  speed = 1,
}: ServerNodeProps) {
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const phaseRef = useRef(0);

  const ringColor = ACTIVITY_COLORS[activity];

  useFrame((_, delta) => {
    const ring = pulseRingRef.current;
    const mat = pulseMatRef.current;
    if (!ring || !mat) return;

    if (activity === 'idle') {
      ring.scale.setScalar(1);
      mat.opacity = 0.25;
      return;
    }

    if (isPlaying) {
      phaseRef.current = (phaseRef.current + Math.min(delta, 0.05) * 1.3 * speed) % 1;
    }

    const pulseScale = 1 + phaseRef.current * 0.45;
    ring.scale.setScalar(pulseScale);
    mat.opacity = 0.65 * (1 - phaseRef.current);
  });

  return (
    <group position={position} name="fl-server-node">
      <ModelErrorBoundary fallback={<ServerPlaceholder />}>
        <Suspense fallback={<ServerPlaceholder />}>
          <DeviceModel modelPath={SERVER_MODEL_PATH} scale={1} />
        </Suspense>
      </ModelErrorBoundary>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.4, 1.65, 32]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.8} />
      </mesh>

      {/* Vòng sóng tín hiệu lan tỏa khi Server đang phát hoặc tổng hợp trọng số */}
      <mesh
        ref={pulseRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.025, 0]}
      >
        <ringGeometry args={[1.68, 1.84, 32]} />
        <meshBasicMaterial
          ref={pulseMatRef}
          color={ringColor}
          transparent
          opacity={0.25}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
