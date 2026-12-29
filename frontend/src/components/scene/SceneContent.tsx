import { useEffect, useMemo, useState } from 'react';
import { Grid, useGLTF } from '@react-three/drei';
import { generateMockClients } from '../../data/mockNodes';
import {
  DEFAULT_SERVER_POSITION,
  SERVER_NODE_ID,
  computeTopologyLayout,
} from '../../layouts';
import type { LayoutResult, LayoutType } from '../../types/layout';
import type { ClientNodeData, ClientStatus, Vec3 } from '../../types/node';
import { ClientNode } from './ClientNode';
import { ServerNode, type ServerActivity } from './ServerNode';
import { CLIENT_MODEL_PATHS, SERVER_MODEL_PATH } from './sceneConstants';
import { BezierTubeLayer } from './vfx/BezierTubeLayer';
import { ParticleTrailSystem } from './vfx/ParticleTrailSystem';
import type { DataLinkSpec } from './vfx/curveUtils';

useGLTF.preload(SERVER_MODEL_PATH);
Object.values(CLIENT_MODEL_PATHS).forEach((path) => useGLTF.preload(path));

export type VfxDemoMode = 'mixed' | 'auto' | 'broadcast' | 'upload';

interface SceneContentProps {
  clients?: readonly ClientNodeData[];
  layout?: LayoutResult;
  layoutType?: LayoutType;
  serverPosition?: Vec3;
  demoMode?: VfxDemoMode;
  isPlaying?: boolean;
  speed?: number;
}

const AUTO_CYCLE_PHASES: ClientStatus[] = ['training', 'uploading', 'evaluating'];
const SERVER_ANCHOR_Y_OFFSET = 1.35;
const CLIENT_ANCHOR_Y_OFFSET = 0.45;

function resolveClientStatus(
  baseStatus: ClientStatus,
  demoMode: VfxDemoMode,
  autoPhase: ClientStatus,
): ClientStatus {
  if (demoMode === 'mixed') return baseStatus;
  if (baseStatus === 'failed' || baseStatus === 'offline') {
    return baseStatus;
  }
  if (demoMode === 'broadcast') return 'training';
  if (demoMode === 'upload') return 'uploading';
  return autoPhase;
}

function getServerActivity(clients: readonly ClientNodeData[]): ServerActivity {
  if (clients.some((c) => c.status === 'uploading')) return 'aggregating';
  if (clients.some((c) => c.status === 'training')) return 'broadcasting';
  return 'idle';
}

function resolveAnchor(
  nodeId: string,
  serverAnchor: Vec3,
  nodePositions: Record<string, Vec3>,
): Vec3 | null {
  if (nodeId === SERVER_NODE_ID) return serverAnchor;
  const pos = nodePositions[nodeId];
  if (!pos) return null;
  return [pos[0], pos[1] + CLIENT_ANCHOR_Y_OFFSET, pos[2]];
}

/**
 * Nội dung 3D của mạng Federated Learning:
 * Kết hợp thuật toán bố trí tự động (GĐ2 - Dev 7: Vòng tròn, Lưới 3D, Bản đồ mạng)
 * với hệ thống VFX Bezier Tube Glow & Instanced Particle Trail (GĐ3 - Dev 5).
 */
