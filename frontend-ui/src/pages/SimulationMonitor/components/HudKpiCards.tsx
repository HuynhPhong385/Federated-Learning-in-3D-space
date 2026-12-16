interface HudKpiCardsProps {
  /** Tổng số tham số mô hình toàn cục (VD: "1.2M" hoặc số lượng thực tế) */
  modelParamsLabel?: string;
  activeNodeCount: number;
  totalNodeCount: number;
  avgAccuracy: number;
  /** Chế độ rút gọn khi panel đang thu nhỏ */
  compact?: boolean;
}

export function HudKpiCards({
  modelParamsLabel = '1.2M',
  activeNodeCount,
  totalNodeCount,
  avgAccuracy,
  compact = false,
}: HudKpiCardsProps) {
  return (
    <div className={`sim-hud-kpis ${compact ? 'is-compact' : ''}`}>
      <div className="sim-kpi-item" title="Tổng tham số mô hình toàn cục">
        <div className="sim-kpi-badge is-pink">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        <div className="sim-kpi-meta">
          <span className="sim-kpi-label">THAM SỐ</span>
          <strong className="sim-kpi-value">{modelParamsLabel}</strong>
        </div>
      </div>

      <div className="sim-kpi-item" title="Số thiết bị biên đang tham gia huấn luyện">
        <div className="sim-kpi-badge is-blue">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="9" y="9" width="6" height="6" />
          </svg>
        </div>
        <div className="sim-kpi-meta">
          <span className="sim-kpi-label">NODE HOẠT ĐỘNG</span>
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
          <strong className="sim-kpi-value">{avgAccuracy.toFixed(1)}%</strong>
        </div>
      </div>
    </div>
  );
}