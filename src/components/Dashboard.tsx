import React, { useState } from 'react';
import { ExternalLink, Play, Square, Globe, Terminal, Activity, Trash2, Folder, Code, ShieldCheck, RefreshCw, Download, Upload } from 'lucide-react';

import type { Site } from '../App';
import { motion, AnimatePresence } from 'framer-motion';
import { DatabaseTab } from './DatabaseTab';


interface DashboardProps {
  site: Site | null;
  onToggleStatus: () => void;
  onDelete: () => void;
  onOpenFolder: () => void;
  onOpenShell: () => void;
  onOpenVSCode: () => void;
  onUpdateSite: (updates: Partial<Site>) => void;
  isToggling: boolean;
  isPushing: boolean;
  setIsPushing: (val: boolean) => void;
  isPulling: boolean;
  setIsPulling: (val: boolean) => void;
  isPro: boolean;
  onLicenseClick: () => void;
}

type Tab = 'Overview' | 'Database' | 'Tools' | 'Hosting';

export const Dashboard: React.FC<DashboardProps> = ({ 
  site, onToggleStatus, onDelete, onOpenFolder, onOpenShell, onOpenVSCode, onUpdateSite, isToggling,
  isPushing, setIsPushing, isPulling, setIsPulling, isPro, onLicenseClick
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [isTogglingAutoLogin, setIsTogglingAutoLogin] = useState(false);
  const [isTogglingXdebug, setIsTogglingXdebug] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  const handleToggleAutoLogin = async () => {
    if (!site || isTogglingAutoLogin) return;
    const newState = !site.autoLogin;
    setIsTogglingAutoLogin(true);
    try {
      await (window as any).ipcRenderer.setupAutoLogin(site.id, newState);
      onUpdateSite({ autoLogin: newState });
    } catch (err) {
      console.error('Failed to setup auto login:', err);
    } finally {
      setIsTogglingAutoLogin(false);
    }
  };

  const handleToggleXdebug = async () => {
    if (!site || isTogglingXdebug) return;
    const newState = !site.xdebug;
    setIsTogglingXdebug(true);
    try {
      const result = await (window as any).ipcRenderer.setupXdebug(site.id, newState);
      if (result.success) {
        onUpdateSite({ xdebug: newState });
        alert('Xdebug settings updated. Please restart the site to apply changes.');
      } else {
        alert('Failed to setup Xdebug: ' + result.error);
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setIsTogglingXdebug(false);
    }
  };

  if (!site) return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
      Select a site to get started
    </div>
  );

  return (
    <motion.div 
      key={site.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '40px' }}>
        <div>
          <h2 style={{ fontSize: '32px', fontWeight: 700, margin: 0 }}>{site.name}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '14px', marginTop: '8px' }}>
            <Globe size={14} />
            <a 
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                (window as any).ipcRenderer.openExternal(`http://localhost:${site.port}`);
              }}
              style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 500 }}
            >
              localhost:{site.port}
            </a>
            <ExternalLink size={12} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '16px' }}>
            <button onClick={onOpenFolder} className="btn-icon-text"><Folder size={16} /> Site folder</button>
            <div style={{ height: '12px', width: '1px', background: 'rgba(255,255,255,0.1)' }} />
            <button onClick={onOpenShell} className="btn-icon-text"><Terminal size={16} /> Site shell</button>
            <div style={{ height: '12px', width: '1px', background: 'rgba(255,255,255,0.1)' }} />
            <button onClick={onOpenVSCode} className="btn-icon-text"><Code size={16} /> VS Code</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button 
            onClick={() => {
              const baseUrl = `http://localhost:${site.port}/wp-admin`;
              const loginUrl = site.autoLogin 
                ? `${baseUrl}?wpconnex_login=true&wpconnex_user=${site.autoLoginUser || 'admin'}`
                : baseUrl;
              (window as any).ipcRenderer.openExternal(loginUrl);
            }}
            className="btn-outline-wp"
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: '1', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
              <span>WP</span>
              <span>Admin</span>
            </div>
          </button>
          
          <button 
            onClick={onToggleStatus}
            disabled={isToggling}
            style={{ 
              display: 'flex', alignItems: 'center', gap: '8px', padding: '0 20px', 
              borderRadius: '10px', background: site.status === 'running' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
              color: site.status === 'running' ? '#f87171' : '#34d399', fontWeight: 600, border: `1px solid ${site.status === 'running' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'}`,
              transition: 'all 0.2s ease',
              opacity: isToggling ? 0.6 : 1,
              cursor: isToggling ? 'not-allowed' : 'pointer',
              height: '46px',
              fontSize: '13px'
            }}
          >
            {isToggling ? (
              <Activity className="animate-pulse" size={16} />
            ) : (
              site.status === 'running' ? <Square size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />
            )}
            {isToggling ? 'Wait...' : (site.status === 'running' ? 'Stop Site' : 'Start Site')}
          </button>

          <button onClick={onDelete} className="btn-danger-square"><Trash2 size={18} /></button>
        </div>
      </header>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: '30px', borderBottom: '1px solid var(--border-color)', marginBottom: '30px' }}>
        {(['Overview', 'Database', 'Tools', 'Hosting'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '12px 4px',
              background: 'none', border: 'none',
              borderBottom: activeTab === tab ? '3px solid #10b981' : '3px solid transparent',
              color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-secondary)',
              fontSize: '16px', fontWeight: activeTab === tab ? 600 : 500,
              cursor: 'pointer', transition: 'all 0.2s ease', marginBottom: '-2px'
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, x: 5 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -5 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'Overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}>
              <div className="overview-row">
                <span className="row-label">Site domain</span>
                <span className="row-value">{site.name.toLowerCase().replace(/\s+/g, '-')}.local</span>
              </div>
              <div className="overview-row accent">
                <span className="row-label">SSL</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#10b981' }}>
                  <ShieldCheck size={16} />
                  <span>Trusted</span>
                </div>
              </div>
              {/* <div className="overview-row">
                <span className="row-label">Web server</span>
                <span className="row-value">nginx</span>
              </div> */}
              <div className="overview-row accent">
                <span className="row-label">PHP version</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <select 
                    value={site.phpVersion || '8.2'} 
                    onChange={(e) => onUpdateSite({ phpVersion: e.target.value })}
                    className="select-minimal"
                  >
                    {site.phpVersion && !['7.4', '8.0', '8.1', '8.2', '8.3','8.4'].includes(site.phpVersion) && (
                      <option value={site.phpVersion}>{site.phpVersion}</option>
                    )}
                    <option value="7.4">7.4</option>
                    <option value="8.0">8.0</option>
                    <option value="8.1">8.1</option>
                    <option value="8.2">8.2</option>
                    <option value="8.3">8.3</option>
                    <option value="8.4">8.4</option>
                  </select>
                  {site.status === 'running' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span 
                        onClick={async () => {
                          const r = await (window as any).ipcRenderer.invoke('get-php-version', site.id);
                          if (r.success) onUpdateSite({ phpVersion: r.version });
                        }}
                        style={{ color: '#10b981', fontWeight: 600, fontSize: '12px', cursor: 'pointer', background: 'rgba(16, 185, 129, 0.1)', padding: '2px 8px', borderRadius: '4px' }}
                      >
                        Fetch actual
                      </span>
                      <span style={{ color: '#10b981', fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>Update</span>
                      <ExternalLink size={16} style={{ color: '#10b981', cursor: 'pointer' }} />
                    </div>
                  )}
                </div>
              </div>
              <div className="overview-row">
                <span className="row-label">One-click admin</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div 
                    onClick={handleToggleAutoLogin}
                    className={`toggle-switch ${site.autoLogin ? 'on' : ''}`}
                  >
                    <div className="toggle-handle" />
                  </div>
                  <span className="row-value">{site.autoLoginUser || 'admin'}</span>
                </div>
              </div>
              <div className="overview-row accent">
                <span className="row-label">WordPress version</span>
                <span className="row-value">{site.wpVersion || '6.5.2'}</span>
              </div>
               <div className="overview-row">
                <span className="row-label">Xdebug</span>
                <div 
                  onClick={handleToggleXdebug}
                  className={`toggle-switch ${site.xdebug ? 'on' : ''}`}
                >
                  <div className="toggle-handle" />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Database' && <DatabaseTab site={site} />}

          {activeTab === 'Tools' && (
            <div className="card" style={{ textAlign: 'center', padding: '60px' }}>
              <Activity size={48} style={{ color: '#fbbf24', marginBottom: '16px', opacity: 0.5 }} />
              <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>Site Tools</h3>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto' }}>
                Coming soon: Mailhog, Image optimization, and database cleanup.
              </p>
            </div>
          )}

          {activeTab === 'Hosting' && (
            <div className="card" style={{ padding: '32px' }}>
              {!isPro ? (
                <div style={{ 
                  textAlign: 'center', padding: '60px 20px', 
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' 
                }}>
                  <div style={{ 
                    width: '80px', height: '80px', borderRadius: '24px', 
                    background: 'rgba(16, 185, 129, 0.1)', color: '#10b981',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginBottom: '8px'
                  }}>
                    <ShieldCheck size={48} />
                  </div>
                  <h2 style={{ fontSize: '28px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                    Wpconnex <span className="gradient-text">PRO</span>
                  </h2>
                  <p style={{ color: '#94a3b8', lineHeight: 1.6, maxWidth: '400px' }}>
                    Fitur sinkronisasi Hosting (Push & Pull) eksklusif untuk pengguna PRO. 
                    Hubungkan situs lokal kamu langsung ke server produksi dalam sekali klik.
                  </p>
                  <button
                    onClick={onLicenseClick}
                    style={{
                      background: '#10b981', color: 'white', border: 'none',
                      padding: '14px 32px', borderRadius: '12px', fontWeight: 700,
                      cursor: 'pointer', fontSize: '16px', marginTop: '12px',
                      boxShadow: '0 10px 15px -3px rgba(16, 185, 129, 0.3)'
                    }}
                  >
                    Aktifkan Versi PRO Sekarang
                  </button>
                  <p style={{ fontSize: '12px', color: '#475569' }}>Akses kontrol penuh ke server hosting kamu.</p>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
                    <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '12px' }}>
                      <Globe size={32} style={{ color: '#10b981' }} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '20px', margin: 0 }}>Remote Hosting Connection</h3>
                      <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0 0', fontSize: '14px' }}>
                        Connect and deploy your site to any SFTP provider.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <h4 className="section-title">Server Details (SFTP/SSH)</h4>
                      <div className="input-group">
                        <label className="input-label highlight">Production URL (Live Domain)</label>
                        <input 
                          type="text" placeholder="https://domain.com"
                          value={site.liveUrl || ''}
                          onChange={(e) => onUpdateSite({ liveUrl: e.target.value })}
                          className="input-field accent"
                        />
                      </div>
                      <div className="input-group">
                        <label className="input-label">Hostname</label>
                        <input 
                          type="text" placeholder="sftp.provider.com"
                          value={site.hosting?.host || ''}
                          onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, host: e.target.value, type: 'SFTP' } as any })}
                          className="input-field"
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: '12px' }}>
                        <div className="input-group">
                          <label className="input-label">Username</label>
                          <input 
                            type="text" value={site.hosting?.user || ''}
                            onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, user: e.target.value } as any })}
                            className="input-field"
                          />
                        </div>
                        <div className="input-group">
                          <label className="input-label">Port</label>
                          <input 
                            type="number" value={site.hosting?.port || 22}
                            onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, port: parseInt(e.target.value) } as any })}
                            className="input-field"
                          />
                        </div>
                      </div>
                      <div className="input-group">
                        <label className="input-label">Remote Path</label>
                        <input 
                          type="text" placeholder="/public_html"
                          value={site.hosting?.path || ''}
                          onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, path: e.target.value } as any })}
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <h4 className="section-title">Remote Database</h4>
                      <div className="input-group">
                        <label className="input-label">DB Host</label>
                        <input 
                          type="text" placeholder="localhost"
                          value={site.hosting?.dbHost || ''}
                          onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, dbHost: e.target.value } as any })}
                          className="input-field"
                        />
                      </div>
                      <div className="input-group">
                        <label className="input-label">DB Name</label>
                        <input 
                          type="text" value={site.hosting?.dbName || ''}
                          onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, dbName: e.target.value } as any })}
                          className="input-field"
                        />
                      </div>
                      <div className="input-group">
                        <label className="input-label">DB User</label>
                        <input 
                          type="text" value={site.hosting?.dbUser || ''}
                          onChange={(e) => onUpdateSite({ hosting: { ...site.hosting!, dbUser: e.target.value } as any })}
                          className="input-field"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="hosting-actions">
                    <div className="action-pill">
                      <button 
                        disabled={isPulling || isPushing || !site.hosting?.host}
                        onClick={async () => {
                          if (!confirm('PULL FROM REMOTE: OVERWRITE local site?')) return;
                          setIsPulling(true);
                          try {
                            const r = await (window as any).ipcRenderer.invoke('clone-site', site.hosting, site.id, 'localhost', site.port);
                            setIsPulling(false);
                            setTimeout(() => alert(r.success ? r.message : 'Pull failed: ' + r.error), 100);
                          } catch (e: any) {
                            setIsPulling(false);
                            setTimeout(() => alert('Pull error: ' + e.message), 100);
                          }
                        }}
                        className="pill-btn"
                      >
                        <Download size={20} />
                        {isPulling ? 'Pulling...' : 'Pull from Remote'}
                      </button>
                      <div className="pill-divider" />
                      <button 
                        disabled={isPulling || isPushing || !site.hosting?.host || !site.liveUrl}
                        onClick={async () => {
                          if (!confirm(`PUSH TO REMOTE: OVERWRITE ${site.liveUrl}?`)) return;
                          setIsPushing(true);
                          try {
                            const r = await (window as any).ipcRenderer.invoke('push-site', site.hosting, site.id, site.port, site.liveUrl);
                            setIsPushing(false);
                            setTimeout(() => alert(r.success ? r.message : 'Push failed: ' + r.error), 100);
                          } catch (e: any) {
                            setIsPushing(false);
                            setTimeout(() => alert('Push error: ' + e.message), 100);
                          }
                        }}
                        className="pill-btn primary"
                      >
                        <Upload size={20} />
                        {isPushing ? 'Pushing...' : 'Push to Remote'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '16px', width: '100%' }}>
                      <button className="btn-utility"><Folder size={18} /> Manual Export</button>
                      <button 
                        disabled={isTestingConnection || !site.hosting?.host}
                        onClick={async () => {
                          setIsTestingConnection(true);
                          const result = await (window as any).ipcRenderer.testConnection(site.hosting || {});
                          alert(result.success ? `Connection successful with ${site.hosting?.host}` : `Connection failed: ${result.error}`);
                          setIsTestingConnection(false);
                        }}
                        className="btn-utility"
                      >
                        <RefreshCw size={18} className={isTestingConnection ? 'animate-spin' : ''} />
                        {isTestingConnection ? 'Testing...' : 'Test Connection'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <style>{`
        .btn-icon-text { background: none; border: none; color: #10b981; display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 13px; font-weight: 500; padding: 4px 8px; border-radius: 4px; transition: all 0.2s; }
        .btn-icon-text:hover { background: rgba(16, 185, 129, 0.05); }
        .btn-outline-wp { display: flex; align-items: center; gap: 10px; padding: 6px 16px; border-radius: 25px; background: rgba(16, 185, 129, 0.05); color: #10b981; border: 2px solid #10b981; cursor: pointer; height: 46px; }
        .btn-danger-square { height: 46px; width: 46px; border-radius: 10px; border: 1px solid rgba(239, 68, 68, 0.15); color: #f87171; display: flex; align-items: center; justify-content: center; background: rgba(239, 68, 68, 0.05); cursor: pointer; }
        .overview-row { display: flex; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid var(--border-color); }
        .overview-row.accent { background: rgba(255,255,255,0.02); }
        .row-label { color: var(--text-secondary); font-size: 15px; }
        .row-value { color: var(--text-primary); font-size: 14px; font-weight: 500; }
        .toggle-switch { width: 40px; height: 22px; border-radius: 20px; position: relative; cursor: pointer; transition: background 0.3s; display: flex; align-items: center; padding: 4px; background: rgba(255,255,255,0.1); }
        .toggle-switch.on { background: #109670; }
        .toggle-handle { width: 14px; height: 14px; background: white; border-radius: 50%; transition: transform 0.3s; }
        .toggle-switch.on .toggle-handle { transform: translateX(18px); }
        .select-minimal { background: rgba(255,255,255,0.05); color: var(--text-primary); border: 1px solid var(--border-color); padding: 6px 12px; border-radius: 6px; font-size: 14px; outline: none; cursor: pointer; }
        .section-title { font-size: 14px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; margin: 0; }
        .input-group { display: flex; flex-direction: column; gap: 8px; }
        .input-label { font-size: 13px; color: var(--text-secondary); }
        .input-label.highlight { color: #10b981; font-weight: 600; }
        .input-field { background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; color: white; outline: none; width: 100%; transition: border 0.2s; }
        .input-field.accent { background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16,185,129,0.3); }
        .input-field:focus { border-color: #10b981; }
        .hosting-actions { margin-top: 40px; background: rgba(255,255,255,0.03); border-radius: 16px; padding: 24px; border: 1px solid var(--border-color); display: flex; flex-direction: column; align-items: center; gap: 24px; }
        .action-pill { display: flex; align-items: center; background: var(--bg-card); border-radius: 12px; border: 1px solid var(--border-color); overflow: hidden; }
        .pill-btn { padding: 16px 32px; background: none; border: none; color: #10b981; display: flex; align-items: center; gap: 12px; cursor: pointer; font-weight: 600; font-size: 18px; transition: all 0.2s; }
        .pill-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .pill-btn.primary { background: rgba(16, 185, 129, 0.1); }
        .pill-divider { width: 1px; height: 40px; background: var(--border-color); }
        .btn-utility { flex: 1; padding: 12px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); border-radius: 8px; color: white; font-weight: 500; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; }
        .btn-utility:disabled { opacity: 0.5; cursor: not-allowed; }
      `}</style>
    </motion.div>
  );
};
