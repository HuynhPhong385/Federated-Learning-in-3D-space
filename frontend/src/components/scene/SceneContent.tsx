import { Grid, Line, useGLTF } from '@react-three/drei';
import type { ClientNodeData, ClientStatus, DeviceType } from '../../types/node';
import { ClientNode } from './ClientNode';
import { ServerNode } from './ServerNode';
import {
  CLIENT_MODEL_PATHS,
  SERVER_MODEL_PATH,
  STATUS_COLORS,
} from './sceneConstants';

useGLTF.preload(SERVER_MODEL_PATH);
Object.values(CLIENT_MODEL_PATHS).forEach((path) => useGLTF.preload(path));

const SERVER_POSITION: [number, number, number] = [0, 0, 0];
const SERVER_LINK_ANCHOR: [number, number, number] = [0, 1.2, 0];
const CLIENT_RADIUS = 5.5;

const SHOWCASE_SPECS: {
  id: string;
  label: string;
  deviceType: DeviceType;
  status: ClientStatus;
}[] = [
  { id: 'c1', label: 'IoT Sensor', deviceType: 'iot', status: 'training' },
  { id: 'c2', label: 'Mobile Node', deviceType: 'mobile', status: 'uploading' },
  { id: 'c3', label: 'Edge Box', deviceType: 'edge', status: 'online' },
  { id: 'c4', label: 'Auto Car', deviceType: 'car', status: 'evaluating' },
  { id: 'c5', label: 'Edge Gateway', deviceType: 'edge', status: 'failed' },
  { id: 'c6', label: 'IoT Relay', deviceType: 'iot', status: 'offline' },
];

const SHOWCASE_CLIENTS: ClientNodeData[] = SHOWCASE_SPECS.map((spec, index) => {
  const angle = (index / SHOWCASE_SPECS.length) * Math.PI * 2;
  const x = Number((Math.cos(angle) * CLIENT_RADIUS).toFixed(2));
  const z = Number((Math.sin(angle) * CLIENT_RADIUS).toFixed(2));

  return {
    ...spec,
    position: [x, 0, z],
  };
});

/**
 * Nội dung 3D của mạng Federated Learning GĐ 2:
 * 1 Data Center Server ở tâm, 6 Client thuộc 4 nhóm thiết bị và đường kết nối.
 */
export function SceneContent() {
  return (
    <>
      {/* Ánh sáng 3 điểm độc lập, không phụ thuộc HDRI CDN ngoài */}
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#e2e8f0', '#0f172a', 0.6]} />
      <directionalLight
        position={[10, 15, 10]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <directionalLight position={[-8, 6, -8]} intensity={0.45} color="#93c5fd" />
      <pointLight
        position={[0, 3.2, 0]}
        intensity={1.5}
        distance={12}
        color="#818cf8"
      />

      {/* Mặt sàn nhận bóng đổ và lưới vô cực */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0b1120" roughness={0.92} metalness={0.08} />
      </mesh>
      <Grid
        args={[30, 30]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={40}
        infiniteGrid
      />

      <ServerNode position={SERVER_POSITION} />

      {SHOWCASE_CLIENTS.map((client) => {
        const isInactive =
          client.status === 'offline' || client.status === 'failed';
        const clientLinkAnchor: [number, number, number] = [
          client.position[0],
          0.45,
          client.position[2],
        ];

        return (
          <group key={client.id}>
            <ClientNode
              id={client.id}
              deviceType={client.deviceType}
              status={client.status}
              position={client.position}
            />
            <Line
              points={[SERVER_LINK_ANCHOR, clientLinkAnchor]}
              color={STATUS_COLORS[client.status]}
              lineWidth={1.5}
              transparent
              opacity={isInactive ? 0.25 : 0.65}
            />
          </group>
        );
      })}
    </>
  );
}
