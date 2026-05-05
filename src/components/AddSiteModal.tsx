import { useState } from 'react';
import { X, Server, CloudDownload } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface AddSiteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (name: string, remoteConfig?: any) => void;
  isPro: boolean;
}

export const AddSiteModal: React.FC<AddSiteModalProps> = ({ isOpen, onClose, onAdd, isPro }) => {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'new' | 'clone'>('new');
  const [remoteConfig, setRemoteConfig] = useState({
    host: '',
    user: '',
    pass: '',
    port: 22,
    path: '/public_html',
    dbName: '',
    dbUser: '',
    dbPass: '',
    dbHost: 'localhost'
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name) {
      onAdd(name, mode === 'clone' ? remoteConfig : undefined);
      setName('');
      setMode('new');
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{ position: 'absolute', inset: 0, background: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)' }}
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="card"
            style={{ width: '100%', maxWidth: '480px', position: 'relative', zIndex: 101, padding: '32px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>Add New Site</h2>
              <button 
                onClick={onClose} 
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={24} />
              </button>
            </div>

            <div style={{ display: 'flex', background: 'var(--bg-secondary)', borderRadius: '12px', padding: '4px', marginBottom: '24px', border: '1px solid var(--border-color)' }}>
              <button 
                type="button"
                onClick={() => setMode('new')}
                style={{ 
                  flex: 1, padding: '10px', borderRadius: '10px', border: 'none', 
                  background: mode === 'new' ? 'var(--accent-primary)' : 'none',
                  color: mode === 'new' ? '#fff' : 'var(--text-secondary)',
                  fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                }}
              >
                <Server size={18} />
                Fresh Install
              </button>
              <button 
                type="button"
                onClick={() => {
                  if (!isPro) { alert('Fitur CLONE REMOTE eksklusif untuk Wpconnex PRO. Silakan aktivasi lisensi.'); return; }
                  setMode('clone');
                }}
                style={{ 
                  flex: 1, padding: '10px', borderRadius: '10px', border: 'none', 
                  background: mode === 'clone' ? '#10b981' : (isPro ? 'none' : 'rgba(51, 65, 85, 0.3)'),
                  color: mode === 'clone' ? '#fff' : (isPro ? 'var(--text-secondary)' : '#64748b'),
                  fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
                }}
              >
                <CloudDownload size={18} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px' }}>Clone Remote</span>
                  {!isPro && <span style={{ fontSize: '8px', background: '#334155', padding: '1px 4px', borderRadius: '3px', marginTop: '2px' }}>PRO</span>}
                </div>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  What's your site's name?
                </label>
                <input 
                  autoFocus
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. My Awesome Blog"
                  style={{ 
                    width: '100%', padding: '12px 16px', borderRadius: '10px', 
                    background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)', outline: 'none', fontSize: '15px'
                  }}
                />
              </div>

              {mode === 'clone' && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }} 
                  animate={{ height: 'auto', opacity: 1 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '24px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px', marginBottom: '24px' }}
                >
                  <h4 style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Remote Credentials</h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>SFTP Host</label>
                      <input 
                        type="text" 
                        value={remoteConfig.host}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, host: e.target.value })}
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Port</label>
                      <input 
                        type="number" 
                        value={remoteConfig.port}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, port: parseInt(e.target.value) || 22 })}
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>User</label>
                      <input 
                        type="text" 
                        value={remoteConfig.user}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, user: e.target.value })}
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Password</label>
                      <input 
                        type="password" 
                        value={remoteConfig.pass}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, pass: e.target.value })}
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remote Path</label>
                    <input 
                      type="text" 
                      placeholder="e.g. /public_html/andaliman.my.id or /andaliman.my.id"
                      value={remoteConfig.path}
                      onChange={(e) => setRemoteConfig({ ...remoteConfig, path: e.target.value })}
                      style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remote DB Name</label>
                      <input 
                        type="text" 
                        value={remoteConfig.dbName}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, dbName: e.target.value })}
                        placeholder="e.g. wp_database"
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remote DB Host</label>
                      <input 
                        type="text" 
                        value={remoteConfig.dbHost}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, dbHost: e.target.value })}
                        placeholder="localhost"
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remote DB User</label>
                      <input 
                        type="text" 
                        value={remoteConfig.dbUser}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, dbUser: e.target.value })}
                        placeholder="e.g. wp_user"
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remote DB Pass</label>
                      <input 
                        type="password" 
                        value={remoteConfig.dbPass}
                        onChange={(e) => setRemoteConfig({ ...remoteConfig, dbPass: e.target.value })}
                        style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px', color: 'white', outline: 'none', fontSize: '14px' }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button 
                  type="button"
                  onClick={onClose}
                  style={{ flex: 1, padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', fontWeight: 600, color: 'var(--text-secondary)', background: 'none', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={!name || (mode === 'clone' && !remoteConfig.host)}
                  style={{ 
                    flex: 1, padding: '12px', borderRadius: '10px', 
                    background: (!name || (mode === 'clone' && !remoteConfig.host)) ? 'rgba(148, 163, 184, 0.2)' : (mode === 'clone' ? '#10b981' : 'var(--accent-primary)'), 
                    color: '#fff', fontWeight: 600, transition: 'all 0.2s ease',
                    cursor: (!name || (mode === 'clone' && !remoteConfig.host)) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {mode === 'new' ? 'Continue' : 'Start Cloning'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
