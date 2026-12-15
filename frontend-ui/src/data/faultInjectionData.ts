import type {
  DefenseMechanism,
  DropoutMode,
  EdgeClientNode,
  FaultInjectionKind,
  FaultInjectionParams,
  IncidentSeverity,
  IncidentType,
  InjectedFault,
  PoisoningMode,
  SecurityIncident,
} from '../types/simulation.types';

/* ==================== METADATA HIỂN THỊ ==================== */

export const FAULT_KIND_META: Record<
  FaultInjectionKind,
  {
    label: string;
    shortLabel: string;
    subtitle: string;
    accent: 'amber' | 'sky' | 'rose';
    defaultParams: FaultInjectionParams;
  }
> = {
  'node-dropout': {
    label: 'Node rơi mạng',
    shortLabel: 'Node Dropout',
    subtitle: 'Ngắt heartbeat đột ngột hoặc mất kết nối chập chờn trong vòng huấn luyện',
    accent: 'amber',
    defaultParams: {
      dropoutMode: 'hard-disconnect',
      dropoutProbPct: 100,
    },
  },
  'bandwidth-congestion': {
    label: 'Nghẽn băng thông',
    shortLabel: 'Bandwidth Congestion',
    subtitle: 'Tăng độ trễ uplink, bóp băng thông và gây mất gói khi truyền trọng số',
    accent: 'sky',
    defaultParams: {
      addedLatencyMs: 180,
      bandwidthLimitMbps: 4,
      packetLossPct: 18,
    },
  },
  'poisoning-attack': {
    label: 'Tấn công đầu độc',
    shortLabel: 'Poisoning Attack',
    subtitle: 'Đảo nhãn dữ liệu (Data Poisoning) hoặc bóp méo gradient (Model Poisoning)',
    accent: 'rose',
    defaultParams: {
      poisoningMode: 'label-flipping',
      poisonRatioPct: 45,
      scaleFactor: 5,
    },
  },
};

export const DROPOUT_MODE_META: Record<DropoutMode, { label: string; desc: string }> = {
  'hard-disconnect': {
    label: 'Mất kết nối hoàn toàn',
    desc: 'Node ngừng gửi cập nhật toàn bộ thời gian inject',
  },
  intermittent: {
    label: 'Chập chờn (Straggler)',
    desc: 'Rớt vòng ngẫu nhiên theo xác suất, gây lệch đồng bộ',
  },
};

export const POISONING_MODE_META: Record<
  PoisoningMode,
  { label: string; category: 'data-poisoning' | 'model-poisoning'; desc: string }
> = {
  'label-flipping': {
    label: 'Label Flipping',
    category: 'data-poisoning',
    desc: 'Đảo nhãn tập huấn luyện cục bộ để làm sai lệch biên quyết định',
  },
  'backdoor-noise': {
    label: 'Backdoor / Gaussian Noise',
    category: 'data-poisoning',
    desc: 'Chèn nhiễu phân phối chuẩn & trigger ẩn vào dữ liệu cục bộ',
  },
  'gradient-scaling': {
    label: 'Gradient Scaling (Byzantine)',
    category: 'model-poisoning',
    desc: 'Khuếch đại norm trọng số gửi lên server nhằm áp đảo FedAvg',
  },
  'sign-flipping': {
    label: 'Sign Flipping',
    category: 'model-poisoning',
    desc: 'Đảo ngược dấu gradient khiến mô hình toàn cục phân kỳ nhanh',
  },
};

export const DEFENSE_META: Record<
  DefenseMechanism,
  { label: string; shortDesc: string; mitigationRatio: number }
> = {
  none: {
    label: 'FedAvg (Không phòng thủ)',
    shortDesc: 'Trung bình trọng số chuẩn, rất nhạy với Poisoning',
    mitigationRatio: 0,
  },
  'norm-clipping': {
    label: 'Norm Clipping',
    shortDesc: 'Cắt ngưỡng biên độ gradient bất thường (~55% giảm tác động)',
    mitigationRatio: 0.55,
  },
  'trimmed-mean': {
    label: 'Trimmed Mean',
    shortDesc: 'Loại bỏ các cập nhật cực trị hai đầu (~70% giảm tác động)',
    mitigationRatio: 0.7,
  },
  krum: {
    label: 'Multi-Krum',
    shortDesc: 'Chọn cập nhật gần cụm trung vị nhất (~82% giảm tác động)',
    mitigationRatio: 0.82,
  },
};

export interface FaultPreset {
  id: string;
  title: string;
  tag: string;
  kind: FaultInjectionKind;
  /** Tỷ lệ % số node bị chọn tự động */
  targetRatio: number;
  durationRounds: number | null;
  params: FaultInjectionParams;
}

