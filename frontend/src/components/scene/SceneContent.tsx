import { useEffect, useMemo, useState } from 'react';
import { Grid, useGLTF } from '@react-three/drei';
import type { ClientNodeData, ClientStatus, DeviceType } from '../../types/node';
import { ClientNode } from './ClientNode';
import { ServerNode, type ServerActivity } from './ServerNode';
import {
  CLIENT_MODEL_PATHS,
  SERVER_MODEL_PATH,
} from './sceneConstants';
import { BezierTubeLayer } from './vfx/BezierTubeLayer';
import { ParticleTrailSystem } from './vfx/ParticleTrailSystem';
import type { DataLinkSpec } from './vfx/curveUtils';

useGLTF.preload(SERVER_MODEL_PATH);
Object.values(CLIENT_MODEL_PATHS).forEach((path) => useGLTF.preload(path));

export type VfxDemoMode = 'mixed' | 'auto' | 'broadcast' | 'upload';

interface SceneContentProps {
  clients?: ClientNodeData[];
  serverPosition?: [number, number, number];
  demoMode?: VfxDemoMode;
  isPlaying?: boolean;
  speed?: number;
}

const DEFAULT_SERVER_POSITION: [number, number, number] = [0, 0, 0];
const CLIENT_RADIUS = 5.5;

const BASE_CLIENT_SPECS: {
  id: string;
  label: string;
  deviceType: DeviceType;
  mixedStatus: ClientStatus;
  position: [number, number, number];
}[] = (
  [
    { id: 'c1', label: 'IoT Sensor', deviceType: 'iot', mixedStatus: 'training' },
    { id: 'c2', label: 'Mobile Node', deviceType: 'mobile', mixedStatus: 'uploading' },
    { id: 'c3', label: 'Edge Box', deviceType: 'edge', mixedStatus: 'online' },
    { id: 'c4', label: 'Auto Car', deviceType: 'car', mixedStatus: 'evaluating' },
    { id: 'c5', label: 'Edge Gateway', deviceType: 'edge', mixedStatus: 'failed' },
    { id: 'c6', label: 'IoT Relay', deviceType: 'iot', mixedStatus: 'offline' },
  ] as const
).map((spec, index, list) => {
  const angle = (index / list.length) * Math.PI * 2;
  const x = Number((Math.cos(angle) * CLIENT_RADIUS).toFixed(2));
  const z = Number((Math.sin(angle) * CLIENT_RADIUS).toFixed(2));

  return {
    ...spec,
    position: [x, 0, z],
  };
});

const AUTO_CYCLE_PHASES: ClientStatus[] = ['training', 'uploading', 'evaluating'];

function resolveClientStatus(
  mixedStatus: ClientStatus,
  demoMode: VfxDemoMode,
  autoPhase: ClientStatus,
): ClientStatus {
  if (demoMode === 'mixed') return mixedStatus;
  if (mixedStatus === 'failed' || mixedStatus === 'offline') {
    return mixedStatus;
  }
  if (demoMode === 'broadcast') return 'training';
  if (demoMode === 'upload') return 'uploading';
  return autoPhase;
}

function getServerActivity(clients: ClientNodeData[]): ServerActivity {
  if (clients.some((c) => c.status === 'uploading')) return 'aggregating';
  if (clients.some((c) => c.status === 'training')) return 'broadcasting';
  return 'idle';
}

/**
 * Nội dung 3D của mạng Federated Learning GĐ 3:
 * Hỗ trợ truyền trực tiếp mảng `clients` từ ngoài hoặc dùng 6 node mẫu theo `demoMode`.
 */
export function SceneContent({
  clients: externalClients,
  serverPosition = DEFAULT_SERVER_POSITION,
  demoMode = 'mixed',
  isPlaying = true,
  speed = 1,
}: SceneContentProps) {
  const [autoPhaseIndex, setAutoPhaseIndex] = useState(0);

  useEffect(() => {
    if (externalClients || demoMode !== 'auto' || !isPlaying) return;

    const intervalMs = Math.max(900, Math.round(3200 / speed));
    const timer = window.setInterval(() => {
      setAutoPhaseIndex((prev) => (prev + 1) % AUTO_CYCLE_PHASES.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [externalClients, demoMode, isPlaying, speed]);

  const autoPhase = AUTO_CYCLE_PHASES[autoPhaseIndex];

  const resolvedClients = useMemo<ClientNodeData[]>(() => {
    if (externalClients) return externalClients;

    return BASE_CLIENT_SPECS.map((spec) => ({
      id: spec.id,
      label: spec.label,
      deviceType: spec.deviceType,
      status: resolveClientStatus(spec.mixedStatus, demoMode, autoPhase),
      position: spec.position,
    }));
  }, [externalClients, demoMode, autoPhase]);

  const serverAnchor: [number, number, number] = useMemo(
    () => [serverPosition[0], serverPosition[1] + 1.35, serverPosition[2]],
    [serverPosition],
  );

  const dataLinks = useMemo<DataLinkSpec[]>(() => {
    return resolvedClients.map((client) => ({
      id: client.id,
      start: serverAnchor,
      end: [client.position[0], client.position[1] + 0.45, client.position[2]],
      status: client.status,
    }));
  }, [resolvedClients, serverAnchor]);

  const serverActivity = useMemo(
    () => getServerActivity(resolvedClients),
    [resolvedClients],
  );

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
        position={[serverPosition[0], serverPosition[1] + 3.2, serverPosition[2]]}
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

      <ServerNode
        position={serverPosition}
        activity={serverActivity}
        isPlaying={isPlaying}
        speed={speed}
      />

      {resolvedClients.map((client) => (
        <ClientNode
          key={client.id}
          id={client.id}
          deviceType={client.deviceType}
          status={client.status}
          position={client.position}
        />
      ))}

      {/* Hiệu ứng đường cong phát sáng (batched) + chuỗi hạt truyền trọng số (InstancedMesh) */}
      <BezierTubeLayer links={dataLinks} />
      <ParticleTrailSystem links={dataLinks} isPlaying={isPlaying} speed={speed} />
    </>
  );
}
