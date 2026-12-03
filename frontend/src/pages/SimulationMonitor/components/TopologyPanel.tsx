import { useState } from 'react';
import type { EdgeClientNode } from '../../../types/simulation.types';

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
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  if (!isOpen) {
    return null;
  }

  const visibleClients = clients.slice(0, 7);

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
        <span>Cấu trúc mạng</span>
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
        <div className="sim-topology-list">
          {visibleClients.map((client) => {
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

                  <span
                    className={`sim-topology-status-dot status-${client.status}`}
                    title={client.status === 'online' ? 'Đang hoạt động' : 'Tải cao / Cảnh báo'}
                  />
                </div>

                {isExpanded && (
                  <div className="sim-topology-details">
                    <span>Vòng: {client.localEpoch}</span>
                    <span>Mất mát: {client.loss.toFixed(2)}</span>
                    <span>Chính xác: {client.accuracy.toFixed(1)}%</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