export const FAULT_PRESETS: FaultPreset[] = [
  {
    id: 'preset-byzantine',
    title: 'Byzantine Scaling 30%',
    tag: 'Model Poisoning',
    kind: 'poisoning-attack',
    targetRatio: 0.3,
    durationRounds: 8,
    params: { poisoningMode: 'gradient-scaling', poisonRatioPct: 60, scaleFactor: 6 },
  },
  {
    id: 'preset-label-flip',
    title: 'Label Flipping cục bộ',
    tag: 'Data Poisoning',
    kind: 'poisoning-attack',
    targetRatio: 0.25,
    durationRounds: 6,
    params: { poisoningMode: 'label-flipping', poisonRatioPct: 50, scaleFactor: 2 },
  },
  {
    id: 'preset-congestion',
    title: 'Nghẽn băng thông cụm biên',
    tag: 'Network Bottleneck',
    kind: 'bandwidth-congestion',
    targetRatio: 0.4,
    durationRounds: 5,
    params: { addedLatencyMs: 220, bandwidthLimitMbps: 3, packetLossPct: 22 },
  },
  {
    id: 'preset-churn',
    title: 'Rơi mạng hàng loạt (Churn)',
    tag: 'Node Dropout',
    kind: 'node-dropout',
    targetRatio: 0.35,
    durationRounds: 4,
    params: { dropoutMode: 'hard-disconnect', dropoutProbPct: 100 },
  },
];

/* ==================== HÀM TIỆN ÍCH ==================== */

export function summarizeFaultParams(kind: FaultInjectionKind, params: FaultInjectionParams): string {
  if (kind === 'node-dropout') {
    const mode = params.dropoutMode ?? 'hard-disconnect';
    return mode === 'hard-disconnect'
      ? 'Mất kết nối hoàn toàn (100%)'
      : `Chập chờn • xác suất rớt ${params.dropoutProbPct ?? 60}%`;
  }
  if (kind === 'bandwidth-congestion') {
    return `+${params.addedLatencyMs ?? 150} ms • ${params.bandwidthLimitMbps ?? 5} Mbps • mất gói ${params.packetLossPct ?? 15}%`;
  }
  const mode = params.poisoningMode ?? 'label-flipping';
  const modeLabel = POISONING_MODE_META[mode].label;
  if (mode === 'gradient-scaling') {
    return `${modeLabel} • hệ số ×${params.scaleFactor ?? 5}`;
  }
  if (mode === 'sign-flipping') {
    return `${modeLabel} • đảo dấu ×-${params.scaleFactor ?? 3}`;
  }
  return `${modeLabel} • nhiễm độc ${params.poisonRatioPct ?? 40}% mẫu`;
}

/** Tạo payload JSON chuẩn để Dev 1-2 & Dev 3-4 đồng bộ API POST /api/faults/inject */
export function buildBackendInjectionPayload(
  kind: FaultInjectionKind,
  targetClientIds: string[],
  params: FaultInjectionParams,
  durationRounds: number | null,
  defense: DefenseMechanism,
  roundCount: number,
) {
  return {
    endpoint: 'POST /api/v1/fl/faults/inject',
    payload: {
      fault_type: kind,
      target_nodes: targetClientIds,
      start_round: roundCount,
      duration_rounds: durationRounds ?? 'indefinite',
      defense_strategy: defense,
      parameters:
        kind === 'node-dropout'
          ? {
              mode: params.dropoutMode ?? 'hard-disconnect',
              drop_probability: Number(((params.dropoutProbPct ?? 100) / 100).toFixed(2)),
            }
          : kind === 'bandwidth-congestion'
            ? {
                added_latency_ms: params.addedLatencyMs ?? 180,
                bandwidth_limit_mbps: params.bandwidthLimitMbps ?? 4,
                packet_loss_rate: Number(((params.packetLossPct ?? 18) / 100).toFixed(2)),
              }
            : {
                attack_mode: params.poisoningMode ?? 'label-flipping',
                poison_ratio: Number(((params.poisonRatioPct ?? 45) / 100).toFixed(2)),
                gradient_scale_factor: params.scaleFactor ?? 5,
              },
    },
  };
}

