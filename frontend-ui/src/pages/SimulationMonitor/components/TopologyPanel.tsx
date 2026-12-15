import { useMemo, useState } from 'react';
import type { ClientHealthStatus, EdgeClientNode } from '../../../types/simulation.types';

interface TopologyPanelProps {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  isOpen: boolean;
}

export function TopologyPanel({
  clients,
  selectedClientId,
  onSelectClient,
  isOpen,
}: TopologyPanelProps) {
  const [isGroupExpanded, setIsGroupExpanded] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({ 'client-1': true });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientHealthStatus>('all');

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const matchesQuery = c.label.toLowerCase().includes(searchQuery.trim().toLowerCase());
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [clients, searchQuery, statusFilter]);

  if (!isOpen) {
    return null;
  }

  const warningCount = clients.filter((c) => c.status === 'warning').length;

  const toggleExpand = (clientId: string) => {
    setExpandedIds((prev) => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  return (
    <aside className="sim-topology-panel" aria-label="Cấu trúc mạng Topology">
      <button
        type="button"
        className="sim-topology-header"
        onClick={() => setIsGroupExpanded((prev) => !prev)}
      >
        <span>Cấu trúc mạng ({clients.length})</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className={`sim-topology-caret ${isGroupExpanded ? 'is-expanded' : ''}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {isGroupExpanded && (
        <>
          {/* Thanh tìm kiếm & lọc trạng thái */}
          <div className="sim-topology-controls">
            <div className="sim-topology-search-wrap">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                type="text"
                className="sim-topology-search"
                placeholder="Tìm node..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="sim-topology-filters">
              <button
                type="button"
                className={`sim-filter-chip ${statusFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Tất cả ({clients.length})
              </button>
              <button
                type="button"
                className={`sim-filter-chip is-warn ${statusFilter === 'warning' ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(statusFilter === 'warning' ? 'all' : 'warning')}
              >
                Cảnh báo ({warningCount})
              </button>
            </div>
          </div>

          {/* Node gốc: Global Aggregator */}
          <div className="sim-topology-root-node">
            <span className="sim-root-badge">HUB</span>
            <div className="sim-root-meta">
              <span className="sim-root-title">Global Server</span>
              <span className="sim-root-sub">FedAvg • Đồng bộ</span>
            </div>
            <span className="sim-topology-status-dot status-online" />
          </div>

          {/* Danh sách Edge Clients */}
          <div className="sim-topology-list">
            {filteredClients.map((client) => {
              const isSelected = selectedClientId === client.id;
              const isExpanded = Boolean(expandedIds[client.id]);

              return (
                <div key={client.id} className="sim-topology-node-group">
                  <div
                    className={`sim-topology-row ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => onSelectClient(client.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectClient(client.id);
                      }
                    }}
                  >
                    <button
                      type="button"
                      className="sim-topology-chevron-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpand(client.id);
                      }}
                      aria-label={`Mở rộng ${client.label}`}
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        className={isExpanded ? 'is-rotated' : ''}
                      >
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                    </button>

                    <span className="sim-topology-label">{client.label}</span>
                    <span className="sim-topology-mini-acc">{client.accuracy.toFixed(1)}%</span>

                    <span
                      className={`sim-topology-status-dot status-${client.status}`}
                      title={
                        client.status === 'isolated'
                          ? 'Đã cô lập khỏi vòng huấn luyện'
                          : client.status === 'warning'
                            ? 'Tải cao / Cảnh báo'
                            : 'Đang hoạt động'
                      }
                    />
                  </div>

                  {isExpanded && (
                    <div className="sim-topology-details">
                      <div className="sim-detail-kv">
                        <span>Epoch cục bộ</span>
                        <strong>#{client.localEpoch}</strong>
                      </div>
                      <div className="sim-detail-kv">
                        <span>Loss / Acc</span>
                        <strong>
                          {client.loss.toFixed(2)} / {client.accuracy.toFixed(1)}%
                        </strong>
                      </div>
                      <div className="sim-detail-kv">
                        <span>Độ trễ</span>
                        <strong>{client.latencyMs} ms</strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}