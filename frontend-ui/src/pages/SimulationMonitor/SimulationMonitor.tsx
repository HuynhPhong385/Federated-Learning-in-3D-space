import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFENSE_META,
  buildIncidentsFromInjection,
  computeFaultImpactOnClient,
} from '../../data/faultInjectionData';
import {
  INITIAL_AMBER_SERIES,
  INITIAL_EDGE_CLIENTS,
  INITIAL_TEAL_SERIES,
} from '../../data/simulationMockData';
import type { UserSession } from '../../types/auth.types';
import {
  loadAppSettings,
  saveAppSettings,
  type AppSettings,
} from '../../types/settings.types';
import type {
  AggregationAlgorithm,
  BuilderLink,
  BuilderNode,
  DefenseMechanism,
  EdgeClientNode,
  FaultInjectionKind,
  FaultInjectionParams,
  InjectedFault,
  NodeColorVariant,
  PlaybackSpeed,
  PlaybackStatus,
  SidebarNavId,
  TelemetryPoint,
} from '../../types/simulation.types';
import { useFlWebSocket } from '../../hooks/useFlWebSocket';
import { useIncidentFeed } from '../../hooks/useIncidentFeed';
import { useTelemetryMetrics, type TelemetryMode } from '../../hooks/useTelemetryMetrics';
import { FaultInjection } from '../FaultInjection/FaultInjection';
import { IncidentMonitor } from '../IncidentMonitor/IncidentMonitor';
import { Settings } from '../Settings/Settings';
import { TopologyBuilder } from '../TopologyBuilder/TopologyBuilder';
import { LiveConnectionBar } from './components/LiveConnectionBar';
import { RightHudPanel } from './components/RightHudPanel';
import { Sidebar } from './components/Sidebar';
import { SimulationViewport } from './components/SimulationViewport';
import { SystemMetricsChart } from './components/SystemMetricsChart';
import { TopHeader } from './components/TopHeader';
import { TopologyPanel } from './components/TopologyPanel';
import { TrainingMetricsChart } from './components/TrainingMetricsChart';
import './SimulationMonitor.css';

const DEFAULT_WS_URL =
  (import.meta.env.VITE_FL_WS_URL as string | undefined) || 'ws://localhost:8000/ws';
const DEFAULT_WS_TOPIC =
  (import.meta.env.VITE_FL_WS_TOPIC as string | undefined) || 'fl_events';

interface SimulationMonitorProps {
  session: UserSession;
  onUpdateProfile: (patch: { username: string; email?: string; clusterId: string }) => {
    ok: boolean;
    message: string;
  };
  onChangePassword: (currentPassword: string, newPassword: string) => {
    ok: boolean;
    message: string;
  };
  onLogout: () => void;
}

