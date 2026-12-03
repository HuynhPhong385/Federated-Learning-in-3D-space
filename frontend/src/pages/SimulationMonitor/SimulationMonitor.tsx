import { useCallback, useEffect, useState } from 'react';
import {
  INITIAL_AMBER_SERIES,
  INITIAL_EDGE_CLIENTS,
  INITIAL_TEAL_SERIES,
} from '../../data/simulationMockData';
import type { UserSession } from '../../types/auth.types';
import type {
  EdgeClientNode,
  PlaybackSpeed,
  PlaybackStatus,
  SidebarNavId,
  TelemetryPoint,
} from '../../types/simulation.types';
import { RightHudPanel } from './components/RightHudPanel';
import { Sidebar } from './components/Sidebar';
import { SimulationViewport } from './components/SimulationViewport';
import { TopHeader } from './components/TopHeader';
import { TopologyPanel } from './components/TopologyPanel';
import './SimulationMonitor.css';

interface SimulationMonitorProps {
  session: UserSession;
  onLogout: () => void;
}

export function SimulationMonitor({ session, onLogout }: SimulationMonitorProps) {
  const [activeNav, setActiveNav] = useState<SidebarNavId>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isTopologyOpen, setIsTopologyOpen] = useState(true);

  const [clients, setClients] = useState<EdgeClientNode[]>(INITIAL_EDGE_CLIENTS);
  const [selectedClientId, setSelectedClientId] = useState<string | null>('client-1');

  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('paused');
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [roundCount, setRoundCount] = useState<number>(8);

  const [amberSeries, setAmberSeries] = useState<TelemetryPoint[]>(INITIAL_AMBER_SERIES);
  const [tealSeries, setTealSeries] = useState<TelemetryPoint[]>(INITIAL_TEAL_SERIES);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const advanceSimulationStep = useCallback(() => {
    setRoundCount((prevRound) => {
      const nextRound = prevRound + 1;

      setAmberSeries((prev) => {
        const last = prev[prev.length - 1]?.value ?? 45;
        const delta = Math.sin(nextRound * 0.8) * 2.2 - 1.1;
        const nextVal = Math.max(18, Math.min(85, last + delta));
        return [...prev.slice(-11), { round: nextRound, value: Number(nextVal.toFixed(1)) }];
      });

      setTealSeries((prev) => {
        const last = prev[prev.length - 1]?.value ?? 48;
        const delta = Math.cos(nextRound * 0.65) * 1.8 - 1.3;
        const nextVal = Math.max(14, Math.min(88, last + delta));
        return [...prev.slice(-11), { round: nextRound, value: Number(nextVal.toFixed(1)) }];
      });

      setClients((prevClients) =>
        prevClients.map((client, idx) => {
          const wave = Math.sin(nextRound * 0.7 + idx * 1.3);
          const nextCpu = Math.max(38, Math.min(96, Math.round(70 + wave * 16)));
          const nextGam = Math.max(55, Math.min(98, Math.round(86 + Math.cos(nextRound * 0.5 + idx) * 9)));
          const nextLoss = Math.max(0.08, Number((client.loss * 0.985 + Math.abs(wave) * 0.004).toFixed(2)));
          const nextAcc = Math.min(99.2, Number((client.accuracy + 0.12).toFixed(1)));
          return {
            ...client,
            cpuUsage: nextCpu,
            gamUsage: nextGam,
            localEpoch: client.localEpoch + 1,
            loss: nextLoss,
            accuracy: nextAcc,
          };
        }),
      );

      return nextRound;
    });
  }, []);

  useEffect(() => {
    if (playbackStatus !== 'playing') {
      return undefined;
    }

    const intervalMs = Math.max(250, Math.round(1400 / speed));
    const timer = window.setInterval(() => {
      advanceSimulationStep();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [playbackStatus, speed, advanceSimulationStep]);

  const handleChangePlayback = (nextStatus: PlaybackStatus) => {
    setPlaybackStatus(nextStatus);
    if (nextStatus === 'stopped') {
      setRoundCount(8);
      setClients(INITIAL_EDGE_CLIENTS);
      setAmberSeries(INITIAL_AMBER_SERIES);
      setTealSeries(INITIAL_TEAL_SERIES);
    }
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(1.85, Number((prev + 0.12).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(0.6, Number((prev - 0.12).toFixed(2))));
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

  return (
    <div className="sim-layout">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onLogout={onLogout}
        isCollapsed={isSidebarCollapsed}
      />

      <div className="sim-main-shell">
        <TopHeader
          session={session}
          onToggleTopology={handleToggleTopology}
          onResetCamera={handleResetView}
          notificationCount={3}
        />

        <div className="sim-workspace">
          <TopologyPanel
            clients={clients}
            selectedClientId={selectedClientId}
            onSelectClient={setSelectedClientId}
            isOpen={isTopologyOpen}
          />

          <SimulationViewport
            clients={clients}
            selectedClientId={selectedClientId}
            onSelectClient={setSelectedClientId}
            playbackStatus={playbackStatus}
            onChangePlayback={handleChangePlayback}
            onStepForward={advanceSimulationStep}
            speed={speed}
            onChangeSpeed={setSpeed}
            zoom={zoom}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            pan={pan}
            onPanChange={setPan}
            onResetView={handleResetView}
          />

          <RightHudPanel
            clients={clients}
            selectedClientId={selectedClientId}
            onSelectClient={setSelectedClientId}
            amberSeries={amberSeries}
            tealSeries={tealSeries}
            roundCount={roundCount}
          />
        </div>
      </div>
    </div>
  );
}
