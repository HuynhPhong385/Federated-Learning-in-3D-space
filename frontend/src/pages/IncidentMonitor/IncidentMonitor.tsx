import { useMemo, useState } from 'react';
import {
  INCIDENT_TYPE_META,
  INCIDENT_TYPE_ORDER,
  SEVERITY_META,
  SEVERITY_ORDER,
  STATUS_META,
  formatRoundClock,
} from '../../data/incidentMockData';
import { isAttackIncident } from '../../hooks/useIncidentFeed';
import type {
  EdgeClientNode,
  IncidentCategory,
  PlaybackStatus,
  SecurityIncident,
} from '../../types/simulation.types';
import './IncidentMonitor.css';

interface IncidentMonitorProps {
  clients: EdgeClientNode[];
  incidents: SecurityIncident[];
  roundCount: number;
  playbackStatus: PlaybackStatus;
  onChangePlayback: (status: PlaybackStatus) => void;
  onIsolateClient: (clientId: string) => void;
  onResolveIncident: (incidentId: string) => void;
  onInspectClient: (clientId: string) => void;
}

type StatusFilter = 'all' | 'active' | 'closed';
type CategoryFilter = 'all' | IncidentCategory;
type ThreatLevel = 'low' | 'medium' | 'high' | 'critical';

const THREAT_LABEL: Record<ThreatLevel, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  critical: 'Nghiêm trọng',
};

const TREND_WINDOW = 12;

function getThreatLevel(score: number): ThreatLevel {
  if (score >= 70) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 20) return 'medium';
  return 'low';
}

