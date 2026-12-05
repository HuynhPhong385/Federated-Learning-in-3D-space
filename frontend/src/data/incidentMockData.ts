import type {
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  SecurityIncident,
} from '../types/simulation.types';

/* ==================== META HIỂN THỊ ==================== */

export const INCIDENT_TYPE_META: Record<
  IncidentType,
  { label: string; shortLabel: string; category: IncidentCategory }
> = {
  'data-poisoning': { label: 'Đầu độc dữ liệu', shortLabel: 'Data Poisoning', category: 'attack' },
  'model-poisoning': { label: 'Đầu độc mô hình', shortLabel: 'Model Poisoning', category: 'attack' },
  'node-dropout': { label: 'Node rơi mạng', shortLabel: 'Dropout', category: 'fault' },
  'bandwidth-congestion': { label: 'Nghẽn băng thông', shortLabel: 'Congestion', category: 'fault' },
  'resource-exhaustion': { label: 'Quá tải tài nguyên', shortLabel: 'Overload', category: 'fault' },
};

export const INCIDENT_TYPE_ORDER: IncidentType[] = [
  'data-poisoning',
  'model-poisoning',
  'node-dropout',
  'bandwidth-congestion',
  'resource-exhaustion',
];

export const SEVERITY_META: Record<IncidentSeverity, { label: string; weight: number }> = {
  critical: { label: 'Nghiêm trọng', weight: 34 },
  high: { label: 'Cao', weight: 20 },
  medium: { label: 'Trung bình', weight: 10 },
  low: { label: 'Thấp', weight: 4 },
};

export const SEVERITY_ORDER: IncidentSeverity[] = ['critical', 'high', 'medium', 'low'];

export const STATUS_META: Record<IncidentStatus, { label: string }> = {
  active: { label: 'Đang mở' },
  mitigated: { label: 'Đã ngăn chặn' },
  resolved: { label: 'Đã xử lý' },
};

/** Đồng hồ mô phỏng: mỗi vòng huấn luyện ~ 15 giây kể từ 10:15:00 */
export function formatRoundClock(round: number): string {
  const baseSeconds = 10 * 3600 + 15 * 60;
  const total = baseSeconds + round * 15;
  const hh = Math.floor(total / 3600) % 24;
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return [hh, mm, ss].map((v) => String(v).padStart(2, '0')).join(':');
}

/* ==================== DỮ LIỆU MẪU BAN ĐẦU (khớp với INITIAL_EDGE_CLIENTS) ==================== */

export const INITIAL_INCIDENTS: SecurityIncident[] = [
  {
    id: 'inc-0008',
    clientId: 'client-4',
    clientLabel: 'Client_4',
    type: 'resource-exhaustion',
    severity: 'high',
    status: 'active',
    round: 8,
    description: 'CPU 89% • RAM 94% vượt ngưỡng an toàn, local epoch bị chậm 3 nhịp',
  },
  {
    id: 'inc-0007',
    clientId: 'client-7',
    clientLabel: 'Client_7',
    type: 'bandwidth-congestion',
    severity: 'medium',
    status: 'active',
    round: 7,
    description: 'Độ trễ uplink 53 ms, mất gói 4.2% khi gửi trọng số lên server',
  },
  {
    id: 'inc-0006',
    clientId: 'client-5',
    clientLabel: 'Client_5',
    type: 'data-poisoning',
    severity: 'critical',
    status: 'active',
    round: 6,
    description: 'Phát hiện label flipping: gradient lệch 3.8σ so với trung vị cụm',
  },
  {
    id: 'inc-0004',
    clientId: 'client-3',
    clientLabel: 'Client_3',
    type: 'node-dropout',
    severity: 'high',
    status: 'resolved',
    round: 4,
    closedRound: 6,
    description: 'Mất heartbeat 2 vòng liên tiếp, node đã tự kết nối lại',
  },
  {
    id: 'inc-0003',
    clientId: 'client-2',
    clientLabel: 'Client_2',
    type: 'model-poisoning',
    severity: 'high',
    status: 'mitigated',
    round: 3,
    closedRound: 3,
    description: 'Norm cập nhật cao gấp 6.1× trung vị, bị loại bởi norm clipping',
  },
  {
    id: 'inc-0002',
    clientId: 'client-8',
    clientLabel: 'Client_8',
    type: 'bandwidth-congestion',
    severity: 'low',
    status: 'resolved',
    round: 2,
    closedRound: 3,
    description: 'Băng thông giảm còn 18 Mbps trong 1 vòng, đã phục hồi',
  },
];