export function SceneContent({
  clients: externalClients,
  layout: externalLayout,
  layoutType = 'circular',
  serverPosition = DEFAULT_SERVER_POSITION,
  demoMode = 'mixed',
  isPlaying = true,
  speed = 1,
}: SceneContentProps) {
  const [autoPhaseIndex, setAutoPhaseIndex] = useState(0);

  useEffect(() => {
    if (demoMode !== 'auto' || !isPlaying) return;

    const intervalMs = Math.max(900, Math.round(3200 / speed));
    const timer = window.setInterval(() => {
      setAutoPhaseIndex((prev) => (prev + 1) % AUTO_CYCLE_PHASES.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [demoMode, isPlaying, speed]);

  const autoPhase = AUTO_CYCLE_PHASES[autoPhaseIndex];

  const baseClients = useMemo<readonly ClientNodeData[]>(
    () => externalClients ?? generateMockClients(6),
    [externalClients],
  );

  const activeLayout = useMemo<LayoutResult>(
    () =>
      externalLayout ??
      computeTopologyLayout(baseClients, layoutType, { serverPosition }),
    [externalLayout, baseClients, layoutType, serverPosition],
  );

  const effectiveServerPosition = activeLayout.serverPosition;

  const resolvedClients = useMemo<ClientNodeData[]>(() => {
    return baseClients.map((client) => ({
      ...client,
      status: resolveClientStatus(client.status, demoMode, autoPhase),
      position: activeLayout.nodePositions[client.id] ?? client.position,
    }));
  }, [baseClients, activeLayout, demoMode, autoPhase]);

  const clientById = useMemo(() => {
    const map = new Map<string, ClientNodeData>();
    for (const client of resolvedClients) {
      map.set(client.id, client);
    }
    return map;
  }, [resolvedClients]);

  const serverAnchor = useMemo<Vec3>(
    () => [
      effectiveServerPosition[0],
      effectiveServerPosition[1] + SERVER_ANCHOR_Y_OFFSET,
      effectiveServerPosition[2],
    ],
    [effectiveServerPosition],
  );

  const dataLinks = useMemo<DataLinkSpec[]>(() => {
    const links: DataLinkSpec[] = [];
    for (const link of activeLayout.links) {
      const start = resolveAnchor(
        link.from,
        serverAnchor,
        activeLayout.nodePositions,
      );
      const end = resolveAnchor(
        link.to,
        serverAnchor,
        activeLayout.nodePositions,
      );
      if (!start || !end) continue;

      const targetClient = clientById.get(link.to) ?? clientById.get(link.from);
      // Liên kết ngang (peer) hiển thị nền mảnh trong Bản đồ mạng mà không sinh hạt thừa
      const status: ClientStatus =
        link.kind === 'peer' ? 'offline' : (targetClient?.status ?? 'online');

      links.push({
        id: link.id,
        start,
        end,
        status,
      });
    }
    return links;
  }, [activeLayout, clientById, serverAnchor]);

  const serverActivity = useMemo(
    () => getServerActivity(resolvedClients),
    [resolvedClients],
  );

  const floorSize = Math.max(60, Math.ceil(activeLayout.bounds.radius * 4.5 + 30));
  const gridFadeDistance = Math.max(
    45,
    Math.ceil(activeLayout.bounds.radius * 3.5 + 25),
  );
  const shadowSpan = Math.max(14, Math.ceil(activeLayout.bounds.radius + 6));

  return (
    <>
      {/* Ánh sáng 3 điểm độc lập, không phụ thuộc HDRI CDN ngoài */}
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#e2e8f0', '#0f172a', 0.6]} />
      <directionalLight
        position={[12, 18, 12]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={Math.max(50, shadowSpan * 3)}
        shadow-camera-left={-shadowSpan}
        shadow-camera-right={shadowSpan}
        shadow-camera-top={shadowSpan}
        shadow-camera-bottom={-shadowSpan}
      />
      <directionalLight position={[-8, 6, -8]} intensity={0.45} color="#93c5fd" />
      <pointLight
        position={[
          effectiveServerPosition[0],
          effectiveServerPosition[1] + 3.2,
          effectiveServerPosition[2],
        ]}
        intensity={1.5}
        distance={16}
        color="#818cf8"
      />

      {/* Mặt sàn nhận bóng đổ và lưới vô cực tự co giãn theo quy mô topology */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[floorSize, floorSize]} />
        <meshStandardMaterial color="#0b1120" roughness={0.92} metalness={0.08} />
      </mesh>
      <Grid
        args={[floorSize, floorSize]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={gridFadeDistance}
        infiniteGrid
      />

      <ServerNode
        position={effectiveServerPosition}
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
