import { useMemo, useState } from 'react';
import {
  DEFENSE_META,
  DROPOUT_MODE_META,
  FAULT_KIND_META,
  FAULT_PRESETS,
  POISONING_MODE_META,
  buildBackendInjectionPayload,
  summarizeFaultParams,
  type FaultPreset,
} from '../../data/faultInjectionData';
import type {
  DefenseMechanism,
  DropoutMode,
  EdgeClientNode,
  FaultInjectionKind,
  FaultInjectionParams,
  InjectedFault,
  PlaybackStatus,
  PoisoningMode,
  TelemetryPoint,
} from '../../types/simulation.types';
import './FaultInjection.css';

interface FaultInjectionProps {
  clients: EdgeClientNode[];
  injectedFaults: InjectedFault[];
  defense: DefenseMechanism;
  onChangeDefense: (defense: DefenseMechanism) => void;
  roundCount: number;
  playbackStatus: PlaybackStatus;
  onChangePlayback: (status: PlaybackStatus) => void;
  onStepForward: () => void;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  onInjectFault: (config: {
    name: string;
    kind: FaultInjectionKind;
    targetClientIds: string[];
    params: FaultInjectionParams;
    durationRounds: number | null;
  }) => void;
  onStopFault: (faultId: string) => void;
  onClearAllFaults: () => void;
  onToggleIsolateClient: (clientId: string) => void;
  onInspectClient: (clientId: string) => void;
  onOpenIncidents: () => void;
}

const FAULT_KINDS: FaultInjectionKind[] = [
  'node-dropout',
  'bandwidth-congestion',
  'poisoning-attack',
];

const DURATION_OPTIONS: { label: string; value: number | null }[] = [
  { label: '3 vòng', value: 3 },
  { label: '5 vòng', value: 5 },
  { label: '10 vòng', value: 10 },
  { label: 'Vô hạn', value: null },
];

const POISONING_MODES: PoisoningMode[] = [
  'label-flipping',
  'backdoor-noise',
  'gradient-scaling',
  'sign-flipping',
];

const DEFENSE_OPTIONS: DefenseMechanism[] = ['none', 'norm-clipping', 'trimmed-mean', 'krum'];

