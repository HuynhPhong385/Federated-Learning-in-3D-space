interface HudKpiCardsProps {
  /** Hàm mất mát (Loss) trung bình toàn mạng (VD: 0.245 hoặc null khi chưa nhận dữ liệu) */
  avgLoss: number | null;
  activeNodeCount: number;
  totalNodeCount: number;
  avgAccuracy: number | null;
  /** Chế độ rút gọn khi panel đang thu nhỏ */
  compact?: boolean;
}

export function HudKpiCards({
  avgLoss,
  activeNodeCount,
  totalNodeCount,
  avgAccuracy,
  compact = false,
}: HudKpiCardsProps) {
  return (
    <div className={`sim-hud-kpis ${compact ? 'is-compact' : ''}`}>
      <div
        className="sim-kpi-item"
        title="Hàm mất mát (Loss) trung bình toàn mạng — càng thấp càng tốt"
      >
        <div className="sim-kpi-badge is-pink">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        <div className="sim-kpi-meta">
          <span className="sim-kpi-label">LOSS TB</span>
          <strong className="sim-kpi-value">
            {avgLoss != null ? avgLoss.toFixed(3) : '--'}
          </strong>
        </div>
      </div>

      <div className="sim-kpi-item" title="Số node (thiết bị biên) đang hoạt động / tham gia huấn luyện">
        <div className="sim-kpi-badge is-blue">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="9" y="9" width="6" height="6" />
          </svg>
        </div>
        <div className="sim-kpi-meta">
          <span className="sim-kpi-label">HOẠT ĐỘNG</span>
          <strong className="sim-kpi-value">
            {activeNodeCount}/{totalNodeCount}
          </strong>
        </div>
      </div>

      <div className="sim-kpi-item" title="Độ chính xác trung bình các node hoạt động">
        <div className="sim-kpi-badge is-amber">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="12" cy="12" r="9" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </div>
        <div className="sim-kpi-meta">
          <span className="sim-kpi-label">CHÍNH XÁC</span>
          <strong className="sim-kpi-value">
            {avgAccuracy != null ? `${avgAccuracy.toFixed(1)}%` : '--'}
          </strong>
        </div>
      </div>
    </div>
  );
}