/** Chuyển 1 kịch bản Inject vừa kích hoạt thành các sự cố gửi sang trang Giám sát sự cố */
export function buildIncidentsFromInjection(
  fault: InjectedFault,
  clients: EdgeClientNode[],
): SecurityIncident[] {
  const clientById = new Map(clients.map((c) => [c.id, c]));

  let incType: IncidentType = 'node-dropout';
  let severity: IncidentSeverity = 'high';

  if (fault.kind === 'node-dropout') {
    incType = 'node-dropout';
    severity = fault.params.dropoutMode === 'hard-disconnect' ? 'high' : 'medium';
  } else if (fault.kind === 'bandwidth-congestion') {
    incType = 'bandwidth-congestion';
    severity =
      (fault.params.addedLatencyMs ?? 0) >= 200 || (fault.params.packetLossPct ?? 0) >= 25
        ? 'high'
        : 'medium';
  } else {
    const mode = fault.params.poisoningMode ?? 'label-flipping';
    incType = POISONING_MODE_META[mode].category;
    severity =
      mode === 'sign-flipping' ||
      (mode === 'gradient-scaling' && (fault.params.scaleFactor ?? 1) >= 4) ||
      (fault.params.poisonRatioPct ?? 0) >= 45
        ? 'critical'
        : 'high';
  }

  const summary = summarizeFaultParams(fault.kind, fault.params);

  return fault.targetClientIds.map((clientId) => {
    const client = clientById.get(clientId);
    return {
      id: `inc-${fault.id}-${clientId}`,
      clientId,
      clientLabel: client?.label ?? clientId,
      type: incType,
      severity,
      status: 'active',
      round: fault.startRound,
      description: `[Inject] ${summary}`,
    };
  });
}

/**
 * Tính tác động tức thời hoặc theo từng vòng của các kịch bản đang active lên một node
 * và trả về cả độ nhiễu tác động lên chỉ số toàn cục.
 */
export function computeFaultImpactOnClient(
  client: EdgeClientNode,
  activeFaults: InjectedFault[],
  round: number,
  clientIdx: number,
): {
  patch: Partial<EdgeClientNode>;
  isDropped: boolean;
  isPoisoned: boolean;
  poisonIntensity: number;
  congestionIntensity: number;
} {
  const myFaults = activeFaults.filter(
    (f) => f.status === 'active' && f.targetClientIds.includes(client.id),
  );
  if (myFaults.length === 0) {
    return {
      patch: {},
      isDropped: false,
      isPoisoned: false,
      poisonIntensity: 0,
      congestionIntensity: 0,
    };
  }

  let isDropped = false;
  let extraLatency = 0;
  let congestionIntensity = 0;
  let isPoisoned = false;
  let poisonIntensity = 0;

  myFaults.forEach((f) => {
    if (f.kind === 'node-dropout') {
      const mode = f.params.dropoutMode ?? 'hard-disconnect';
      const prob = (f.params.dropoutProbPct ?? 100) / 100;
      if (mode === 'hard-disconnect') {
        isDropped = true;
      } else {
        const pseudo = Math.abs(Math.sin(round * 3.7 + clientIdx * 1.9));
        if (pseudo <= prob) isDropped = true;
      }
    } else if (f.kind === 'bandwidth-congestion') {
      const addMs = f.params.addedLatencyMs ?? 160;
      const lossPct = f.params.packetLossPct ?? 15;
      extraLatency += addMs;
      congestionIntensity = Math.max(congestionIntensity, Math.min(1, addMs / 300 + lossPct / 100));
    } else if (f.kind === 'poisoning-attack') {
      isPoisoned = true;
      const mode = f.params.poisoningMode ?? 'label-flipping';
      if (mode === 'gradient-scaling' || mode === 'sign-flipping') {
        const factor = f.params.scaleFactor ?? 5;
        poisonIntensity = Math.max(
          poisonIntensity,
          Math.min(1, (mode === 'sign-flipping' ? 0.55 : 0.3) + factor * 0.08),
        );
      } else {
        const ratio = (f.params.poisonRatioPct ?? 40) / 100;
        poisonIntensity = Math.max(poisonIntensity, Math.min(1, ratio * 0.95));
      }
    }
  });

  if (isDropped) {
    return {
      patch: {
        status: 'isolated',
        cpuUsage: Math.max(6, Math.round(client.cpuUsage * 0.35)),
        ramUsage: Math.max(20, Math.round(client.ramUsage * 0.5)),
        latencyMs: 999,
      },
      isDropped: true,
      isPoisoned,
      poisonIntensity: 0, // Node rơi mạng không gửi trọng số độc lên server
      congestionIntensity,
    };
  }

  const patch: Partial<EdgeClientNode> = {};
  if (extraLatency > 0) {
    patch.latencyMs = Math.min(950, Math.round(client.latencyMs + extraLatency));
    patch.status = 'warning';
  }
  if (isPoisoned) {
    const lossBoost = Number((0.12 + poisonIntensity * 0.38).toFixed(2));
    const accDrop = Number((2.2 + poisonIntensity * 7.5).toFixed(1));
    patch.loss = Math.min(2.4, Number((client.loss + lossBoost).toFixed(2)));
    patch.accuracy = Math.max(28.0, Number((client.accuracy - accDrop).toFixed(1)));
    patch.status = 'warning';
  }

  return {
    patch,
    isDropped: false,
    isPoisoned,
    poisonIntensity,
    congestionIntensity,
  };
}
