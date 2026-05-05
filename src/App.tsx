import { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { AddSiteModal } from './components/AddSiteModal.tsx';
import { LicenseModal } from './components/LicenseModal.tsx';

export interface Site {
  id: string;
  name: string;
  status: 'running' | 'stopped';
  url: string;
  phpVersion: string;
  db: string;
  port: number;
  liveUrl?: string; // Production domain
  autoLogin?: boolean;
  autoLoginUser?: string;
  wpVersion?: string;
  xdebug?: boolean;
  hosting?: {
    type: 'SFTP' | 'FTP';
    host: string;
    port: number;
    user: string;
    pass: string;
    path: string;
    dbHost?: string;
    dbName?: string;
    dbUser?: string;
    dbPass?: string;
  };
}

function App() {
  const [sites, setSites] = useState<Site[]>([]);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [cloningStatus, setCloningStatus] = useState('');
  const [cloneLogs, setCloneLogs] = useState<string[]>([]);
  const [isPro, setIsPro] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState(false);

  // Load sites on mount
  useEffect(() => {
    (window as any).ipcRenderer.getSites().then((loadedSites: Site[]) => {
      setSites(loadedSites);
      if (loadedSites.length > 0) {
        setActiveSiteId(loadedSites[0].id);
      }
    });

    // Load License
    (window as any).ipcRenderer.invoke('get-license').then((res: any) => {
      if (res) {
        setLicenseKey(res.key || '');
        setIsPro(res.isPro || false);
      }
    });

    const cleanup = (window as any).ipcRenderer.on('clone-status', (_event: any, status: string) => {
      setCloningStatus(status);
      setCloneLogs(prev => [...prev.slice(-10), status]);
    });

    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, []);

  const handleActivateLicense = async (key: string) => {
    const res = await (window as any).ipcRenderer.invoke('verify-license', key);
    if (res.success) {
      setIsPro(true);
      setLicenseKey(key);
      alert(`Berhasil! Selamat datang ${res.customer || 'User Pro'}.`);
    } else {
      throw new Error(res.message || 'Lisensi tidak valid');
    }
  };

  const activeSite = sites.find(s => s.id === activeSiteId) || null;

  const handleAddSite = async (name: string, remoteConfig?: any) => {
    const id = Math.random().toString(36).substr(2, 9);
    const port = 8000 + sites.length; // Simple port allocation
    const newSite: Site = {
      id,
      name,
      status: 'stopped',
      url: 'localhost',
      phpVersion: '8.2',
      db: 'MySQL 8.0',
      port: port,
      hosting: remoteConfig ? { ...remoteConfig, type: 'SFTP' } : undefined
    };
    
    try {
      if (remoteConfig) {
        setIsCloning(true);
        setCloneLogs(['Starting cloning process...']);
        setCloningStatus('Preparing remote environment...');
        
        const result = await (window as any).ipcRenderer.cloneSite(remoteConfig, id, newSite.url, port);
        
        if (!result.success) {
          alert(`Clone failed: ${result.error}`);
          setIsCloning(false);
          return;
        }
        setCloningStatus('Files downloaded and extracted successfully!');
      }

      const updatedSites = [...sites, newSite];
      setSites(updatedSites);
      setActiveSiteId(newSite.id);
      await (window as any).ipcRenderer.saveSites(updatedSites);
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setIsCloning(false);
    }
  };

  const handleToggleSiteStatus = async (siteId: string) => {
    const site = sites.find(s => s.id === siteId);
    if (!site || isToggling) return;

    setIsToggling(true);
    const action = site.status === 'running' ? 'stop' : 'start';
    
    try {
      const result = await (window as any).ipcRenderer.toggleSiteStatus(site.id, action, site.port);
      
      if (result.success) {
        if (action === 'start') {
          // Poll for readiness
          let isReady = false;
          let attempts = 0;
          while (!isReady && attempts < 20) {
            isReady = await (window as any).ipcRenderer.checkPort(site.port);
            if (!isReady) {
              await new Promise(r => setTimeout(r, 1000));
              attempts++;
            }
          }
          if (isReady) {
            fetchWPVersion(site.id);
            fetchPHPVersion(site.id);
          }
        }
        
        // Refresh sites list from storage since main process updated it
        const updatedSites = await (window as any).ipcRenderer.getSites();
        setSites(updatedSites);
      } else {
        alert(`Failed to ${action} site: ${result.error}`);
      }
    } catch (error: any) {
      alert(`Error toggling site: ${error.message}`);
    } finally {
      setIsToggling(false);
    }
  };

  const handleDeleteSite = async (siteId: string) => {
    const site = sites.find(s => s.id === siteId);
    if (!site) return;

    if (!confirm(`Are you sure you want to delete "${site.name}"? This will also remove its database and files.`)) {
      return;
    }

    setIsToggling(true);
    try {
      const result = await (window as any).ipcRenderer.deleteSite(site.id);
      if (result.success) {
        const updatedSites = await (window as any).ipcRenderer.getSites();
        setSites(updatedSites);
        if (activeSiteId === siteId) {
          setActiveSiteId(updatedSites.length > 0 ? updatedSites[0].id : null);
        }
      } else {
        alert(`Failed to delete site: ${result.error}`);
      }
    } catch (error: any) {
      alert(`Error deleting site: ${error.message}`);
    } finally {
      setIsToggling(false);
    }
  };

  const fetchWPVersion = async (siteId: string) => {
    const result = await (window as any).ipcRenderer.getWPVersion(siteId);
    if (result.success) {
      handleUpdateSite(siteId, { wpVersion: result.version });
    }
  };

  const fetchPHPVersion = async (siteId: string) => {
    const result = await (window as any).ipcRenderer.getPHPVersion(siteId);
    if (result.success) {
      handleUpdateSite(siteId, { phpVersion: result.version });
    }
  };

  const handleUpdateSite = async (siteId: string, updates: Partial<Site>) => {
    setSites(prev => {
      const updated = prev.map(s => s.id === siteId ? { ...s, ...updates } : s);
      (window as any).ipcRenderer.saveSites(updated);
      return updated;
    });
  };

  return (
    <div className="app-container">
      <Sidebar 
        sites={sites} 
        activeSiteId={activeSiteId} 
        onSelectSide={setActiveSiteId} 
        onAddClick={() => setIsModalOpen(true)}
        onLicenseClick={() => setIsLicenseModalOpen(true)}
        isPro={isPro}
      />
      <main className="main-content">
        <Dashboard 
          site={activeSite} 
          onToggleStatus={() => activeSite && handleToggleSiteStatus(activeSite.id)}
          onDelete={() => activeSite && handleDeleteSite(activeSite.id)}
          onOpenFolder={() => activeSite && (window as any).ipcRenderer.openSiteFolder(activeSite.id)}
          onOpenShell={() => activeSite && (window as any).ipcRenderer.openSiteShell(activeSite.id)}
          onOpenVSCode={() => activeSite && (window as any).ipcRenderer.openInVSCode(activeSite.id)}
          onUpdateSite={(updates) => activeSite && handleUpdateSite(activeSite.id, updates)}
          isToggling={isToggling}
          isPushing={isPushing}
          setIsPushing={(val) => { 
            if (val) { setCloneLogs(['Starting push process...']); setCloningStatus('Preparing...'); }
            setIsPushing(val); 
          }}
          isPulling={isPulling}
          setIsPulling={(val) => { 
            if (val) { setCloneLogs(['Starting pull process...']); setCloningStatus('Connecting...'); }
            setIsPulling(val); 
          }}
          isPro={isPro}
          onLicenseClick={() => setIsLicenseModalOpen(true)}
        />
      </main>

      <AddSiteModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onAdd={handleAddSite} 
        isPro={isPro}
      />

      <LicenseModal
        isOpen={isLicenseModalOpen}
        onClose={() => setIsLicenseModalOpen(false)}
        onActivate={handleActivateLicense}
        currentKey={licenseKey}
        isPro={isPro}
      />

      {(isCloning || isPushing || isPulling) && (
        <div style={{ 
          position: 'fixed', inset: 0, zIndex: 9999, 
          background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{ 
            width: '48px', height: '48px', border: '4px solid rgba(16, 185, 129, 0.2)', 
            borderTopColor: '#10b981', borderRadius: '50%',
            animation: 'spin 1s linear infinite', marginBottom: '24px'
          }} />
          <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '8px' }}>
            {isCloning ? 'Cloning Your Website' : isPushing ? 'Pushing Your Website' : 'Pulling Your Website'}
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '16px', marginBottom: '20px' }}>{cloningStatus}</p>
          
          <div style={{ 
            width: '80%', maxWidth: '600px', background: '#000', borderRadius: '8px', 
            padding: '15px', fontFamily: 'monospace', fontSize: '12px', color: '#10b981',
            maxHeight: '200px', overflow: 'hidden', border: '1px solid #334155'
          }}>
            {cloneLogs.map((log, i) => (
              <div key={i} style={{ opacity: (i + 1) / cloneLogs.length }}>{log}</div>
            ))}
          </div>

          <style dangerouslySetInnerHTML={{ __html: `
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}} />
        </div>
      )}
    </div>
  );
}

export default App;