/* ==================== Biểu đồ ảnh hưởng Loss & Hội tụ ==================== */
function ImpactTelemetryChart({
  amberSeries,
  tealSeries,
  injectionRounds,
}: {
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  injectionRounds: Set<number>;
}) {
  const width = 420;
  const height = 112;
  const maxVal = 100;

  const toCoords = (series: TelemetryPoint[]) =>
    series.map((pt, idx) => {
      const x = series.length > 1 ? (idx / (series.length - 1)) * width : width / 2;
      const clamped = Math.max(0, Math.min(maxVal, pt.value));
      const y = height - (clamped / maxVal) * height;
      return { x, y, ...pt };
    });

  const amberCoords = toCoords(amberSeries);
  const tealCoords = toCoords(tealSeries);

  const buildPath = (coords: { x: number; y: number }[]) =>
    coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const amberPath = buildPath(amberCoords);
  const tealPath = buildPath(tealCoords);
  const amberArea =
    amberCoords.length > 0 ? `${amberPath} L ${width} ${height} L 0 ${height} Z` : '';

  return (
    <div className="fi-chart-wrap">
      <div className="fi-chart-legend">
        <span className="fi-legend-dot is-amber">Tỷ lệ mất mát (%)</span>
        <span className="fi-legend-dot is-teal">Sai số hội tụ (%)</span>
        <span className="fi-legend-dot is-marker">Vòng có Inject</span>
      </div>

      <div className="fi-chart-grid">
        <div className="fi-chart-yaxis">
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
        <svg className="fi-chart-svg" viewBox={`0 0 ${width} ${height + 16}`}>
          <defs>
            <linearGradient id="fi-amber-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((t) => (
            <line
              key={t}
              x1="0"
              x2={width}
              y1={height - t * height + 0.5}
              y2={height - t * height + 0.5}
              stroke={t === 0 ? '#2d3b55' : '#243047'}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
          ))}

          {/* Vạch đánh dấu các vòng đã Inject */}
          {amberCoords.map((pt) =>
            injectionRounds.has(pt.round) ? (
              <line
                key={`mk-${pt.round}`}
                x1={pt.x}
                x2={pt.x}
                y1={0}
                y2={height}
                stroke="#f43f5e"
                strokeOpacity="0.65"
                strokeWidth="1.25"
                strokeDasharray="3 3"
              />
            ) : null,
          )}

          {amberArea && <path d={amberArea} fill="url(#fi-amber-grad)" />}
          {amberPath && (
            <path d={amberPath} fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
          )}
          {tealPath && (
            <path d={tealPath} fill="none" stroke="#2DD4BF" strokeWidth="2" strokeLinecap="round" />
          )}

          {amberCoords.map((pt, idx) => {
            const showLabel =
              idx === 0 || idx === amberCoords.length - 1 || idx % 2 === 0;
            return (
              <g key={pt.round}>
                {injectionRounds.has(pt.round) && (
                  <circle cx={pt.x} cy={pt.y} r="3.5" fill="#f43f5e" stroke="#0f172a" strokeWidth="1.5" />
                )}
                {showLabel && (
                  <text x={pt.x} y={height + 12} textAnchor="middle" className="fi-chart-axis">
                    #{pt.round}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/* ==================== TRANG CHÍNH ==================== */
export function FaultInjection({
  clients,
  injectedFaults,
  defense,
  onChangeDefense,
  roundCount,
  playbackStatus,
  onChangePlayback,
  onStepForward,
  amberSeries,
  tealSeries,
  onInjectFault,
  onStopFault,
  onClearAllFaults,
  onToggleIsolateClient,
  onInspectClient,
  onOpenIncidents,
}: FaultInjectionProps) {
  const [kind, setKind] = useState<FaultInjectionKind>('poisoning-attack');
  const [params, setParams] = useState<FaultInjectionParams>(
    FAULT_KIND_META['poisoning-attack'].defaultParams,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    clients.length > 0 ? [clients[0].id] : [],
  );
  const [durationRounds, setDurationRounds] = useState<number | null>(5);
  const [customName, setCustomName] = useState<string>('');
  const [listTab, setListTab] = useState<'active' | 'history'>('active');
  const [showJson, setShowJson] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  // Lọc lại selectedIds nếu danh sách clients vừa đổi (ví dụ áp dụng topology mới)
  const validSelectedIds = useMemo(() => {
    const validSet = new Set(clients.map((c) => c.id));
    return selectedIds.filter((id) => validSet.has(id));
  }, [clients, selectedIds]);

  const activeFaults = useMemo(
    () => injectedFaults.filter((f) => f.status === 'active'),
    [injectedFaults],
  );
  const historyFaults = useMemo(
    () => injectedFaults.filter((f) => f.status !== 'active'),
    [injectedFaults],
  );

  // Ánh xạ mỗi node -> các loại lỗi đang chịu
  const faultsByClientId = useMemo(() => {
    const map = new Map<string, FaultInjectionKind[]>();
    activeFaults.forEach((f) => {
      f.targetClientIds.forEach((cid) => {
        const list = map.get(cid) ?? [];
        if (!list.includes(f.kind)) list.push(f.kind);
        map.set(cid, list);
      });
    });
    return map;
  }, [activeFaults]);

  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const injectionRounds = useMemo(
    () => new Set(injectedFaults.map((f) => f.startRound)),
    [injectedFaults],
  );

  const activeClients = clients.filter((c) => c.status !== 'isolated');
  const avgAccuracy =
    activeClients.length > 0
      ? activeClients.reduce((sum, c) => sum + c.accuracy, 0) / activeClients.length
      : 0;
  const latestLoss = amberSeries[amberSeries.length - 1]?.value ?? 0;
  const prevLoss = amberSeries[amberSeries.length - 2]?.value ?? latestLoss;
  const lossDelta = latestLoss - prevLoss;

  const handleSelectKind = (nextKind: FaultInjectionKind) => {
    setKind(nextKind);
    setParams({ ...FAULT_KIND_META[nextKind].defaultParams });
  };

  const handleToggleNode = (clientId: string) => {
    setSelectedIds((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId],
    );
  };

  const handleSelectRatio = (ratio: number) => {
    if (ratio <= 0) {
      setSelectedIds([]);
      return;
    }
    const count = Math.max(1, Math.round(clients.length * ratio));
    setSelectedIds(clients.slice(0, count).map((c) => c.id));
  };

  const handleApplyPreset = (preset: FaultPreset, triggerImmediately: boolean) => {
    const count = Math.max(1, Math.round(clients.length * preset.targetRatio));
    // Ưu tiên chọn các node đang online
    const ordered = [...clients].sort((a, b) =>
      a.status === 'isolated' && b.status !== 'isolated' ? 1 : -1,
    );
    const targets = ordered.slice(0, count).map((c) => c.id);

    setKind(preset.kind);
    setParams({ ...preset.params });
    setDurationRounds(preset.durationRounds);
    setSelectedIds(targets);
    setCustomName(preset.title);

    if (triggerImmediately && targets.length > 0) {
      onInjectFault({
        name: preset.title,
        kind: preset.kind,
        targetClientIds: targets,
        params: { ...preset.params },
        durationRounds: preset.durationRounds,
      });
      setListTab('active');
    }
  };

  const handleTriggerInject = () => {
    if (validSelectedIds.length === 0) return;
    const defaultName =
      kind === 'poisoning-attack'
        ? POISONING_MODE_META[params.poisoningMode ?? 'label-flipping'].label
        : FAULT_KIND_META[kind].label;

    onInjectFault({
      name: customName.trim() || `${defaultName} (${validSelectedIds.length} node)`,
      kind,
      targetClientIds: validSelectedIds,
      params: { ...params },
      durationRounds,
    });
    setCustomName('');
    setListTab('active');
  };

  const apiPreview = useMemo(
    () =>
      JSON.stringify(
        buildBackendInjectionPayload(
          kind,
          validSelectedIds,
          params,
          durationRounds,
          defense,
          roundCount,
        ),
        null,
        2,
      ),
    [kind, validSelectedIds, params, durationRounds, defense, roundCount],
  );

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(apiPreview).then(() => {
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    });
  };

  const isPlaying = playbackStatus === 'playing';
  const currentPoisonMode = params.poisoningMode ?? 'label-flipping';
  const isModelPoisoning = POISONING_MODE_META[currentPoisonMode].category === 'model-poisoning';
  const displayedFaults = listTab === 'active' ? activeFaults : historyFaults;

  return (
    <div className="fi-page">
      {/* ===== 1. Header ===== */}
      <div className="fi-page-header">
        <div className="fi-title-block">
          <div className="fi-title-row">
            <h1 className="fi-page-title">Tiêm lỗi &amp; Mô phỏng tấn công</h1>
            <span className="fi-core-badge">Attack &amp; Fault Simulation Core</span>
          </div>
          <p className="fi-page-sub">
            Chủ động tạo sự cố rơi mạng, nghẽn băng thông và Poisoning Attack lên các node FL để
            kiểm thử khả năng chống chịu của mô hình
          </p>
        </div>

        <div className="fi-header-actions">
          <div className="fi-sim-pill">
            <span className={`sim-status-pulse ${isPlaying ? 'is-running' : ''}`} />
            <span>{isPlaying ? 'Đang chạy' : 'Tạm dừng'}</span>
            <span className="fi-sim-round">Vòng #{roundCount}</span>
            <button
              type="button"
              className={`fi-sim-btn ${isPlaying ? 'is-active' : ''}`}
              onClick={() => onChangePlayback(isPlaying ? 'paused' : 'playing')}
              title={isPlaying ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng'}
            >
              {isPlaying ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7 4.5v15l12-7.5-12-7.5z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="fi-sim-btn"
              onClick={onStepForward}
              title="Tiến thêm 1 vòng huấn luyện"
            >
              +1
            </button>
          </div>

          <button type="button" className="fi-ghost-btn" onClick={onOpenIncidents}>
            Xem nhật ký sự cố
          </button>

          {activeFaults.length > 0 && (
            <button type="button" className="fi-clear-btn" onClick={onClearAllFaults}>
              Dừng tất cả ({activeFaults.length})
            </button>
          )}
        </div>
      </div>

      {/* ===== 2. Kịch bản mẫu nhanh ===== */}
      <section className="fi-preset-strip" aria-label="Kịch bản tiêm lỗi nhanh">
        {FAULT_PRESETS.map((preset) => {
          const accent = FAULT_KIND_META[preset.kind].accent;
          return (
            <div key={preset.id} className={`fi-preset-card is-${accent}`}>
              <div className="fi-preset-meta">
                <span className={`fi-preset-tag is-${accent}`}>{preset.tag}</span>
                <strong>{preset.title}</strong>
                <span>
                  {Math.max(1, Math.round(clients.length * preset.targetRatio))} node ·{' '}
                  {preset.durationRounds ? `${preset.durationRounds} vòng` : 'Vô hạn'}
                </span>
              </div>
              <div className="fi-preset-actions">
                <button
                  type="button"
                  className="fi-preset-btn"
                  onClick={() => handleApplyPreset(preset, false)}
                >
                  Nạp
                </button>
                <button
                  type="button"
                  className={`fi-preset-btn is-run is-${accent}`}
                  onClick={() => handleApplyPreset(preset, true)}
                >
                  Chạy ngay
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* ===== 3. Bố cục chính 2 cột ===== */}
      <div className="fi-main-grid">
        {/* ---------- CỘT TRÁI: TRÌNH CẤU HÌNH INJECT ---------- */}
        <section className="fi-card fi-builder-card">
          <div className="fi-card-head">
            <h2 className="fi-card-title">Cấu hình kịch bản Inject</h2>
            <span className="fi-card-hint">Tác động trực tiếp lên cụm FL</span>
          </div>

          {/* Chọn loại sự cố */}
          <div className="fi-field">
            <label className="fi-label">1. Loại lỗi / tấn công</label>
            <div className="fi-kind-grid">
              {FAULT_KINDS.map((k) => {
                const meta = FAULT_KIND_META[k];
                const isSelected = kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    className={`fi-kind-card is-${meta.accent} ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectKind(k)}
                  >
                    <span className="fi-kind-icon">
                      {k === 'node-dropout' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2 2l20 20" />
                          <path d="M8.5 16.5a5 5 0 017 0" />
                          <path d="M5 12.8a10 10 0 015.2-2.6" />
                          <path d="M16.7 11a10 10 0 012.3 1.8" />
                          <circle cx="12" cy="20" r="1" fill="currentColor" />
                        </svg>
                      )}
                      {k === 'bandwidth-congestion' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 19V5" />
                          <path d="M5 12l7-7 7 7" />
                          <path d="M4 19h16" />
                        </svg>
                      )}
                      {k === 'poisoning-attack' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6l8-4z" />
                          <path d="M9.5 9.5l5 5M14.5 9.5l-5 5" />
                        </svg>
                      )}
                    </span>
                    <strong>{meta.label}</strong>
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="fi-helper">{FAULT_KIND_META[kind].subtitle}</p>
          </div>

          {/* Chọn Node mục tiêu */}
          <div className="fi-field">
            <div className="fi-label-row">
              <label className="fi-label">
                2. Node mục tiêu ({validSelectedIds.length}/{clients.length})
              </label>
              <div className="fi-quick-select">
                <button type="button" onClick={() => handleSelectRatio(0.15)}>
                  1 node
                </button>
                <button type="button" onClick={() => handleSelectRatio(0.3)}>
                  30%
                </button>
                <button type="button" onClick={() => handleSelectRatio(0.5)}>
                  50%
                </button>
                <button type="button" onClick={() => handleSelectRatio(0)}>
                  Bỏ chọn
                </button>
              </div>
            </div>

            <div className="fi-node-grid">
              {clients.map((client) => {
                const isPicked = validSelectedIds.includes(client.id);
                const activeKinds = faultsByClientId.get(client.id) ?? [];
                return (
                  <button
                    key={client.id}
                    type="button"
                    className={`fi-node-chip ${isPicked ? 'is-picked' : ''} ${
                      client.status === 'isolated' ? 'is-isolated' : ''
                    }`}
                    onClick={() => handleToggleNode(client.id)}
                  >
                    <div className="fi-node-chip-top">
                      <span className={`sim-topology-status-dot status-${client.status}`} />
                      <strong>{client.label}</strong>
                      {activeKinds.length > 0 && (
                        <span className="fi-node-fault-dots">
                          {activeKinds.map((fk) => (
                            <i key={fk} className={`is-${FAULT_KIND_META[fk].accent}`} />
                          ))}
                        </span>
                      )}
                    </div>
                    <div className="fi-node-chip-sub">
                      <span>{client.latencyMs} ms</span>
                      <span>Acc {client.accuracy.toFixed(0)}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tham số chi tiết theo từng loại */}
          <div className="fi-field">
            <label className="fi-label">3. Tham số mô phỏng</label>

            {kind === 'node-dropout' && (
              <div className="fi-params-box">
                <div className="fi-mode-grid">
                  {(['hard-disconnect', 'intermittent'] as DropoutMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`fi-mode-btn ${
                        (params.dropoutMode ?? 'hard-disconnect') === mode ? 'is-active' : ''
                      }`}
                      onClick={() =>
                        setParams((prev) => ({
                          ...prev,
                          dropoutMode: mode,
                          dropoutProbPct: mode === 'hard-disconnect' ? 100 : (prev.dropoutProbPct ?? 60),
                        }))
                      }
                    >
                      <strong>{DROPOUT_MODE_META[mode].label}</strong>
                      <span>{DROPOUT_MODE_META[mode].desc}</span>
                    </button>
                  ))}
                </div>

                {params.dropoutMode === 'intermittent' && (
                  <div className="fi-slider-row">
                    <div className="fi-slider-head">
                      <span>Xác suất rơi mạng mỗi vòng</span>
                      <strong>{params.dropoutProbPct ?? 60}%</strong>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={95}
                      step={5}
                      value={params.dropoutProbPct ?? 60}
                      onChange={(e) =>
                        setParams((prev) => ({ ...prev, dropoutProbPct: Number(e.target.value) }))
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {kind === 'bandwidth-congestion' && (
              <div className="fi-params-box">
                <div className="fi-slider-row">
                  <div className="fi-slider-head">
                    <span>Độ trễ cộng thêm (Added Latency)</span>
                    <strong>+{params.addedLatencyMs ?? 180} ms</strong>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={450}
                    step={10}
                    value={params.addedLatencyMs ?? 180}
                    onChange={(e) =>
                      setParams((prev) => ({ ...prev, addedLatencyMs: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="fi-slider-row">
                  <div className="fi-slider-head">
                    <span>Giới hạn băng thông uplink</span>
                    <strong>{params.bandwidthLimitMbps ?? 4} Mbps</strong>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
                    value={params.bandwidthLimitMbps ?? 4}
                    onChange={(e) =>
                      setParams((prev) => ({ ...prev, bandwidthLimitMbps: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="fi-slider-row">
                  <div className="fi-slider-head">
                    <span>Tỷ lệ mất gói (Packet Loss)</span>
                    <strong>{params.packetLossPct ?? 18}%</strong>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={60}
                    step={2}
                    value={params.packetLossPct ?? 18}
                    onChange={(e) =>
                      setParams((prev) => ({ ...prev, packetLossPct: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>
            )}

            {kind === 'poisoning-attack' && (
              <div className="fi-params-box">
                <div className="fi-mode-grid">
                  {POISONING_MODES.map((mode) => {
                    const meta = POISONING_MODE_META[mode];
                    return (
                      <button
                        key={mode}
                        type="button"
                        className={`fi-mode-btn ${currentPoisonMode === mode ? 'is-active' : ''}`}
                        onClick={() => setParams((prev) => ({ ...prev, poisoningMode: mode }))}
                      >
                        <div className="fi-mode-title">
                          <strong>{meta.label}</strong>
                          <em className={meta.category === 'model-poisoning' ? 'is-model' : 'is-data'}>
                            {meta.category === 'model-poisoning' ? 'Model' : 'Data'}
                          </em>
                        </div>
                        <span>{meta.desc}</span>
                      </button>
                    );
                  })}
                </div>

                {!isModelPoisoning ? (
                  <div className="fi-slider-row">
                    <div className="fi-slider-head">
                      <span>Tỷ lệ mẫu dữ liệu bị nhiễm độc</span>
                      <strong>{params.poisonRatioPct ?? 45}%</strong>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={params.poisonRatioPct ?? 45}
                      onChange={(e) =>
                        setParams((prev) => ({ ...prev, poisonRatioPct: Number(e.target.value) }))
                      }
                    />
                  </div>
                ) : (
                  <div className="fi-slider-row">
                    <div className="fi-slider-head">
                      <span>
                        Hệ số bóp méo gradient (
                        {currentPoisonMode === 'sign-flipping' ? 'đảo dấu' : 'khuếch đại'})
                      </span>
                      <strong>
                        {currentPoisonMode === 'sign-flipping' ? '×-' : '×'}
                        {params.scaleFactor ?? 5}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={12}
                      step={1}
                      value={params.scaleFactor ?? 5}
                      onChange={(e) =>
                        setParams((prev) => ({ ...prev, scaleFactor: Number(e.target.value) }))
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Thời lượng + Tên kịch bản */}
          <div className="fi-two-col-field">
            <div className="fi-field">
              <label className="fi-label">4. Thời lượng hiệu lực</label>
              <div className="fi-duration-row">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`fi-pill-btn ${durationRounds === opt.value ? 'is-active' : ''}`}
                    onClick={() => setDurationRounds(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="fi-field">
              <label className="fi-label" htmlFor="fi-name-input">
                Nhãn kịch bản (tùy chọn)
              </label>
              <input
                id="fi-name-input"
                type="text"
                className="fi-text-input"
                placeholder={`VD: Test ${FAULT_KIND_META[kind].shortLabel}...`}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
          </div>

          {/* Cơ chế phòng thủ phía FL Server */}
          <div className="fi-field">
            <div className="fi-label-row">
              <label className="fi-label">5. Phòng thủ tổng hợp (FL Server Strategy)</label>
              <span className="fi-defense-hint">{DEFENSE_META[defense].shortDesc}</span>
            </div>
            <div className="fi-defense-grid">
              {DEFENSE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`fi-pill-btn ${defense === opt ? 'is-active' : ''}`}
                  onClick={() => onChangeDefense(opt)}
                >
                  {DEFENSE_META[opt].label}
                </button>
              ))}
            </div>
          </div>

          {/* Xem trước API Payload cho Backend */}
          <div className="fi-api-box">
            <div className="fi-api-head">
              <button
                type="button"
                className="fi-api-toggle"
                onClick={() => setShowJson((prev) => !prev)}
              >
                <span>{showJson ? '▾' : '▸'} Payload API cho Flower Backend</span>
                <code>POST /api/v1/fl/faults/inject</code>
              </button>
              <button type="button" className="fi-copy-btn" onClick={handleCopyJson}>
                {copiedJson ? 'Đã chép' : 'Sao chép JSON'}
              </button>
            </div>
            {showJson && <pre className="fi-json-pre">{apiPreview}</pre>}
          </div>

          {/* Nút Kích hoạt */}
          <button
            type="button"
            className={`fi-submit-btn is-${FAULT_KIND_META[kind].accent}`}
            disabled={validSelectedIds.length === 0}
            onClick={handleTriggerInject}
          >
            Kích hoạt {FAULT_KIND_META[kind].label} lên {validSelectedIds.length} node (Vòng #
            {roundCount})
          </button>
        </section>

        {/* ---------- CỘT PHẢI: GIÁM SÁT TÁC ĐỘNG & DANH SÁCH ĐANG CHẠY ---------- */}
        <div className="fi-right-col">
          {/* 4 KPI tác động */}
          <section className="fi-kpi-grid" aria-label="Tác động mô phỏng">
            <div className="fi-kpi-card is-rose">
              <span className="fi-kpi-label">KỊCH BẢN ĐANG CHẠY</span>
              <strong className="fi-kpi-val">{activeFaults.length}</strong>
              <span className="fi-kpi-sub">{historyFaults.length} kịch bản đã kết thúc</span>
            </div>

            <div className="fi-kpi-card is-amber">
              <span className="fi-kpi-label">NODE BỊ ẢNH HƯỞNG</span>
              <strong className="fi-kpi-val">
                {faultsByClientId.size}
                <small>/{clients.length}</small>
              </strong>
              <span className="fi-kpi-sub">
                {clients.filter((c) => c.status === 'isolated').length} node cô lập / rơi mạng
              </span>
            </div>

            <div className="fi-kpi-card is-teal">
              <span className="fi-kpi-label">CHÍNH XÁC TOÀN CỤC</span>
              <strong className="fi-kpi-val">{avgAccuracy.toFixed(1)}%</strong>
              <span className="fi-kpi-sub">Phòng thủ: {DEFENSE_META[defense].label}</span>
            </div>

            <div className="fi-kpi-card is-sky">
              <span className="fi-kpi-label">TỶ LỆ MẤT MÁT</span>
              <strong className="fi-kpi-val">{latestLoss.toFixed(1)}%</strong>
              <span className={`fi-kpi-sub ${lossDelta > 0.2 ? 'is-bad' : 'is-good'}`}>
                {lossDelta > 0 ? `+${lossDelta.toFixed(1)}%` : `${lossDelta.toFixed(1)}%`} so với
                vòng trước
              </span>
            </div>
          </section>

          {/* Biểu đồ ảnh hưởng trực tiếp */}
          <section className="fi-card">
            <div className="fi-card-head">
              <h3 className="fi-card-title">Biểu đồ tác động lên hội tụ toàn cục</h3>
              <span className="sim-round-pill">Vòng #{roundCount}</span>
            </div>
            <ImpactTelemetryChart
              amberSeries={amberSeries}
              tealSeries={tealSeries}
              injectionRounds={injectionRounds}
            />
          </section>

          {/* Danh sách kịch bản đang chạy / lịch sử */}
          <section className="fi-card fi-list-card">
            <div className="fi-card-head">
              <h3 className="fi-card-title">Kịch bản Inject</h3>
              <div className="fi-tabs">
                <button
                  type="button"
                  className={`fi-tab-btn ${listTab === 'active' ? 'is-active' : ''}`}
                  onClick={() => setListTab('active')}
                >
                  Đang chạy ({activeFaults.length})
                </button>
                <button
                  type="button"
                  className={`fi-tab-btn ${listTab === 'history' ? 'is-active' : ''}`}
                  onClick={() => setListTab('history')}
                >
                  Lịch sử ({historyFaults.length})
                </button>
              </div>
            </div>

            <div className="fi-fault-list">
              {displayedFaults.length === 0 && (
                <div className="fi-empty">
                  {listTab === 'active'
                    ? 'Chưa có kịch bản inject nào đang chạy. Chọn cấu hình bên trái hoặc bấm một kịch bản mẫu ở trên.'
                    : 'Chưa có lịch sử kịch bản đã kết thúc.'}
                </div>
              )}

              {displayedFaults.map((fault) => {
                const meta = FAULT_KIND_META[fault.kind];
                const elapsed = Math.max(0, roundCount - fault.startRound);
                const progressPct =
                  fault.durationRounds && fault.durationRounds > 0
                    ? Math.min(100, Math.round((elapsed / fault.durationRounds) * 100))
                    : null;

                return (
                  <div key={fault.id} className={`fi-fault-item is-${meta.accent}`}>
                    <div className="fi-fault-top">
                      <div className="fi-fault-title-wrap">
                        <span className={`fi-kind-pill is-${meta.accent}`}>{meta.label}</span>
                        <strong>{fault.name}</strong>
                      </div>
                      {fault.status === 'active' ? (
                        <button
                          type="button"
                          className="fi-stop-btn"
                          onClick={() => onStopFault(fault.id)}
                        >
                          Gỡ lỗi
                        </button>
                      ) : (
                        <span className={`fi-done-tag is-${fault.status}`}>
                          {fault.status === 'completed' ? 'Hoàn tất' : 'Đã dừng'} · #
                          {fault.endRound ?? roundCount}
                        </span>
                      )}
                    </div>

                    <p className="fi-fault-summary">{summarizeFaultParams(fault.kind, fault.params)}</p>

                    <div className="fi-fault-targets">
                      {fault.targetClientIds.map((cid) => {
                        const c = clientById.get(cid);
                        return (
                          <button
                            key={cid}
                            type="button"
                            className="fi-target-tag"
                            title="Mở node trên không gian 3D"
                            onClick={() => onInspectClient(cid)}
                          >
                            <span
                              className={`sim-topology-status-dot status-${c?.status ?? 'isolated'}`}
                            />
                            {c?.label ?? cid}
                          </button>
                        );
                      })}
                    </div>

                    <div className="fi-fault-foot">
                      <span>Bắt đầu vòng #{fault.startRound}</span>
                      {fault.status === 'active' && (
                        <span>
                          {fault.durationRounds
                            ? `Còn ${Math.max(0, fault.durationRounds - elapsed)}/${fault.durationRounds} vòng`
                            : 'Chạy liên tục cho tới khi gỡ'}
                        </span>
                      )}
                    </div>

                    {fault.status === 'active' && progressPct !== null && (
                      <div className="fi-progress-track">
                        <div
                          className={`fi-progress-fill is-${meta.accent}`}
                          style={{ width: `${Math.max(8, progressPct)}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Trạng thái nhanh các node */}
          <section className="fi-card">
            <div className="fi-card-head">
              <h3 className="fi-card-title">Trạng thái thiết bị biên</h3>
              <span className="fi-card-hint">Click cô lập để chặn ảnh hưởng tức thì</span>
            </div>

            <div className="fi-nodes-table-wrap">
              <table className="fi-nodes-table">
                <thead>
                  <tr>
                    <th>Node</th>
                    <th>Lỗi đang tiêm</th>
                    <th>Độ trễ</th>
                    <th>Loss</th>
                    <th>Acc</th>
                    <th className="is-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => {
                    const kinds = faultsByClientId.get(client.id) ?? [];
                    const isIsolated = client.status === 'isolated';
                    return (
                      <tr key={client.id} className={kinds.length > 0 ? 'is-affected' : ''}>
                        <td>
                          <span className="fi-tbl-node">
                            <span className={`sim-topology-status-dot status-${client.status}`} />
                            {client.label}
                          </span>
                        </td>
                        <td>
                          {kinds.length === 0 ? (
                            <span className="fi-clean-tag">Bình thường</span>
                          ) : (
                            <div className="fi-tbl-badges">
                              {kinds.map((fk) => (
                                <span key={fk} className={`fi-mini-badge is-${FAULT_KIND_META[fk].accent}`}>
                                  {FAULT_KIND_META[fk].label}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="fi-num">{client.latencyMs} ms</td>
                        <td className="fi-num">{client.loss.toFixed(2)}</td>
                        <td className="fi-num">{client.accuracy.toFixed(1)}%</td>
                        <td className="is-right">
                          <div className="fi-tbl-actions">
                            <button
                              type="button"
                              className="fi-tbl-btn"
                              onClick={() => onInspectClient(client.id)}
                            >
                              3D
                            </button>
                            <button
                              type="button"
                              className={`fi-tbl-btn ${isIsolated ? 'is-restore' : 'is-danger'}`}
                              onClick={() => onToggleIsolateClient(client.id)}
                            >
                              {isIsolated ? 'Kết nối' : 'Cô lập'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
