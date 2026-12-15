import { useCallback, useState } from 'react';
import { INCIDENT_TYPE_META, INITIAL_INCIDENTS } from '../data/incidentMockData';
import type {
  EdgeClientNode,
  IncidentSeverity,
  IncidentType,
  SecurityIncident,
} from '../types/simulation.types';

/** Giới hạn số sự cố lưu trong bộ nhớ để tránh phình state khi chạy lâu */
const MAX_INCIDENTS = 80;

/* Ngưỡng phát hiện / phục hồi (có độ trễ để tránh bật-tắt liên tục) */
const CPU_ALERT = 87;
const RAM_ALERT = 92;
const CPU_RECOVER = 85;
const RAM_RECOVER = 90;
const LATENCY_ALERT = 50;
const LATENCY_RECOVER = 42;
const DROPOUT_DURATION = 3;
/** Xác suất xuất hiện một sự kiện tấn công / rơi mạng ngẫu nhiên mỗi vòng */
const RANDOM_EVENT_CHANCE = 0.32;

/** Hàm giả ngẫu nhiên có seed (thuần, cho kết quả cố định theo vòng) */
function seeded(round: number, salt: number): number {
  const x = Math.sin(round * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function makeIncident(
  client: EdgeClientNode,
  type: IncidentType,
  severity: IncidentSeverity,
  round: number,
  description: string,
): SecurityIncident {
  return {
    id: `inc-r${round}-${client.id}-${type}`,
    clientId: client.id,
    clientLabel: client.label,
    type,
    severity,
    status: 'active',
    round,
    description,
  };
}

/**
 * Tính danh sách sự cố cho vòng mới dựa trên telemetry hiện tại của các node.
 * Đây là bộ giả lập phía frontend; khi có backend (Attack & Fault Simulation Core của Dev 1-2)
 * chỉ cần thay bằng dữ liệu sự cố nhận qua WebSocket.
 */
export function evolveIncidents(
  prev: SecurityIncident[],
  clients: EdgeClientNode[],
  round: number,
): SecurityIncident[] {
  const clientById = new Map(clients.map((c) => [c.id, c]));

  // 1. Cập nhật trạng thái các sự cố đang mở
  const updated = prev.map((inc) => {
    if (inc.status !== 'active') return inc;
    const client = clientById.get(inc.clientId);

    if (!client) {
      return { ...inc, status: 'resolved' as const, closedRound: round };
    }
    const isInjected = inc.id.startsWith('inc-fault-');
    if (client.status === 'isolated') {
      // Nếu là node-dropout đang được inject thì giữ trạng thái active cho tới khi kết thúc kịch bản
      if (isInjected && inc.type === 'node-dropout') return inc;
      return { ...inc, status: 'mitigated' as const, closedRound: round };
    }
    if (isInjected) {
      // Sự cố do inject được đóng theo vòng đời của kịch bản inject hoặc thao tác thủ công
      return inc;
    }

    const recovered =
      (inc.type === 'resource-exhaustion' &&
        client.cpuUsage < CPU_RECOVER &&
        client.ramUsage < RAM_RECOVER) ||
      (inc.type === 'bandwidth-congestion' && client.latencyMs < LATENCY_RECOVER) ||
      (inc.type === 'node-dropout' && round - inc.round >= DROPOUT_DURATION);

    return recovered ? { ...inc, status: 'resolved' as const, closedRound: round } : inc;
  });

  const hasActive = (clientId: string, type: IncidentType) =>
    updated.some((inc) => inc.status === 'active' && inc.clientId === clientId && inc.type === type);

  const fresh: SecurityIncident[] = [];
  const liveClients = clients.filter((c) => c.status !== 'isolated');

  // 2. Phát hiện lỗi dựa trên telemetry (quá tải, nghẽn mạng)
  liveClients.forEach((client) => {
    if (
      (client.cpuUsage >= CPU_ALERT || client.ramUsage >= RAM_ALERT) &&
      !hasActive(client.id, 'resource-exhaustion')
    ) {
      fresh.push(
        makeIncident(
          client,
          'resource-exhaustion',
          client.ramUsage >= 95 || client.cpuUsage >= 93 ? 'high' : 'medium',
          round,
          `CPU ${client.cpuUsage}% • RAM ${client.ramUsage}% vượt ngưỡng an toàn`,
        ),
      );
    }

    if (client.latencyMs >= LATENCY_ALERT && !hasActive(client.id, 'bandwidth-congestion')) {
      fresh.push(
        makeIncident(
          client,
          'bandwidth-congestion',
          client.latencyMs >= 70 ? 'high' : 'medium',
          round,
          `Độ trễ uplink ${client.latencyMs} ms, truyền trọng số bị chậm`,
        ),
      );
    }
  });

  // 3. Sự kiện tấn công / rơi mạng ngẫu nhiên (mô phỏng inject lỗi)
  if (liveClients.length > 0 && seeded(round, 1) < RANDOM_EVENT_CHANCE) {
    const target = liveClients[Math.floor(seeded(round, 2) * liveClients.length)];
    const roll = seeded(round, 3);
    const type: IncidentType =
      roll < 0.4 ? 'data-poisoning' : roll < 0.7 ? 'model-poisoning' : 'node-dropout';

    if (!hasActive(target.id, type)) {
      const sigma = (2.4 + seeded(round, 4) * 2.6).toFixed(1);
      const normRatio = (3 + seeded(round, 5) * 6).toFixed(1);
      const description =
        type === 'data-poisoning'
          ? `Phát hiện label flipping: gradient lệch ${sigma}σ so với trung vị cụm`
          : type === 'model-poisoning'
            ? `Norm cập nhật trọng số cao gấp ${normRatio}× trung vị cụm`
            : `Mất heartbeat, không nhận được cập nhật vòng #${round}`;
      const severity: IncidentSeverity =
        type === 'model-poisoning' && Number(normRatio) >= 6
          ? 'critical'
          : type === 'data-poisoning' && Number(sigma) >= 4
            ? 'critical'
            : 'high';

      fresh.push(makeIncident(target, type, severity, round, description));
    }
  }

  return [...fresh, ...updated].slice(0, MAX_INCIDENTS);
}

export function isAttackIncident(inc: SecurityIncident): boolean {
  return INCIDENT_TYPE_META[inc.type].category === 'attack';
}

/**
 * Quản lý luồng sự cố & tấn công, đồng bộ theo vòng huấn luyện của trang Giám sát 3D.
 * Dùng mẫu "điều chỉnh state khi props thay đổi" để không cần useEffect.
 */
export function useIncidentFeed(clients: EdgeClientNode[], roundCount: number) {
  const [incidents, setIncidents] = useState<SecurityIncident[]>(INITIAL_INCIDENTS);
  const [lastRound, setLastRound] = useState<number>(roundCount);

  if (roundCount !== lastRound) {
    setLastRound(roundCount);
    if (roundCount < lastRound) {
      // Mô phỏng bị dừng / áp dụng topology mới -> làm sạch lịch sử sự cố
      setIncidents([]);
    } else {
      setIncidents((prev) => evolveIncidents(prev, clients, roundCount));
    }
  }

  /** Đánh dấu đã xử lý thủ công */
  const resolveIncident = useCallback(
    (incidentId: string) => {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === incidentId && inc.status === 'active'
            ? { ...inc, status: 'resolved', closedRound: roundCount }
            : inc,
        ),
      );
    },
    [roundCount],
  );

  /** Khi node bị cô lập: toàn bộ sự cố đang mở của node chuyển sang "đã ngăn chặn" */
  const mitigateClientIncidents = useCallback(
    (clientId: string) => {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.clientId === clientId && inc.status === 'active'
            ? { ...inc, status: 'mitigated', closedRound: roundCount }
            : inc,
        ),
      );
    },
    [roundCount],
  );

  /** Ghi nhận ngay các sự cố phát sinh từ trình Tiêm lỗi & Tấn công */
  const pushIncidents = useCallback((newItems: SecurityIncident[]) => {
    if (newItems.length === 0) return;
    setIncidents((prev) => [...newItems, ...prev].slice(0, MAX_INCIDENTS));
  }, []);

  /** Đóng các sự cố gắn với 1 kịch bản inject (khi dừng hoặc hết vòng hiệu lực) */
  const resolveIncidentsByFaultId = useCallback(
    (faultId: string, closedAtRound?: number) => {
      const prefix = `inc-${faultId}-`;
      const finalRound = closedAtRound ?? roundCount;
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id.startsWith(prefix) && inc.status === 'active'
            ? { ...inc, status: 'resolved', closedRound: finalRound }
            : inc,
        ),
      );
    },
    [roundCount],
  );

  return {
    incidents,
    resolveIncident,
    mitigateClientIncidents,
    pushIncidents,
    resolveIncidentsByFaultId,
  };
}