/* ==================== Đồng hồ mức độ nguy hiểm (nửa vòng tròn) ==================== */
function ThreatGauge({ score, level }: { score: number; level: ThreatLevel }) {
  const radius = 34;
  const circumference = Math.PI * radius;
  const progress = (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <svg className="inc-gauge" viewBox="0 0 84 48" aria-hidden="true">
      <path
        d="M 8 44 A 34 34 0 0 1 76 44"
        fill="none"
        stroke="#242f45"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M 8 44 A 34 34 0 0 1 76 44"
        fill="none"
        className={`inc-gauge-arc is-${level}`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${progress} ${circumference}`}
      />
    </svg>
  );
}

/* ==================== Biểu đồ diễn biến sự cố theo vòng ==================== */
function IncidentTrendChart({
  incidents,
  roundCount,
}: {
  incidents: SecurityIncident[];
  roundCount: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const start = Math.max(1, roundCount - TREND_WINDOW + 1);
    const rows: { round: number; attack: number; fault: number }[] = [];
    for (let r = start; r <= roundCount; r += 1) {
      rows.push({ round: r, attack: 0, fault: 0 });
    }
    incidents.forEach((inc) => {
      const row = rows.find((b) => b.round === inc.round);
      if (!row) return;
      if (isAttackIncident(inc)) row.attack += 1;
      else row.fault += 1;
    });
    return rows;
  }, [incidents, roundCount]);

  const width = 360;
  const height = 120;
  const maxTotal = Math.max(3, ...buckets.map((b) => b.attack + b.fault));
  const slot = width / TREND_WINDOW;
  const barW = Math.min(18, slot * 0.56);
  const active = hoverIdx !== null ? buckets[hoverIdx] : buckets[buckets.length - 1];

  return (
    <div className="inc-trend">
      <div className="inc-trend-readout">
        <span>
          Vòng <strong>#{active?.round ?? '--'}</strong>
        </span>
        <span className="inc-legend-item">
          <i className="is-attack" /> Tấn công <strong>{active?.attack ?? 0}</strong>
        </span>
        <span className="inc-legend-item">
          <i className="is-fault" /> Lỗi hệ thống <strong>{active?.fault ?? 0}</strong>
        </span>
      </div>

      <svg
        className="inc-trend-svg"
        viewBox={`0 0 ${width} ${height + 16}`}
        onMouseLeave={() => setHoverIdx(null)}
      >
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

        {buckets.map((b, idx) => {
          const cx = slot * idx + slot / 2;
          const faultH = (b.fault / maxTotal) * (height - 6);
          const attackH = (b.attack / maxTotal) * (height - 6);
          const isHover = hoverIdx === idx;
          return (
            <g key={b.round} onMouseEnter={() => setHoverIdx(idx)}>
              <rect x={slot * idx} y={0} width={slot} height={height + 16} fill="transparent" />
              {isHover && (
                <rect
                  x={slot * idx + 2}
                  y={0}
                  width={slot - 4}
                  height={height}
                  rx="4"
                  fill="rgba(148, 163, 184, 0.08)"
                />
              )}
              {faultH > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={height - faultH}
                  width={barW}
                  height={faultH}
                  rx="2"
                  className="inc-bar-fault"
                />
              )}
              {attackH > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={height - faultH - attackH}
                  width={barW}
                  height={attackH}
                  rx="2"
                  className="inc-bar-attack"
                />
              )}
              <text x={cx} y={height + 12} textAnchor="middle" className="inc-trend-axis">
                {b.round}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ==================== TRANG CHÍNH ==================== */
export function IncidentMonitor({
  clients,
  incidents,
  roundCount,
  playbackStatus,
  onChangePlayback,
  onIsolateClient,
  onResolveIncident,
  onInspectClient,
}: IncidentMonitorProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  /* ---------- Tính KPI ---------- */
  const stats = useMemo(() => {
    const active = incidents.filter((i) => i.status === 'active');
    const closed = incidents.filter((i) => i.status !== 'active');
    const attackedNodes = new Set(active.filter(isAttackIncident).map((i) => i.clientId));
    const faultyNodes = new Set(active.filter((i) => !isAttackIncident(i)).map((i) => i.clientId));
    const recentCount = incidents.filter((i) => i.round > roundCount - 5).length;
    const threatScore = Math.min(
      100,
      active.reduce((sum, i) => sum + SEVERITY_META[i.severity].weight, 0),
    );
    const handleDurations = closed
      .filter((i) => i.closedRound !== undefined)
      .map((i) => Math.max(0, (i.closedRound ?? i.round) - i.round));
    const mttr =
      handleDurations.length > 0
        ? handleDurations.reduce((a, b) => a + b, 0) / handleDurations.length
        : 0;

    const bySeverity = SEVERITY_ORDER.map((sev) => ({
      severity: sev,
      count: active.filter((i) => i.severity === sev).length,
    }));
    const byType = INCIDENT_TYPE_ORDER.map((type) => ({
      type,
      total: incidents.filter((i) => i.type === type).length,
      active: active.filter((i) => i.type === type).length,
    }));

    return {
      active,
      closed,
      attackedNodes,
      faultyNodes,
      recentCount,
      threatScore,
      mttr,
      bySeverity,
      byType,
      criticalCount: active.filter((i) => i.severity === 'critical').length,
    };
  }, [incidents, roundCount]);

  const isolatedCount = clients.filter((c) => c.status === 'isolated').length;
  const threatLevel = getThreatLevel(stats.threatScore);
  const handledRate = incidents.length > 0 ? (stats.closed.length / incidents.length) * 100 : 100;
  const maxTypeTotal = Math.max(1, ...stats.byType.map((t) => t.total));

  /* ---------- Lọc + sắp xếp nhật ký ---------- */
  const visibleIncidents = useMemo(() => {
    const severityRank = (i: SecurityIncident) => SEVERITY_ORDER.indexOf(i.severity);
    return incidents
      .filter((i) => {
        if (statusFilter === 'active' && i.status !== 'active') return false;
        if (statusFilter === 'closed' && i.status === 'active') return false;
        if (categoryFilter !== 'all' && INCIDENT_TYPE_META[i.type].category !== categoryFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aActive = a.status === 'active' ? 0 : 1;
        const bActive = b.status === 'active' ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        if (a.round !== b.round) return b.round - a.round;
        return severityRank(a) - severityRank(b);
      });
  }, [incidents, statusFilter, categoryFilter]);

  const isPlaying = playbackStatus === 'playing';

  return (
    <div className="inc-page">
      {/* ===== Tiêu đề trang ===== */}
      <div className="inc-page-header">
        <div className="inc-title-block">
          <h1 className="inc-page-title">Giám sát sự cố &amp; tấn công</h1>
          <p className="inc-page-sub">
            Theo dõi lỗi hạ tầng và các hành vi tấn công (poisoning, rơi mạng, nghẽn băng thông)
            trên {clients.length} thiết bị biên
          </p>
        </div>

        <div className="inc-header-actions">
          <span className={`inc-threat-pill is-${threatLevel}`}>
            <span className="inc-threat-dot" />
            Mức đe dọa: {THREAT_LABEL[threatLevel]}
          </span>

          <div className="inc-sim-pill">
            <span className={`sim-status-pulse ${isPlaying ? 'is-running' : ''}`} />
            <span>{isPlaying ? 'Đang mô phỏng' : 'Tạm dừng'}</span>
            <span className="inc-sim-round">Vòng #{roundCount}</span>
            <button
              type="button"
              className={`inc-sim-toggle ${isPlaying ? 'is-active' : ''}`}
              onClick={() => onChangePlayback(isPlaying ? 'paused' : 'playing')}
              title={isPlaying ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng'}
              aria-label={isPlaying ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng'}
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
          </div>
        </div>
      </div>

      {/* ===== Khối KPI tổng quan ===== */}
      <section className="inc-kpi-grid" aria-label="Chỉ số sự cố tổng quan">
        <div className="inc-kpi-card is-rose">
          <div className="inc-kpi-top">
            <span className="inc-kpi-label">SỰ CỐ ĐANG MỞ</span>
            <span className="inc-kpi-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
                <path d="M12 9v4" />
                <circle cx="12" cy="17" r="0.6" fill="currentColor" />
              </svg>
            </span>
          </div>
          <strong className="inc-kpi-value">{stats.active.length}</strong>
          <span className="inc-kpi-sub">
            <em className={stats.criticalCount > 0 ? 'is-bad' : 'is-good'}>
              {stats.criticalCount} nghiêm trọng
            </em>
            · {stats.recentCount} mới trong 5 vòng
          </span>
        </div>

        <div className="inc-kpi-card is-violet">
          <div className="inc-kpi-top">
            <span className="inc-kpi-label">NODE BỊ TẤN CÔNG</span>
            <span className="inc-kpi-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="4.5" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </span>
          </div>
          <strong className="inc-kpi-value">
            {stats.attackedNodes.size}
            <small>/{clients.length}</small>
          </strong>
          <span className="inc-kpi-sub">{stats.faultyNodes.size} node gặp lỗi hệ thống</span>
        </div>

        <div className="inc-kpi-card is-slate">
          <div className="inc-kpi-top">
            <span className="inc-kpi-label">NODE ĐÃ CÔ LẬP</span>
            <span className="inc-kpi-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 018 0v4" />
              </svg>
            </span>
          </div>
          <strong className="inc-kpi-value">
            {isolatedCount}
            <small>/{clients.length}</small>
          </strong>
          <span className="inc-kpi-sub">Không tham gia tổng hợp FedAvg</span>
        </div>

        <div className={`inc-kpi-card inc-kpi-threat is-${threatLevel}`}>
          <div className="inc-kpi-top">
            <span className="inc-kpi-label">MỨC ĐỘ NGUY HIỂM</span>
          </div>
          <div className="inc-threat-body">
            <ThreatGauge score={stats.threatScore} level={threatLevel} />
            <div className="inc-threat-meta">
              <strong className="inc-kpi-value">
                {stats.threatScore}
                <small>/100</small>
              </strong>
              <span className={`inc-threat-label is-${threatLevel}`}>{THREAT_LABEL[threatLevel]}</span>
            </div>
          </div>
        </div>

        <div className="inc-kpi-card is-teal">
          <div className="inc-kpi-top">
            <span className="inc-kpi-label">ĐÃ XỬ LÝ</span>
            <span className="inc-kpi-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6l8-4z" />
                <path d="M8.5 12l2.5 2.5 4.5-4.5" />
              </svg>
            </span>
          </div>
          <strong className="inc-kpi-value">{handledRate.toFixed(0)}%</strong>
          <span className="inc-kpi-sub">
            {stats.closed.length}/{incidents.length} sự cố · TB {stats.mttr.toFixed(1)} vòng
          </span>
        </div>
      </section>

      {/* ===== Phân bố + Diễn biến ===== */}
      <section className="inc-analytics-grid">
        <div className="inc-card">
          <div className="inc-card-head">
            <h3 className="inc-card-title">Phân bố sự cố đang mở</h3>
            <span className="sim-round-pill">{stats.active.length} sự cố</span>
          </div>

          <div className="inc-severity-bar" role="img" aria-label="Phân bố theo mức độ">
            {stats.active.length === 0 ? (
              <span className="inc-severity-empty" />
            ) : (
              stats.bySeverity
                .filter((s) => s.count > 0)
                .map((s) => (
                  <span
                    key={s.severity}
                    className={`inc-severity-seg is-${s.severity}`}
                    style={{ flexGrow: s.count }}
                    title={`${SEVERITY_META[s.severity].label}: ${s.count}`}
                  />
                ))
            )}
          </div>

          <div className="inc-severity-legend">
            {stats.bySeverity.map((s) => (
              <div key={s.severity} className="inc-severity-legend-item">
                <i className={`is-${s.severity}`} />
                <span>{SEVERITY_META[s.severity].label}</span>
                <strong>{s.count}</strong>
              </div>
            ))}
          </div>

          <div className="inc-type-list">
            {stats.byType.map((t) => {
              const meta = INCIDENT_TYPE_META[t.type];
              return (
                <div key={t.type} className="inc-type-row">
                  <div className="inc-type-name">
                    <span className={`inc-cat-dot is-${meta.category}`} />
                    {meta.label}
                  </div>
                  <div className="inc-type-track">
                    <div
                      className={`inc-type-fill is-${meta.category}`}
                      style={{ width: `${(t.total / maxTypeTotal) * 100}%` }}
                    />
                  </div>
                  <span className="inc-type-count">
                    {t.active > 0 && <em>{t.active} mở</em>}
                    {t.total}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="inc-card">
          <div className="inc-card-head">
            <h3 className="inc-card-title">Diễn biến theo vòng huấn luyện</h3>
            <span className="inc-card-hint">{TREND_WINDOW} vòng gần nhất</span>
          </div>
          <IncidentTrendChart incidents={incidents} roundCount={roundCount} />
        </div>
      </section>

      {/* ===== Nhật ký sự cố ===== */}
      <section className="inc-card inc-log-card">
        <div className="inc-card-head">
          <h3 className="inc-card-title">Nhật ký sự cố</h3>
          <div className="inc-filters">
            <div className="inc-segment">
              {(
                [
                  ['all', 'Tất cả'],
                  ['active', 'Đang mở'],
                  ['closed', 'Đã xử lý'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`inc-segment-btn ${statusFilter === value ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="inc-segment">
              {(
                [
                  ['all', 'Mọi loại'],
                  ['attack', 'Tấn công'],
                  ['fault', 'Lỗi hệ thống'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`inc-segment-btn ${categoryFilter === value ? 'is-active' : ''}`}
                  onClick={() => setCategoryFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="inc-table-wrap">
          <table className="inc-table">
            <thead>
              <tr>
                <th>Mức độ</th>
                <th>Sự cố</th>
                <th>Node</th>
                <th>Phát hiện</th>
                <th>Mô tả</th>
                <th>Trạng thái</th>
                <th className="is-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleIncidents.length === 0 && (
                <tr>
                  <td colSpan={7} className="inc-table-empty">
                    Không có sự cố nào khớp bộ lọc. Hệ thống đang an toàn.
                  </td>
                </tr>
              )}

              {visibleIncidents.map((inc) => {
                const meta = INCIDENT_TYPE_META[inc.type];
                const client = clientById.get(inc.clientId);
                const isActive = inc.status === 'active';
                const isIsolated = client?.status === 'isolated';

                return (
                  <tr key={inc.id} className={isActive ? 'is-open' : 'is-closed'}>
                    <td>
                      <span className={`inc-sev-badge is-${inc.severity}`}>
                        {SEVERITY_META[inc.severity].label}
                      </span>
                    </td>
                    <td>
                      <div className="inc-type-cell">
                        <strong>{meta.label}</strong>
                        <span className={`inc-cat-tag is-${meta.category}`}>
                          {meta.category === 'attack' ? 'Tấn công' : 'Lỗi'} · {meta.shortLabel}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="inc-node-cell">
                        <span
                          className={`sim-topology-status-dot status-${client?.status ?? 'isolated'}`}
                        />
                        {inc.clientLabel}
                      </span>
                    </td>
                    <td className="inc-time-cell">
                      <strong>Vòng #{inc.round}</strong>
                      <span>{formatRoundClock(inc.round)}</span>
                    </td>
                    <td className="inc-desc-cell">{inc.description}</td>
                    <td>
                      <span className={`inc-status-badge is-${inc.status}`}>
                        {STATUS_META[inc.status].label}
                        {!isActive && inc.closedRound !== undefined && (
                          <small> · #{inc.closedRound}</small>
                        )}
                      </span>
                    </td>
                    <td className="is-right">
                      <div className="inc-row-actions">
                        <button
                          type="button"
                          className="inc-icon-btn"
                          title="Xem node trên không gian 3D"
                          aria-label="Xem node trên không gian 3D"
                          disabled={!client}
                          onClick={() => onInspectClient(inc.clientId)}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z" />
                            <path d="M12 22V12" />
                            <path d="M20 7l-8 5-8-5" />
                          </svg>
                        </button>
                        {isActive && (
                          <>
                            <button
                              type="button"
                              className="inc-action-btn is-danger"
                              disabled={!client || isIsolated}
                              onClick={() => onIsolateClient(inc.clientId)}
                            >
                              Cô lập
                            </button>
                            <button
                              type="button"
                              className="inc-action-btn is-ok"
                              onClick={() => onResolveIncident(inc.id)}
                            >
                              Đã xử lý
                            </button>
                          </>
                        )}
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
  );
}
