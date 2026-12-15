import { Suspense } from 'react';
import { DeviceModel } from './models/DeviceModel';
import { ModelErrorBoundary } from './models/ModelErrorBoundary';
import { SERVER_COLOR, SERVER_MODEL_PATH } from './sceneConstants';

interface ServerNodeProps {
  position?: [number, number, number];
}

function ServerPlaceholder() {
  return (
    <mesh position={[0, 1.25, 0]}>
      <boxGeometry args={[1.4, 2.5, 1.4]} />
      <meshStandardMaterial color={SERVER_COLOR} wireframe />
    </mesh>
  );
}

export function ServerNode({ position = [0, 0, 0] }: ServerNodeProps) {
  return (
    <group position={position} name="fl-server-node">
      <ModelErrorBoundary fallback={<ServerPlaceholder />}>
        <Suspense fallback={<ServerPlaceholder />}>
          <DeviceModel modelPath={SERVER_MODEL_PATH} scale={1} />
        </Suspense>
      </ModelErrorBoundary>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.4, 1.65, 32]} />
        <meshBasicMaterial color={SERVER_COLOR} transparent opacity={0.8} />
      </mesh>
    </group>
  );
}