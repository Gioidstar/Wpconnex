import React from 'react';
import { Plus, Settings } from 'lucide-react';
import type { Site } from '../App';

interface SidebarProps {
  sites: Site[];
  activeSiteId: string | null;
  onSelectSide: (id: string) => void;
  onAddClick: () => void;
  onLicenseClick: () => void;
  isPro: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ sites, activeSiteId, onSelectSide, onAddClick, onLicenseClick, isPro }) => {
  return (
    <aside className="sidebar">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', padding: '0 8px' }}>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>
            Wp<span className="gradient-text">connex</span>
          </h1>
          <p style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            by anakinfrmatika.com
          </p>
        </div>
        <button 
          onClick={onAddClick}
          style={{ background: 'rgba(14, 165, 233, 0.1)', color: 'var(--accent-primary)', padding: '6px', borderRadius: '6px', display: 'flex' }}
        >
          <Plus size={18} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px', paddingLeft: '8px' }}>
          Your Sites
        </p>
        {sites.map((site) => (
          <button
            key={site.id}
            className={`site-item ${activeSiteId === site.id ? 'active' : ''}`}
            onClick={() => onSelectSide(site.id)}
            style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center' }}
          >
            <div className={`status-dot ${site.status === 'running' ? 'status-running' : 'status-stopped'}`} />
            <span style={{ fontSize: '13px', fontWeight: 500, color: activeSiteId === site.id ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
              {site.name}
            </span>
          </button>
        ))}
      </div>

      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }}>
        <button 
          onClick={onLicenseClick}
          className="site-item" 
          style={{ width: '100%', display: 'flex', alignItems: 'center', background: isPro ? 'rgba(16, 185, 129, 0.05)' : 'none' }}
        >
          <Settings size={16} color={isPro ? '#10b981' : "var(--text-secondary)"} />
          <span style={{ fontSize: '13px', color: isPro ? '#10b981' : 'var(--text-secondary)', marginLeft: '12px', fontWeight: isPro ? 600 : 400 }}>
            {isPro ? 'License Active' : 'Activate Pro'}
          </span>
        </button>
      </div>
    </aside>
  );
};
