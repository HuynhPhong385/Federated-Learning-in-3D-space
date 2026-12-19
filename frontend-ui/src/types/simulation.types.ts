export type NodeColorVariant = 'blue' | 'teal' | 'amber' | 'rose';

export type ClientHealthStatus = 'online' | 'warning' | 'isolated';

export interface EdgeClientNode {
  id: string;
  label: string;
  nodeLabel: string;
  status: ClientHealthStatus;
  color: NodeColorVariant;
  gridX: number;
  gridY: number;
  cpuUsage: number;
  ramUsage: number;
  localEpoch: number;
  loss: number;
  accuracy: number;
  latencyMs: number;
  bandwidthMbps?: number;
  samplesCount: number;
}

export type PlaybackStatus = 'playing' | 'paused' | 'stopped';

export type PlaybackSpeed = 1 | 2 | 5;

export type SidebarNavId =
  | 'dashboard'
  | 'builder'
  | 'exchange'
  | 'wallet'
  | 'tradeview'
  | 'incidents'
  | 'fault-injection'
  | 'notifications'
  | 'settings'
  | 'faq';

export interface TelemetryPoint {
  round: number;
  value: number;
}

/* ==================== TYPES CHO MÀN HÌNH TOPOLOGY BUILDER ==================== */

export type BuilderDeviceType = 'server' | 'edge' | 'iot' | 'mobile' | 'non-iid';

export type DataDistributionType = 'IID' | 'Non-IID (α=0.3)' | 'Non-IID (α=0.1)';

export type AggregationAlgorithm = 'FedAvg' | 'FedProx' | 'FedNova' | 'Krum';

export interface BuilderNode {
  id: string;
  label: string;
  deviceType: BuilderDeviceType;
  status: 'online' | 'standby';
  ipAddress: string;
  gridX: number;
  gridY: number;
  latencyMs: number;
  samplesCount: number;
  computeCapGflops: number;
  dataDistribution: DataDistributionType;
  dropoutRate: number;
}

export interface BuilderLink {
  id: string;
  sourceId: string;
  targetId: string;
  bandwidthMbps: number;
  latencyMs: number;
  packetLossPct: number;
}

/* ==================== TYPES CHO MÀN HÌNH GIÁM SÁT SỰ CỐ & TẤN CÔNG ==================== */

/** Nhóm sự cố: tấn công có chủ đích hoặc lỗi hạ tầng/thiết bị */
export type IncidentCategory = 'attack' | 'fault';

export type IncidentType =
  | 'data-poisoning'
  | 'model-poisoning'
  | 'node-dropout'
  | 'bandwidth-congestion'
  | 'resource-exhaustion';

export type IncidentSeverity = 'critical' | 'high' | 'medium' | 'low';

/**
 * - active: đang diễn ra, chưa xử lý
 * - mitigated: đã ngăn chặn (ví dụ node bị cô lập)
 * - resolved: đã xử lý xong / tự phục hồi
 */
export type IncidentStatus = 'active' | 'mitigated' | 'resolved';

export interface SecurityIncident {
  id: string;
  clientId: string;
  clientLabel: string;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  /** Vòng huấn luyện phát hiện sự cố */
  round: number;
  /** Vòng sự cố được xử lý / tự phục hồi (nếu có) */
  closedRound?: number;
  description: string;
}

/* ==================== TYPES CHO MÀN HÌNH INJECT LỖI & MÔ PHỎNG TẤN CÔNG ==================== */

export type FaultInjectionKind = 'node-dropout' | 'bandwidth-congestion' | 'poisoning-attack';

export type DropoutMode = 'hard-disconnect' | 'intermittent';

export type PoisoningMode = 'label-flipping' | 'backdoor-noise' | 'gradient-scaling' | 'sign-flipping';

export type DefenseMechanism = 'none' | 'norm-clipping' | 'krum' | 'trimmed-mean';

export type InjectedFaultStatus = 'active' | 'stopped' | 'completed';

export interface FaultInjectionParams {
  /** Dùng cho node-dropout */
  dropoutMode?: DropoutMode;
  dropoutProbPct?: number;
  /** Dùng cho bandwidth-congestion */
  addedLatencyMs?: number;
  bandwidthLimitMbps?: number;
  packetLossPct?: number;
  /** Dùng cho poisoning-attack */
  poisoningMode?: PoisoningMode;
  poisonRatioPct?: number;
  scaleFactor?: number;
}

export interface InjectedFault {
  id: string;
  name: string;
  kind: FaultInjectionKind;
  targetClientIds: string[];
  params: FaultInjectionParams;
  /** Vòng bắt đầu inject */
  startRound: number;
  /** Số vòng hiệu lực; null = vô thời hạn cho đến khi dừng thủ công */
  durationRounds: number | null;
  /** Vòng kết thúc thực tế (khi hết hạn hoặc bị dừng) */
  endRound?: number;
  status: InjectedFaultStatus;
}