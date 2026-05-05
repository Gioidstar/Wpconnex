import React, { useState } from 'react';
import { ShieldCheck, X, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActivate: (key: string) => Promise<void>;
  currentKey: string;
  isPro: boolean;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({ isOpen, onClose, onActivate, currentKey, isPro }) => {
  const [key, setKey] = useState(currentKey);
  const [isLoading, setIsLoading] = useState(false);

  const handleActivate = async () => {
    if (!key.trim()) return;
    setIsLoading(true);
    try {
      await onActivate(key);
      onClose();
    } catch (error: any) {
      alert(error.message || 'Gagal aktivasi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(4px)'
        }}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            style={{
              width: '100%', maxWidth: '400px', background: '#1e293b',
              borderRadius: '16px', border: '1px solid #334155',
              padding: '32px', position: 'relative', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
          >
            <button 
              onClick={onClose}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
            >
              <X size={20} />
            </button>

            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{ 
                width: '64px', height: '64px', borderRadius: '16px', 
                background: isPro ? 'rgba(16, 185, 129, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px', color: isPro ? '#10b981' : '#3b82f6'
              }}>
                <ShieldCheck size={32} />
              </div>
              <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#f8fafc', marginBottom: '8px' }}>
                {isPro ? 'Lisensi Aktif' : 'Aktivasi Wpconnex PRO'}
              </h2>
              <p style={{ color: '#94a3b8', fontSize: '14px' }}>
                {isPro 
                  ? 'Selamat! Kamu punya akses penuh ke semua fitur Pro.' 
                  : 'Masukkan kode lisensi kamu untuk membuka fitur Push & Pull.'}
              </p>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', color: '#cbd5e1', fontSize: '13px', marginBottom: '8px', fontWeight: 500 }}>
                License Key
              </label>
              <input
                type="text"
                placeholder="misal: WPC-XXXX-XXXX"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                style={{
                  width: '100%', padding: '12px 16px', background: '#0f172a',
                  border: '1px solid #334155', borderRadius: '8px',
                  color: '#f8fafc', fontSize: '14px', outline: 'none'
                }}
              />
            </div>

            <button
              onClick={handleActivate}
              disabled={isLoading || !key.trim()}
              style={{
                width: '100%', padding: '14px', borderRadius: '8px',
                background: '#10b981', color: '#fff', border: 'none',
                fontWeight: 600, cursor: 'pointer', display: 'flex',
                alignItems: 'center', justifyContent: 'center', gap: '8px',
                transition: 'transform 0.2s', opacity: (isLoading || !key.trim()) ? 0.6 : 1
              }}
            >
              {isLoading ? <Loader2 className="animate-spin" size={20} /> : 'Aktifkan Sekarang'}
            </button>
            
            {!isPro && (
              <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '12px', color: '#64748b' }}>
                Belum punya lisensi? <a href="https://anakinformatika.com" target="_blank" style={{ color: '#10b981', textDecoration: 'none' }}>Beli di sini</a>
              </p>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