export function SimulationMonitor({
  session,
  onUpdateProfile,
  onChangePassword,
  onLogout,
}: SimulationMonitorProps) {
  const [settings, setSettings] = useState<AppSettings>(loadAppSettings);
  const [activeNav, setActiveNav] = useState<SidebarNavId>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isTopologyOpen, setIsTopologyOpen] = useState(true);

  const [telemetryMode, setTelemetryMode] = useState<TelemetryMode>('mock');
  const [wsUrl, setWsUrl] = useState<string>(DEFAULT_WS_URL);

  const [clients, setClients] = useState<EdgeClientNode[]>(INITIAL_EDGE_CLIENTS);
  const [selectedClientId, setSelectedClientId] = useState<string | null>('client-1');

  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('paused');
  const [speed, setSpeed] = useState<PlaybackSpeed>(() => loadAppSettings().defaultSpeed);
  const [roundCount, setRoundCount] = useState<number>(8);

  const [amberSeries, setAmberSeries] = useState<TelemetryPoint[]>(INITIAL_AMBER_SERIES);
  const [tealSeries, setTealSeries] = useState<TelemetryPoint[]>(INITIAL_TEAL_SERIES);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Kịch bản Inject lỗi & phòng thủ (Attack & Fault Simulation Core)
  const [injectedFaults, setInjectedFaults] = useState<InjectedFault[]>([]);
  const [defense, setDefense] = useState<DefenseMechanism>(() => loadAppSettings().defaultDefense);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveAppSettings(next);
    if (next.defaultDefense !== settings.defaultDefense) {
      setDefense(next.defaultDefense);
    }
    if (next.defaultSpeed !== settings.defaultSpeed) {
      setSpeed(next.defaultSpeed);
    }
  };

  // Luồng sự cố & tấn công mock chạy nền theo vòng huấn luyện (tắt evolve khi Live WS)
  const {
    incidents: mockIncidents,
    resolveIncident,
    mitigateClientIncidents,
    pushIncidents,
    resolveIncidentsByFaultId,
  } = useIncidentFeed(clients, telemetryMode === 'live' ? 0 : roundCount);

  // Chuỗi dữ liệu lịch sử cho 2 biểu đồ Recharts ở HUD bên phải (hỗ trợ cả Mock & Live WS)
  const {
    telemetryHistory,
    latestPoint,
    liveClients,
    liveIncidents,
    liveRound,
    resolvedSelectedClientId,
    ingestFlEvent,
    resetLiveTelemetry,
  } = useTelemetryMetrics({
    mode: telemetryMode,
    clients,
    selectedClientId,
    roundCount,
    amberSeries,
    tealSeries,
    incidents: mockIncidents,
  });

  // Kết nối WebSocket trực tiếp tới middleware (:8000/ws) hoặc mock_telemetry_generator (:8765)
  const {
    status: wsStatus,
    protocol: wsProtocol,
    lastError: wsLastError,
    eventCount: wsEventCount,
    reconnectAttempt: wsReconnectAttempt,
    reconnectNow: reconnectWs,
    resetCounters: resetWsCounters,
  } = useFlWebSocket({
    enabled: telemetryMode === 'live',
    url: wsUrl,
    topic: DEFAULT_WS_TOPIC,
    onEvent: ingestFlEvent,
  });

  const activeClients = telemetryMode === 'live' ? liveClients : clients;
  const activeIncidents = telemetryMode === 'live' ? liveIncidents : mockIncidents;
  const displayRound = telemetryMode === 'live' ? (liveRound ?? 0) : roundCount;
  const effectiveSelectedClientId =
    telemetryMode === 'live' ? resolvedSelectedClientId : selectedClientId;
  const hudGlobalLoss = latestPoint?.globalLoss ?? null;
  const hudGlobalAccuracy =
    telemetryMode === 'live' ? (latestPoint?.globalAccuracy ?? null) : undefined;

  const openIncidentCount = activeIncidents.filter((inc) => inc.status === 'active').length;
  const activeFaultCount = injectedFaults.filter((f) => f.status === 'active').length;
  const selectedClientLabel = activeClients.find((c) => c.id === effectiveSelectedClientId)?.label;

  const handleChangeTelemetryMode = (nextMode: TelemetryMode) => {
    if (nextMode === telemetryMode) return;
    if (nextMode === 'live') {
      setPlaybackStatus('paused');
      resetLiveTelemetry();
      resetWsCounters();
      setSelectedClientId(null);
      setTelemetryMode('live');
    } else {
      resetLiveTelemetry();
      resetWsCounters();
      setTelemetryMode('mock');
      setSelectedClientId(clients[0]?.id ?? null);
    }
  };

  const handleChangeWsUrl = (nextUrl: string) => {
    resetLiveTelemetry();
    resetWsCounters();
    setWsUrl(nextUrl);
  };

  const handleResetLive = () => {
    resetLiveTelemetry();
    resetWsCounters();
  };

  const simRef = useRef({ roundCount, clients, injectedFaults, defense });
  useEffect(() => {
    simRef.current = { roundCount, clients, injectedFaults, defense };
  }, [roundCount, clients, injectedFaults, defense]);

  const advanceSimulationStep = useCallback(() => {
    const {
      roundCount: prevRound,
      clients: currentClients,
      injectedFaults: currentFaults,
      defense: currentDefense,
    } = simRef.current;
    const nextRound = prevRound + 1;

    // 1. Kiểm tra các kịch bản inject đã hết thời lượng hiệu lực
    const expiredFaults: InjectedFault[] = [];
    const nextFaults: InjectedFault[] = currentFaults.map((f) => {
      if (
        f.status === 'active' &&
        f.durationRounds !== null &&
        nextRound >= f.startRound + f.durationRounds
      ) {
        expiredFaults.push(f);
        return { ...f, status: 'completed', endRound: nextRound };
      }
      return f;
    });

    if (expiredFaults.length > 0) {
      setInjectedFaults(nextFaults);
      expiredFaults.forEach((f) => resolveIncidentsByFaultId(f.id, nextRound));
    }

    const activeFaults = nextFaults.filter((f) => f.status === 'active');
    const releasedDropIds = new Set(
      expiredFaults
        .filter((f) => f.kind === 'node-dropout')
        .flatMap((f) => f.targetClientIds),
    );
    const stillDroppedIds = new Set(
      activeFaults
        .filter((f) => f.kind === 'node-dropout')
        .flatMap((f) => f.targetClientIds),
    );

    // 2. Tính telemetry vòng mới cho từng node, kết hợp tác động của các fault đang active
    let totalPoisonImpact = 0;
    let totalCongestionImpact = 0;
    let droppedCount = 0;

    const nextClients: EdgeClientNode[] = currentClients.map((client, idx) => {
      const wasReleasedFromDropout =
        client.status === 'isolated' &&
        releasedDropIds.has(client.id) &&
        !stillDroppedIds.has(client.id);

      const wave = Math.sin(nextRound * 0.7 + idx * 1.3);
      const baseCpu = Math.max(38, Math.min(96, Math.round(70 + wave * 18)));
      const baseRam = Math.max(
        55,
        Math.min(98, Math.round(82 + Math.cos(nextRound * 0.5 + idx) * 12)),
      );
      const baseLoss = Math.max(
        0.06,
        Number((client.loss * 0.985 + Math.abs(wave) * 0.004).toFixed(2)),
      );
      const baseAcc = Math.min(99.2, Number((client.accuracy + 0.14).toFixed(1)));
      const baseLatency = Math.max(
        10,
        Math.min(75, Math.round((client.latencyMs > 120 ? 28 : client.latencyMs) + wave * 4)),
      );
      const baseStatus = baseCpu >= 85 || baseRam >= 90 ? 'warning' : 'online';

      const hasInjectedDropout = activeFaults.some(
        (f) => f.kind === 'node-dropout' && f.targetClientIds.includes(client.id),
      );
      if (client.status === 'isolated' && !wasReleasedFromDropout && !hasInjectedDropout) {
        return {
          ...client,
          cpuUsage: Math.max(8, client.cpuUsage - 12),
          ramUsage: Math.max(24, client.ramUsage - 10),
        };
      }

      const baselineNode: EdgeClientNode = {
        ...client,
        status: baseStatus,
        cpuUsage: baseCpu,
        ramUsage: baseRam,
        localEpoch: client.localEpoch + 1,
        loss: baseLoss,
        accuracy: baseAcc,
        latencyMs: baseLatency,
      };

      const impact = computeFaultImpactOnClient(baselineNode, activeFaults, nextRound, idx);
      if (impact.isDropped) {
        droppedCount += 1;
        return {
          ...baselineNode,
          localEpoch: client.localEpoch,
          ...impact.patch,
        };
      }

      totalPoisonImpact += impact.poisonIntensity;
      totalCongestionImpact += impact.congestionIntensity;

      return {
        ...baselineNode,
        ...impact.patch,
      };
    });

    // 3. Cập nhật chuỗi Loss & Sai số hội tụ toàn cục dựa trên tác động thực tế & phòng thủ
    const mitigation = DEFENSE_META[currentDefense].mitigationRatio;
    const nodeFactor = Math.max(1, currentClients.length);
    const effectivePoisonSpike = (totalPoisonImpact / nodeFactor) * 28 * (1 - mitigation);
    const effectiveNetDrag =
      (totalCongestionImpact / nodeFactor) * 4.5 + (droppedCount / nodeFactor) * 3.5;

    setRoundCount(nextRound);
    setClients(nextClients);

    setAmberSeries((prev) => {
      const last = prev[prev.length - 1]?.value ?? 45;
      const baseDelta = Math.sin(nextRound * 0.8) * 1.8 - 1.1;
      const nextVal = Math.max(
        10,
        Math.min(96, last + baseDelta + effectivePoisonSpike + effectiveNetDrag),
      );
      return [...prev.slice(-11), { round: nextRound, value: Number(nextVal.toFixed(1)) }];
    });

    setTealSeries((prev) => {
      const last = prev[prev.length - 1]?.value ?? 48;
      const baseDelta = Math.cos(nextRound * 0.65) * 1.5 - 1.3;
      const nextVal = Math.max(
        8,
        Math.min(96, last + baseDelta + effectivePoisonSpike * 0.9 + effectiveNetDrag * 0.8),
      );
      return [...prev.slice(-11), { round: nextRound, value: Number(nextVal.toFixed(1)) }];
    });
  }, [resolveIncidentsByFaultId]);

  // Tắt hoàn toàn interval giả lập khi đang ở chế độ Live WS
  useEffect(() => {
    if (telemetryMode === 'live' || playbackStatus !== 'playing') {
      return undefined;
    }

    const intervalMs = Math.max(250, Math.round(1400 / speed));
    const timer = window.setInterval(() => {
      advanceSimulationStep();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [telemetryMode, playbackStatus, speed, advanceSimulationStep]);

  const handleChangePlayback = (nextStatus: PlaybackStatus) => {
    if (telemetryMode === 'live') {
      if (nextStatus === 'stopped') {
        handleResetLive();
      }
      return;
    }

    setPlaybackStatus(nextStatus);
    if (nextStatus === 'stopped') {
      setRoundCount(1);
      setClients(INITIAL_EDGE_CLIENTS.map((client) => ({ ...client, localEpoch: 1 })));
      setAmberSeries([INITIAL_AMBER_SERIES[0]]);
      setTealSeries([INITIAL_TEAL_SERIES[0]]);
      setInjectedFaults([]);
    }
  };

  const handleApplyBuiltTopology = (
    builtNodes: BuilderNode[],
    builtLinks: BuilderLink[],
    algorithm: AggregationAlgorithm,
  ) => {
    if (algorithm === 'Krum') {
      setDefense('krum');
    }
    const colorByDevice: Record<BuilderNode['deviceType'], NodeColorVariant> = {
      server: 'blue',
      edge: 'blue',
      mobile: 'teal',
      iot: 'amber',
      'non-iid': 'rose',
    };
    const serverIds = new Set(
      builtNodes.filter((n) => n.deviceType === 'server').map((n) => n.id),
    );

    const nextClients: EdgeClientNode[] = builtNodes
      .filter((n) => n.deviceType !== 'server')
      .map((n, idx) => {
        const isHeavy = n.deviceType === 'iot';
        const nodeLinks = builtLinks.filter((l) => l.sourceId === n.id || l.targetId === n.id);
        const serverLinks = nodeLinks.filter(
          (l) => serverIds.has(l.sourceId) || serverIds.has(l.targetId),
        );
        const relevantLinks = serverLinks.length > 0 ? serverLinks : nodeLinks;

        const bandwidthMbps =
          relevantLinks.length > 0
            ? Number(
                Math.max(
                  0.1,
                  relevantLinks.reduce((sum, l) => sum + l.bandwidthMbps, 0) /
                    relevantLinks.length,
                ).toFixed(1),
              )
            : undefined;
        const latencyMs =
          relevantLinks.length > 0
            ? Math.max(
                1,
                Math.round(
                  relevantLinks.reduce((sum, l) => sum + l.latencyMs, 0) / relevantLinks.length,
                ),
              )
            : Math.round(n.latencyMs);

        return {
          id: n.id,
          label: `Client_${idx + 1}`,
          nodeLabel: n.label,
          status: isHeavy ? 'warning' : 'online',
          color: colorByDevice[n.deviceType],
          gridX: n.gridX,
          gridY: n.gridY,
          cpuUsage: isHeavy ? 86 : n.deviceType === 'edge' ? 62 : 58,
          ramUsage: isHeavy ? 91 : 74,
          localEpoch: 1,
          loss: n.deviceType === 'non-iid' ? 0.34 : 0.24,
          accuracy: n.deviceType === 'non-iid' ? 86.5 : 91.2,
          latencyMs,
          bandwidthMbps,
          samplesCount: n.samplesCount,
        };
      });

    if (nextClients.length > 0) {
      resetLiveTelemetry();
      resetWsCounters();
      setTelemetryMode('mock');
      setClients(nextClients);
      setSelectedClientId(nextClients[0].id);
      setRoundCount(1);
      setAmberSeries([INITIAL_AMBER_SERIES[0]]);
      setTealSeries([INITIAL_TEAL_SERIES[0]]);
      setInjectedFaults([]);
      setPlaybackStatus('playing');
      setActiveNav('dashboard');
    }
  };

  const handleInjectFault = (config: {
    name: string;
    kind: FaultInjectionKind;
    targetClientIds: string[];
    params: FaultInjectionParams;
    durationRounds: number | null;
  }) => {
    const newFault: InjectedFault = {
      id: `fault-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: config.name,
      kind: config.kind,
      targetClientIds: config.targetClientIds,
      params: config.params,
      startRound: roundCount,
      durationRounds: config.durationRounds,
      status: 'active',
    };

    setInjectedFaults((prev) => [newFault, ...prev]);
    setClients((prev) =>
      prev.map((client, idx) => {
        if (!newFault.targetClientIds.includes(client.id)) return client;
        const impact = computeFaultImpactOnClient(client, [newFault], roundCount, idx);
        return { ...client, ...impact.patch };
      }),
    );
    pushIncidents(buildIncidentsFromInjection(newFault, clients));
  };

  const handleStopFault = (faultId: string) => {
    const target = injectedFaults.find((f) => f.id === faultId);
    if (!target || target.status !== 'active') return;

    const nextFaults: InjectedFault[] = injectedFaults.map((f) =>
      f.id === faultId ? { ...f, status: 'stopped', endRound: roundCount } : f,
    );
    setInjectedFaults(nextFaults);
    resolveIncidentsByFaultId(faultId, roundCount);

    const remainingActive = nextFaults.filter((f) => f.status === 'active');
    setClients((prev) =>
      prev.map((client) => {
        if (!target.targetClientIds.includes(client.id)) return client;
        const stillHasDropout = remainingActive.some(
          (f) => f.kind === 'node-dropout' && f.targetClientIds.includes(client.id),
        );
        const stillHasCongestion = remainingActive.some(
          (f) => f.kind === 'bandwidth-congestion' && f.targetClientIds.includes(client.id),
        );
        const restoredLatency =
          target.kind === 'bandwidth-congestion' && !stillHasCongestion
            ? Math.min(client.latencyMs, 26)
            : target.kind === 'node-dropout' && !stillHasDropout
              ? 24
              : client.latencyMs;
        const restoredStatus =
          target.kind === 'node-dropout' && !stillHasDropout
            ? client.cpuUsage >= 85 || client.ramUsage >= 90
              ? 'warning'
              : 'online'
            : client.status;

        return {
          ...client,
          status: restoredStatus,
          latencyMs: restoredLatency,
        };
      }),
    );
  };

  const handleClearAllFaults = () => {
    const activeOnes = injectedFaults.filter((f) => f.status === 'active');
    if (activeOnes.length === 0) return;

    const affectedIds = new Set(activeOnes.flatMap((f) => f.targetClientIds));
    setInjectedFaults((prev) =>
      prev.map((f) => (f.status === 'active' ? { ...f, status: 'stopped', endRound: roundCount } : f)),
    );
    activeOnes.forEach((f) => resolveIncidentsByFaultId(f.id, roundCount));

    setClients((prev) =>
      prev.map((client) => {
        if (!affectedIds.has(client.id)) return client;
        const restoredStatus = client.cpuUsage >= 85 || client.ramUsage >= 90 ? 'warning' : 'online';
        return {
          ...client,
          status: restoredStatus,
          latencyMs: Math.min(client.latencyMs, 28),
        };
      }),
    );
  };

  const handleToggleIsolateClient = (clientId: string) => {
    // Ở chế độ Live WS, trạng thái node do backend quyết định
    if (telemetryMode === 'live') return;

    const target = clients.find((client) => client.id === clientId);
    if (target && target.status !== 'isolated') {
      mitigateClientIncidents(clientId);
    }
    setClients((prev) =>
      prev.map((client) => {
        if (client.id !== clientId) return client;
        if (client.status === 'isolated') {
          const restoredStatus = client.cpuUsage >= 85 || client.ramUsage >= 90 ? 'warning' : 'online';
          return { ...client, status: restoredStatus };
        }
        return { ...client, status: 'isolated' };
      }),
    );
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(2.0, Number((prev + settings.zoomStep).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(0.35, Number((prev - settings.zoomStep).toFixed(2))));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleToggleTopology = () => {
    if (!isTopologyOpen && isSidebarCollapsed) {
      setIsSidebarCollapsed(false);
    }
    setIsTopologyOpen((prev) => !prev);
  };

  const handleInspectClientIn3D = (clientId: string) => {
    setSelectedClientId(clientId);
    setActiveNav('dashboard');
  };

  const warningCount = activeClients.filter((c) => c.status === 'warning').length;

  return (
    <div className="sim-layout">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onLogout={onLogout}
        isCollapsed={isSidebarCollapsed}
        incidentCount={openIncidentCount}
        activeFaultCount={activeFaultCount}
      />

      <div className="sim-main-shell">
        <TopHeader
          session={session}
          onToggleTopology={handleToggleTopology}
          onResetCamera={handleResetView}
          onOpenSettings={() => setActiveNav('settings')}
          onOpenIncidents={() => setActiveNav('incidents')}
          language={settings.language}
          onToggleLanguage={() =>
            handleUpdateSettings({
              ...settings,
              language: settings.language === 'vi' ? 'en' : 'vi',
            })
          }
          notificationCount={warningCount + openIncidentCount}
        />

        {activeNav === 'builder' ? (
          <TopologyBuilder
            isPaletteOpen={isTopologyOpen}
            zoom={zoom}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            pan={pan}
            onPanChange={setPan}
            onResetView={handleResetView}
            onApplyToSimulation={handleApplyBuiltTopology}
          />
        ) : activeNav === 'incidents' ? (
          <IncidentMonitor
            clients={activeClients}
            incidents={activeIncidents}
            roundCount={displayRound}
            playbackStatus={telemetryMode === 'live' ? 'playing' : playbackStatus}
            onChangePlayback={handleChangePlayback}
            onIsolateClient={handleToggleIsolateClient}
            onResolveIncident={resolveIncident}
            onInspectClient={handleInspectClientIn3D}
          />
        ) : activeNav === 'fault-injection' ? (
          <FaultInjection
            clients={clients}
            injectedFaults={injectedFaults}
            defense={defense}
            onChangeDefense={setDefense}
            roundCount={roundCount}
            playbackStatus={playbackStatus}
            onChangePlayback={handleChangePlayback}
            onStepForward={advanceSimulationStep}
            amberSeries={amberSeries}
            tealSeries={tealSeries}
            onInjectFault={handleInjectFault}
            onStopFault={handleStopFault}
            onClearAllFaults={handleClearAllFaults}
            onToggleIsolateClient={handleToggleIsolateClient}
            onInspectClient={handleInspectClientIn3D}
            onOpenIncidents={() => setActiveNav('incidents')}
          />
        ) : activeNav === 'settings' ? (
          <Settings
            session={session}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onUpdateProfile={onUpdateProfile}
            onChangePassword={onChangePassword}
            onLogout={onLogout}
          />
        ) : (
          <div className="sim-workspace">
            <TopologyPanel
              clients={activeClients}
              selectedClientId={effectiveSelectedClientId}
              onSelectClient={setSelectedClientId}
              isOpen={isTopologyOpen}
            />

            <SimulationViewport
              clients={activeClients}
              selectedClientId={effectiveSelectedClientId}
              onSelectClient={setSelectedClientId}
              playbackStatus={telemetryMode === 'live' ? 'playing' : playbackStatus}
              onChangePlayback={handleChangePlayback}
              onStepForward={telemetryMode === 'live' ? () => undefined : advanceSimulationStep}
              speed={speed}
              onChangeSpeed={setSpeed}
              roundCount={displayRound}
              zoom={zoom}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              pan={pan}
              onPanChange={setPan}
              onResetView={handleResetView}
              showGrid={settings.showGrid}
              showWeightVfx={settings.showWeightVfx}
              showNodeLabels={settings.showNodeLabels}
              showFpsCounter={settings.showFpsCounter}
              clusterLabel={session.clusterId}
              algorithmLabel={settings.defaultAlgorithm}
            />

            <RightHudPanel
              clients={activeClients}
              selectedClientId={effectiveSelectedClientId}
              onSelectClient={setSelectedClientId}
              onToggleIsolateClient={handleToggleIsolateClient}
              amberSeries={amberSeries}
              tealSeries={tealSeries}
              roundCount={displayRound}
              globalLoss={hudGlobalLoss}
              globalAccuracy={hudGlobalAccuracy}
              chartsSlot={
                <>
                  <LiveConnectionBar
                    mode={telemetryMode}
                    onChangeMode={handleChangeTelemetryMode}
                    wsUrl={wsUrl}
                    onChangeWsUrl={handleChangeWsUrl}
                    status={wsStatus}
                    protocol={wsProtocol}
                    lastError={wsLastError}
                    eventCount={wsEventCount}
                    reconnectAttempt={wsReconnectAttempt}
                    onReconnect={reconnectWs}
                    onResetLive={handleResetLive}
                  />
                  <TrainingMetricsChart
                    data={telemetryHistory}
                    selectedClientLabel={selectedClientLabel}
                  />
                  <SystemMetricsChart
                    data={telemetryHistory}
                    selectedClientLabel={selectedClientLabel}
                  />
                </>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}