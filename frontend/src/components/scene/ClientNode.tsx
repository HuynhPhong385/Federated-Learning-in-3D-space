import { useFrame } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { DeviceType, NodeStatus, Vec3 } from '../../types/node';
import { DeviceModel } from './models/DeviceModel';
import { ModelErrorBoundary } from './models/ModelErrorBoundary';
import {
  CLIENT_MODEL_PATHS,
  CLIENT_MODEL_SCALES,
  STATUS_COLORS,
} from './sceneConstants';

interface ClientNodeProps {
  id: string;
  deviceType: DeviceType;
  status: NodeStatus;
  position: Vec3;
}

const POSITION_DAMP_LAMBDA = 7;
const SNAP_EPSILON = 0.002;

function ClientPlaceholder({ color }: { color: string }) {
  return (
    <mesh position={[0, 0.5, 0]}>
      <sphereGeometry args={[0.45, 16, 16]} />
      <meshStandardMaterial color={color} wireframe />
    </mesh>
  );
}

export function ClientNode({
  id,
  deviceType,
  status,
  position,
}: ClientNodeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hasInitializedRef = useRef(false);
  const targetPositionRef = useRef<Vec3>(position);

  useLayoutEffect(() => {
    targetPositionRef.current = position;
    const group = groupRef.current;
    if (group && !hasInitializedRef.current) {
      group.position.set(position[0], position[1], position[2]);
      hasInitializedRef.current = true;
    }
  }, [position]);

  const modelPath = CLIENT_MODEL_PATHS[deviceType];
  const scale = CLIENT_MODEL_SCALES[deviceType];
  const statusColor = STATUS_COLORS[status];

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const [tx, ty, tz] = targetPositionRef.current;
    const dx = tx - group.position.x;
    const dy = ty - group.position.y;
    const dz = tz - group.position.z;

    if (
      Math.abs(dx) < SNAP_EPSILON &&
      Math.abs(dy) < SNAP_EPSILON &&
      Math.abs(dz) < SNAP_EPSILON
    ) {
      if (dx !== 0 || dy !== 0 || dz !== 0) {
        group.position.set(tx, ty, tz);
      }
      return;
    }

    const clampedDelta = Math.min(delta, 0.1);
    group.position.set(
      THREE.MathUtils.damp(group.position.x, tx, POSITION_DAMP_LAMBDA, clampedDelta),
      THREE.MathUtils.damp(group.position.y, ty, POSITION_DAMP_LAMBDA, clampedDelta),
      THREE.MathUtils.damp(group.position.z, tz, POSITION_DAMP_LAMBDA, clampedDelta),
    );
  });

  return (
    <group ref={groupRef} name={`client-${id}`}>
      <ModelErrorBoundary fallback={<ClientPlaceholder color={statusColor} />}>
        <Suspense fallback={<ClientPlaceholder color={statusColor} />}>
          <DeviceModel modelPath={modelPath} scale={scale} />
        </Suspense>
      </ModelErrorBoundary>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.72, 0.88, 32]} />
        <meshBasicMaterial color={statusColor} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}
