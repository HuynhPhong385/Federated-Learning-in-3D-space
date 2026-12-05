import { Suspense } from 'react';
import { DeviceModel } from './models/DeviceModel';
import { SERVER_MODEL_PATH } from './sceneConstants';

interface ServerNodeProps {
  position?: [number, number, number];
}

function ServerPlaceholder() {
  return (
    <mesh position={[0, 1.25, 0]}>
      <boxGeometry args={[1.4, 2.5, 1.4]} />
      <meshStandardMaterial color="#3b82f6" wireframe />
    </mesh>
  );
}

export function ServerNode({ position = [0, 0, 0] }: ServerNodeProps) {
  return (
    <group position={position} name="fl-server-node">
      <Suspense fallback={<ServerPlaceholder />}>
        <DeviceModel modelPath={SERVER_MODEL_PATH} scale={1} />
      </Suspense>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.4, 1.65, 32]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}