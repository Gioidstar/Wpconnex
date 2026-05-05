import React, { useState, useEffect, useRef } from 'react';
import { Database, RefreshCw, Play, Download, Table, Key, Copy, ChevronRight, AlertCircle, CheckCircle, Wrench, FileCode, Shield } from 'lucide-react';
import type { Site } from '../App';
import { motion, AnimatePresence } from 'framer-motion';

interface DatabaseTabProps {
  site: Site;
}

export const DatabaseTab: React.FC<DatabaseTabProps> = ({ site }) => {
  const [tables, setTables] = useState<string[]>([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [query, setQuery] = useState('SELECT * FROM wp_options LIMIT 20;');
  const [queryResult, setQueryResult] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [queryStatus, setQueryStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [exportedPath, setExportedPath] = useState<string | null>(null);
  const [wpConfigLines, setWpConfigLines] = useState<string[] | null>(null);
  const [wpConfigMsg, setWpConfigMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [isFixing, setIsFixing] = useState(false);
  const [diagResults, setDiagResults] = useState<Record<string, string> | null>(null);
  const [isRunningDiag, setIsRunningDiag] = useState(false);
  const [nukeMsg, setNukeMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const ipc = (window as any).ipcRenderer;
  const isRunning_ = site.status === 'running';

  const loadTables = async () => {
    if (!isRunning_) return;
    setLoadingTables(true);
    const result = await ipc.dbListTables(site.id);
    if (result.success) setTables(result.tables);
    setLoadingTables(false);
  };

  useEffect(() => {
    if (isRunning_) loadTables();
  }, [site.id, site.status]);

  const handleSelectTable = (table: string) => {
    setSelectedTable(table);
    setQuery(`SELECT * FROM ${table} LIMIT 50;`);
  };

  const handleRunQuery = async () => {
    if (!query.trim() || isRunning) return;
    setIsRunning(true);
    setQueryStatus('idle');
    setQueryResult('');
    const result = await ipc.dbQuery(site.id, query);
    setIsRunning(false);
    if (result.success) {
      setQueryStatus('success');
      setQueryResult(result.output || '(no output)');
    } else {
      setQueryStatus('error');
      setQueryResult(result.error || 'Unknown error');
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    const result = await ipc.dbExport(site.id);
    setIsExporting(false);
    if (result.success) {
      setExportedPath(result.path);
      setTimeout(() => setExportedPath(null), 5000);
    } else {
      alert('Export failed: ' + result.error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunQuery();
    }
  };

  const credentials = [
    { label: 'Database Name', value: 'local' },
    { label: 'Username', value: 'local' },
    { label: 'Password', value: 'local' },
    { label: 'Host', value: 'db' },
    { label: 'Port', value: '3306' },
  ];

  const [dropInMsg, setDropInMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [isNuclearRepairing, setIsNuclearRepairing] = useState(false);

  const handleNuclearRepair = async () => {
    if (!confirm('NUCLEAR REPAIR will:\n1. Remove db.php drop-ins\n2. Nuke/Regenerate wp-config.php\n3. Clear conflicting PHP configs\n4. Force enable mysqli\n\nProceed?')) return;
    setIsNuclearRepairing(true);
    setDropInMsg(null);
    const r = await ipc.nuclearRepair(site.id);
    setIsNuclearRepairing(false);
    setDropInMsg({ text: r.success ? r.message : r.error, ok: r.success });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

      {/* ⚡ Nuclear Repair Banner (Improved) */}
      <div style={{
        background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239,68,68,0.3)',
        borderRadius: '12px', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <Wrench size={18} style={{ color: '#f87171', marginTop: '1px', flexShrink: 0 }} />
          <div>
            <p style={{ margin: 0, fontWeight: 600, color: '#f87171', fontSize: '14px' }}>
              Still seeing "Missing MySQL Extension" or Connection Errors?
            </p>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
              This usually happens when old server configs or plugin files (db.php) conflict with Docker.
              <b> Nuclear Repair</b> will clear all problematic files and force-enable the MySQL extension.
            </p>
            <AnimatePresence>
              {dropInMsg && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  style={{ margin: '8px 0 0 0', fontSize: '13px', color: dropInMsg.ok ? '#34d399' : '#f87171', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {dropInMsg.ok ? <CheckCircle size={13} /> : <AlertCircle size={13} />} {dropInMsg.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={async () => {
              if (confirm('Safe Mode will DISABLE all plugins to help troubleshoot. Proceed?')) {
                const r = await ipc.toggleSafeMode(site.id, true);
                alert(r.message);
              }
            }}
            style={{
              padding: '10px 16px', background: 'rgba(74,222,128,0.1)',
              border: '1px solid rgba(74,222,128,0.3)', borderRadius: '8px',
              color: '#4ade80', fontSize: '13px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}
          >
            <Shield size={14} /> Safe Mode
          </button>
          <button
            onClick={async () => {
              const r = await ipc.toggleSafeMode(site.id, false);
              alert(r.message);
            }}
            style={{
              padding: '10px 16px', background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--border-color)', borderRadius: '8px',
              color: 'var(--text-secondary)', fontSize: '13px', cursor: 'pointer'
            }}
          >
            Restore Plugins
          </button>
          <button
            onClick={async () => {
              const r = await ipc.readDebugLog(site.id);
              if (r.success) {
                setQueryResult(r.content);
                setQueryStatus('success');
                document.getElementById('db-results')?.scrollIntoView({ behavior: 'smooth' });
              } else {
                alert(r.error);
              }
            }}
            style={{
              padding: '10px 16px', background: 'rgba(56,189,248,0.1)',
              border: '1px solid rgba(56,189,248,0.3)', borderRadius: '8px',
              color: '#38bdf8', fontSize: '13px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}
          >
            <FileCode size={14} /> Debug Log
          </button>
          <button
            onClick={handleNuclearRepair}
            disabled={isNuclearRepairing}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px',
              background: isNuclearRepairing ? 'rgba(239,68,68,0.1)' : 'rgba(239,68,68,0.2)',
              border: '1px solid rgba(239,68,68,0.4)', borderRadius: '8px',
              color: '#f87171', fontWeight: 700, fontSize: '13px',
              cursor: isNuclearRepairing ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap'
            }}
          >
            {isNuclearRepairing ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
            Nuclear Repair
          </button>
        </div>
      </div>

      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ padding: '10px', background: 'rgba(99, 102, 241, 0.12)', borderRadius: '10px' }}>
            <Database size={20} style={{ color: '#818cf8' }} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 600 }}>Database Manager</h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
              {isRunning_ ? `Connected · ${tables.length} tables` : 'Site is stopped — start it to use DB tools'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={loadTables}
            disabled={!isRunning_ || loadingTables}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px',
              background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-color)',
              borderRadius: '8px', color: 'var(--text-secondary)', cursor: !isRunning_ ? 'not-allowed' : 'pointer',
              fontSize: '13px', opacity: !isRunning_ ? 0.4 : 1
            }}
          >
            <RefreshCw size={14} className={loadingTables ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={handleExport}
            disabled={!isRunning_ || isExporting}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px',
              background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16,185,129,0.25)',
              borderRadius: '8px', color: '#34d399', cursor: !isRunning_ ? 'not-allowed' : 'pointer',
              fontSize: '13px', fontWeight: 500, opacity: !isRunning_ ? 0.4 : 1
            }}
          >
            {isExporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            Export SQL
          </button>
        </div>
      </div>

      {/* Export Success Banner */}
      <AnimatePresence>
        {exportedPath && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: '10px', padding: '12px 16px', fontSize: '13px'
            }}
          >
            <CheckCircle size={16} style={{ color: '#34d399', flexShrink: 0 }} />
            <span style={{ color: 'var(--text-secondary)' }}>Exported to: <span style={{ color: 'white' }}>{exportedPath}</span></span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '16px' }}>
        {/* Sidebar: Table List */}
        <div style={{
          background: 'rgba(255,255,255,0.03)', borderRadius: '12px',
          border: '1px solid var(--border-color)', overflow: 'hidden'
        }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Table size={13} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Tables</span>
          </div>
          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {!isRunning_ ? (
              <p style={{ padding: '16px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>Start site first</p>
            ) : loadingTables ? (
              <div style={{ padding: '16px', textAlign: 'center' }}>
                <RefreshCw size={18} className="animate-spin" style={{ color: 'var(--text-secondary)' }} />
              </div>
            ) : tables.length === 0 ? (
              <p style={{ padding: '16px', color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center' }}>No tables found</p>
            ) : (
              tables.map(table => (
                <button
                  key={table}
                  onClick={() => handleSelectTable(table)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '9px 14px',
                    background: selectedTable === table ? 'rgba(99,102,241,0.12)' : 'none',
                    border: 'none', color: selectedTable === table ? '#a5b4fc' : 'var(--text-secondary)',
                    fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
                    transition: 'all 0.15s'
                  }}
                >
                  <ChevronRight size={12} style={{ opacity: selectedTable === table ? 1 : 0.3 }} />
                  {table}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Panel: Query Runner + Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* SQL Editor */}
          <div style={{
            background: 'rgba(255,255,255,0.03)', borderRadius: '12px',
            border: '1px solid var(--border-color)', overflow: 'hidden'
          }}>
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>SQL Query</span>
              <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.25)' }}>⌘ + Enter to run</span>
            </div>
            <textarea
              ref={textareaRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={5}
              disabled={!isRunning_}
              style={{
                width: '100%', background: 'transparent', border: 'none', outline: 'none',
                color: '#e2e8f0', fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '13px',
                lineHeight: '1.7', padding: '14px', resize: 'none', boxSizing: 'border-box',
                opacity: isRunning_ ? 1 : 0.4
              }}
            />
            <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleRunQuery}
                disabled={!isRunning_ || isRunning}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '8px 18px', borderRadius: '8px',
                  background: !isRunning_ || isRunning ? 'rgba(99,102,241,0.2)' : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                  border: '1px solid rgba(99,102,241,0.4)',
                  color: 'white', fontWeight: 600, fontSize: '13px',
                  cursor: !isRunning_ || isRunning ? 'not-allowed' : 'pointer',
                  opacity: !isRunning_ ? 0.4 : 1
                }}
              >
                {isRunning ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} fill="white" />}
                {isRunning ? 'Running...' : 'Run Query'}
              </button>
            </div>
          </div>

          {/* Query Result */}
          <AnimatePresence>
            {queryResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                style={{
                  background: 'rgba(0,0,0,0.3)', borderRadius: '12px',
                  border: `1px solid ${queryStatus === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(99,102,241,0.2)'}`,
                  overflow: 'hidden'
                }}
              >
                <div style={{
                  padding: '10px 14px', borderBottom: `1px solid ${queryStatus === 'error' ? 'rgba(239,68,68,0.2)' : 'var(--border-color)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {queryStatus === 'error'
                      ? <AlertCircle size={14} style={{ color: '#f87171' }} />
                      : <CheckCircle size={14} style={{ color: '#34d399' }} />
                    }
                    <span style={{ fontSize: '12px', fontWeight: 600, color: queryStatus === 'error' ? '#f87171' : '#34d399', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {queryStatus === 'error' ? 'Error' : 'Result'}
                    </span>
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(queryResult)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>
                <pre style={{
                  padding: '14px', margin: 0, overflowX: 'auto', maxHeight: '260px', overflowY: 'auto',
                  fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '12px', lineHeight: '1.6',
                  color: queryStatus === 'error' ? '#fca5a5' : '#e2e8f0', whiteSpace: 'pre'
                }}>
                  {queryResult}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* DB Credentials Card */}
      <div style={{
        background: 'rgba(255,255,255,0.02)', borderRadius: '12px',
        border: '1px solid var(--border-color)', overflow: 'hidden'
      }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Key size={14} style={{ color: 'var(--text-secondary)' }} />
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Local Credentials</span>
        </div>
        <div style={{ display: 'flex' }}>
          {credentials.map((c, i) => (
            <div key={c.label} style={{
              flex: 1, padding: '14px 20px',
              borderRight: i < credentials.length - 1 ? '1px solid var(--border-color)' : 'none'
            }}>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>{c.label}</div>
              <div style={{ fontSize: '14px', fontFamily: 'monospace', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {c.value}
                <Copy
                  size={12}
                  style={{ color: 'var(--text-secondary)', cursor: 'pointer' }}
                  onClick={() => navigator.clipboard.writeText(c.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* wp-config.php Diagnostic Panel */}
      <div style={{
        background: 'rgba(255,255,255,0.02)', borderRadius: '12px',
        border: '1px solid var(--border-color)', overflow: 'hidden'
      }}>
        <div style={{
          padding: '12px 20px', borderBottom: '1px solid var(--border-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>wp-config.php Diagnosis</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={async () => {
                const r = await ipc.readWpConfig(site.id);
                if (r.success) setWpConfigLines(r.lines);
                else setWpConfigLines([`Error: ${r.error}`]);
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-color)',
                borderRadius: '6px', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px'
              }}
            >
              <RefreshCw size={12} /> Read Current
            </button>
            <button
              onClick={async () => {
                setIsFixing(true);
                setWpConfigMsg(null);
                const r = await ipc.fixWpConfig(site.id, site.url);
                setIsFixing(false);
                setWpConfigMsg({ text: r.success ? r.message : r.error, ok: r.success });
                if (r.success) {
                  // Re-read after fix
                  const r2 = await ipc.readWpConfig(site.id);
                  if (r2.success) setWpConfigLines(r2.lines);
                }
              }}
              disabled={isFixing}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
                background: 'rgba(234, 179, 8, 0.12)', border: '1px solid rgba(234,179,8,0.3)',
                borderRadius: '6px', color: '#fbbf24', cursor: isFixing ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: 600
              }}
            >
              {isFixing ? <RefreshCw size={12} className="animate-spin" /> : <Wrench size={12} />}
              Fix Connection
            </button>
          </div>
        </div>

        <AnimatePresence>
          {wpConfigMsg && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              style={{
                padding: '10px 20px',
                background: wpConfigMsg.ok ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px'
              }}
            >
              {wpConfigMsg.ok
                ? <CheckCircle size={14} style={{ color: '#34d399' }} />
                : <AlertCircle size={14} style={{ color: '#f87171' }} />
              }
              <span style={{ color: wpConfigMsg.ok ? '#34d399' : '#f87171' }}>{wpConfigMsg.text}</span>
              {wpConfigMsg.ok && <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>— Restart Docker container to apply changes.</span>}
            </motion.div>
          )}
        </AnimatePresence>

        {wpConfigLines === null ? (
          <p style={{ padding: '16px 20px', color: 'var(--text-secondary)', fontSize: '13px', margin: 0 }}>
            Click "Read Current" to inspect wp-config.php DB settings, or "Fix Connection" to forcibly patch it for Docker.
          </p>
        ) : (
          <pre style={{
            padding: '14px 20px', margin: 0, overflowX: 'auto',
            fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '12px',
            lineHeight: '1.7', color: '#94a3b8', whiteSpace: 'pre'
          }}>
            {wpConfigLines.length === 0 ? '(no DB-related lines found)' : wpConfigLines.join('\n')}
          </pre>
        )}
      </div>

      {/* Full Diagnostics Panel */}
      <div style={{ background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={14} style={{ color: 'var(--text-secondary)' }} />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Full Diagnostics</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={async () => {
                setIsRunningDiag(true);
                const r = await ipc.wpDiagnostics(site.id);
                setIsRunningDiag(false);
                if (r.success) setDiagResults(r.results);
              }}
              disabled={isRunningDiag}
              style={{ display:'flex', alignItems:'center', gap:'6px', padding:'6px 12px', background:'rgba(99,102,241,0.1)', border:'1px solid rgba(99,102,241,0.3)', borderRadius:'6px', color:'#a5b4fc', cursor: isRunningDiag ? 'not-allowed' : 'pointer', fontSize:'12px' }}
            >
              {isRunningDiag ? <RefreshCw size={12} className="animate-spin" /> : <Play size={12} />} Run Diagnostics
            </button>
            <button
              onClick={async () => {
                if (!confirm('This will DELETE wp-config.php so Docker can auto-recreate it. A backup (.bak) will be kept. Proceed?')) return;
                const r = await ipc.nukeWpConfig(site.id, site.url);
                setNukeMsg({ text: r.success ? r.message : r.error, ok: r.success });
              }}
              style={{ display:'flex', alignItems:'center', gap:'6px', padding:'6px 12px', background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:'6px', color:'#f87171', cursor:'pointer', fontSize:'12px', fontWeight:600 }}
            >
              <Wrench size={12} /> Delete &amp; Regenerate wp-config
            </button>
          </div>
        </div>
        <AnimatePresence>
          {nukeMsg && (
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
              style={{ padding:'10px 20px', display:'flex', alignItems:'center', gap:'8px', fontSize:'13px', background: nukeMsg.ok ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', borderBottom:'1px solid var(--border-color)' }}
            >
              {nukeMsg.ok ? <CheckCircle size={14} style={{ color:'#34d399' }} /> : <AlertCircle size={14} style={{ color:'#f87171' }} />}
              <span style={{ color: nukeMsg.ok ? '#34d399' : '#f87171' }}>{nukeMsg.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {diagResults ? (
          <div style={{ padding: '14px 20px' }}>
            {Object.entries(diagResults).map(([key, val]) => (
              <div key={key} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid rgba(255,255,255,0.04)', fontSize:'13px' }}>
                <span style={{ color:'var(--text-secondary)' }}>{key}</span>
                <span style={{ fontFamily:'monospace', color:'#e2e8f0' }}>{val}</span>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ padding:'16px 20px', color:'var(--text-secondary)', fontSize:'13px', margin:0 }}>
            Run diagnostics to see PHP mysqli status, DB_HOST value, and whether db.php drop-in exists.
          </p>
        )}
      </div>
    </div>
  );
};
