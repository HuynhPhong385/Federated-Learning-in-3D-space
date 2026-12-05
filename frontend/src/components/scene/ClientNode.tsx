import { Suspense } from 'react';
import type { DeviceType, NodeStatus } from '../../types/node';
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
  position: [number, number, number];
}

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
  const modelPath = CLIENT_MODEL_PATHS[deviceType];
  const scale = CLIENT_MODEL_SCALES[deviceType];
  const statusColor = STATUS_COLORS[status];

  return (
    <group position={position} name={`client-${id}`}>
      <ModelErrorBoundary fallback={<ClientPlaceholder color={statusColor} />}>
        <Suspense fallback={<ClientPlaceholder color={statusColor} />}>
          <DeviceModel modelPath={modelPath} scale={scale} />
        </Suspense>
      </ModelErrorBoundary>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.55, 0.72, 24]} />
        <meshBasicMaterial color={statusColor} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}