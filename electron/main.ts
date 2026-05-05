import { app, BrowserWindow, ipcMain, shell } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import net from 'node:net'
import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { DeploymentManager } from './deployment.js'
import machineIdPkg from 'node-machine-id'
import os from 'node:os'
const { machineIdSync } = machineIdPkg

// Fix PATH for macOS so docker/docker-compose commands work in packaged app
if (process.platform === 'darwin') {
  const homeDir = process.env.HOME || `/Users/${process.env.USER}`;
  process.env.PATH = `${process.env.PATH || ''}:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin:${homeDir}/.docker/bin`;
}

const deployment = new DeploymentManager();
const execAsync = promisify(exec);

ipcMain.handle('open-external', (_event, url: string) => { shell.openExternal(url) })
ipcMain.handle('open-site-folder', (_event, siteId: string) => {
  const siteDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data')
  if (fs.existsSync(siteDir)) shell.openPath(siteDir)
})
ipcMain.handle('open-site-shell', (_event, siteId: string) => {
  const siteDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data')
  if (fs.existsSync(siteDir)) {
    if (process.platform === 'darwin') exec(`open -a Terminal "${siteDir}"`)
    else shell.openPath(siteDir)
  }
})
ipcMain.handle('open-in-vscode', (_event, siteId: string) => {
  const siteDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data')
  if (fs.existsSync(siteDir)) exec(`code "${siteDir}"`)
})

ipcMain.handle('check-port', async (_event, port: number) => {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    const onError = () => { socket.destroy(); resolve(false); }
    socket.setTimeout(500)
    socket.once('error', onError)
    socket.once('timeout', onError)
    socket.connect(port, '127.0.0.1', () => { socket.end(); resolve(true); })
  })
})

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SITES_FILE = path.join(app.getPath('userData'), 'sites.json')

function getSites() {
  if (fs.existsSync(SITES_FILE)) return JSON.parse(fs.readFileSync(SITES_FILE, 'utf-8'))
  return []
}
function saveSites(sites: any[]) { fs.writeFileSync(SITES_FILE, JSON.stringify(sites, null, 2)) }

const APP_ROOT = path.join(__dirname, '..')
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
const RENDERER_DIST = path.join(APP_ROOT, 'dist')
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(APP_ROOT, 'public') : RENDERER_DIST
process.env.APP_ROOT = APP_ROOT

let win: BrowserWindow | null

ipcMain.handle('get-sites', () => getSites())
ipcMain.handle('save-sites', (_event, sites) => saveSites(sites))

const LICENSE_FILE = path.join(app.getPath('userData'), 'license.json')
function getLicense() {
  if (fs.existsSync(LICENSE_FILE)) return JSON.parse(fs.readFileSync(LICENSE_FILE, 'utf-8'))
  return { key: '', isPro: false }
}
function saveLicense(data: any) { fs.writeFileSync(LICENSE_FILE, JSON.stringify(data, null, 2)) }

ipcMain.handle('get-license', () => getLicense())
ipcMain.handle('verify-license', async (_event, key: string) => {
  // Call real Laravel API
  try {
    const response = await fetch('https://anakinformatika.com/api/v1/validate-license', {
      method: 'POST',
      body: JSON.stringify({ license_key: key, hardware_id: machineIdSync(), device_name: os.hostname() }),
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (response.ok) {
        const data = await response.json();
        if (data.success) {
            saveLicense({ key, isPro: true, customer: data.customer || 'Pro User' });
            return { success: true, ...data };
        } else {
            return { success: false, message: data.message || 'Kode lisensi tidak valid atau telah dihapus.' };
        }
    }
  } catch (error) {
    console.error('License API Error:', error);
  }
  
  return { success: false, message: 'Gagal memverifikasi lisensi. Pastikan koneksi internet stabil.' };
})

ipcMain.handle('toggle-site-status', async (_event, siteId: string, action: 'start' | 'stop', port: number) => {
  try {
    const { manageSite } = await import('./docker.js');
    await manageSite(siteId, action, port);
    const sites = getSites();
    const updatedSites = sites.map((s: any) => s.id === siteId ? { ...s, status: action === 'start' ? 'running' : 'stopped' } : s);
    saveSites(updatedSites);
    return { success: true };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('delete-site', async (_event, siteId: string) => {
  try {
    const { deleteSite } = await import('./docker.js');
    await deleteSite(siteId);
    const sites = getSites().filter((s: any) => s.id !== siteId);
    saveSites(sites);
    return { success: true };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('setup-auto-login', async (_event, siteId: string, enabled: boolean) => {
  try {
    const siteDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data');
    const muPluginsDir = path.join(siteDir, 'wp-content', 'mu-plugins');
    const pluginFile = path.join(muPluginsDir, 'wpconnex-autologin.php');
    if (enabled) {
      if (!fs.existsSync(muPluginsDir)) fs.mkdirSync(muPluginsDir, { recursive: true });
      const content = `<?php
add_action('init', function() {
    if (isset($_GET['wpconnex_login']) && $_GET['wpconnex_login'] === 'true') {
        $user = get_user_by('login', isset($_GET['wpconnex_user']) ? $_GET['wpconnex_user'] : 'admin');
        if ($user) {
            wp_set_current_user($user->ID, $user->user_login);
            wp_set_auth_cookie($user->ID);
            wp_redirect(admin_url());
            exit;
        }
    }
});`;
      fs.writeFileSync(pluginFile, content);
    } else if (fs.existsSync(pluginFile)) fs.unlinkSync(pluginFile);
    return { success: true };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('get-wp-version', async (_event, siteId: string) => {
  try {
    const { stdout } = await execAsync(`docker exec ${siteId}-wordpress php -d display_errors=Off -r "include 'wp-includes/version.php'; echo '___WPVER___' . \\$wp_version . '___WPVER___';" 2>/dev/null`);
    const match = stdout.match(/___WPVER___(.*?)___WPVER___/);
    return { success: true, version: match ? match[1] : 'unknown' };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('setup-xdebug', async (_event, siteId: string, enabled: boolean) => {
  try {
    const siteDir = path.join(app.getPath('userData'), 'sites', siteId);
    const phpConfDir = path.join(siteDir, 'php_conf');
    const xdebugFile = path.join(phpConfDir, 'xdebug.ini');
    const disableFile = path.join(phpConfDir, 'disable-xdebug.ini');
    if (fs.existsSync(disableFile)) fs.unlinkSync(disableFile);
    if (enabled) {
      if (!fs.existsSync(phpConfDir)) fs.mkdirSync(phpConfDir, { recursive: true });
      try { await execAsync(`docker exec ${siteId}-wordpress php -m | grep -i xdebug`); }
      catch (e) { return { success: false, error: 'Xdebug not installed.' }; }
      fs.writeFileSync(xdebugFile, `zend_extension=xdebug\nxdebug.mode=debug\nxdebug.client_port=9003\nxdebug.client_host=host.docker.internal`);
    } else {
      if (fs.existsSync(xdebugFile)) fs.unlinkSync(xdebugFile);
      if (!fs.existsSync(phpConfDir)) fs.mkdirSync(phpConfDir, { recursive: true });
      fs.writeFileSync(disableFile, '; disabled\n');
    }
    return { success: true };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('get-php-version', async (_event, siteId: string) => {
  try {
    const { stdout } = await execAsync(`docker exec ${siteId}-wordpress php -d display_errors=Off -r "echo '___PHPVER___' . PHP_VERSION . '___PHPVER___';" 2>/dev/null`);
    const match = stdout.match(/___PHPVER___(\d+\.\d+).*?___PHPVER___/);
    return { success: true, version: match ? match[1] : 'unknown' };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('test-connection', async (_event, config) => deployment.testConnection(config))
ipcMain.handle('clone-site', async (event, config, siteId, localUrl, port) => deployment.cloneSite(config, siteId, localUrl, port, (status) => event.sender.send('clone-status', status)))
ipcMain.handle('push-site', async (event, config, siteId, localPort, liveUrl) => deployment.pushSite(config, siteId, localPort, liveUrl, (status) => event.sender.send('clone-status', status)))

ipcMain.handle('nuclear-repair', async (_event, siteId: string) => {
  try {
    const siteDir = path.join(app.getPath('userData'), 'sites', siteId);
    const appDataDir = path.join(siteDir, 'app_data');
    const phpConfDir = path.join(siteDir, 'php_conf');
    const sites = getSites();
    const site = sites.find((s: any) => s.id === siteId);
    const localUrl = site?.port ? `localhost:${site.port}` : (site?.url || 'localhost');

    let tablePrefix = 'wp_';
    const auth = await getDbAuth(siteId);
    try {
      const { stdout } = await execAsync(`docker exec ${siteId}-db mysql ${auth} -h 127.0.0.1 local -e "SHOW TABLES LIKE '%_options';" -N`);
      if (stdout.trim()) {
        const tableName = stdout.trim().split('\n')[0].trim();
        tablePrefix = tableName.replace('options', '');
      }
    } catch (e) { console.log('Prefix detection error'); }

    try {
      const updateSql = `UPDATE ${tablePrefix}options SET option_value = 'http://${localUrl}' WHERE option_name IN ('siteurl', 'home');`;
      await execAsync(`docker exec ${siteId}-db mysql ${auth} -h 127.0.0.1 local -e "${updateSql}"`);
    } catch (e) { console.log('Update URL error'); }

    const dropIns = ['wp-content/db.php', 'wp-content/db-error.php', 'wp-content/advanced-cache.php', 'wp-content/object-cache.php'];
    for (const f of dropIns) {
      const p = path.join(appDataDir, f);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    const caches = ['wp-content/cache', 'wp-content/uploads/cache', 'wp-content/uploads/et_temp'];
    for (const d of caches) {
      const p = path.join(appDataDir, d);
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
    }

    const wpConfig = path.join(appDataDir, 'wp-config.php');
    const content = `<?php
define( 'DB_NAME', 'local' );
define( 'DB_USER', 'local' );
define( 'DB_PASSWORD', 'local' );
define( 'DB_HOST', 'db' );
define( 'DB_CHARSET', 'utf8' );
$table_prefix = '${tablePrefix}';
define( 'WP_MEMORY_LIMIT', '512M' );
define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );
define( 'WP_HOME', 'http://${localUrl}' );
define( 'WP_SITEURL', 'http://${localUrl}' );
if ( ! defined( 'ABSPATH' ) ) define( 'ABSPATH', __DIR__ . '/' );
require_once ABSPATH . 'wp-settings.php';
`;
    fs.writeFileSync(wpConfig, content);

    if (!fs.existsSync(phpConfDir)) fs.mkdirSync(phpConfDir, { recursive: true });
    fs.writeFileSync(path.join(phpConfDir, 'docker-php-ext-mysqli.ini'), 'extension=mysqli\n');
    fs.writeFileSync(path.join(phpConfDir, 'memory.ini'), 'memory_limit = 512M\nupload_max_filesize = 128M\npost_max_size = 128M\n');

    return { success: true, message: `Repair Success! Prefix: ${tablePrefix}. Memory: 512MB.` };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('toggle-safe-mode', async (_event, siteId: string, enabled: boolean) => {
  try {
    const pluginsPath = path.join(app.getPath('userData'), 'sites', siteId, 'app_data', 'wp-content', 'plugins');
    const backupPath = pluginsPath + '_bkp';
    if (enabled) {
      if (fs.existsSync(pluginsPath)) fs.renameSync(pluginsPath, backupPath);
      return { success: true, message: 'Safe Mode ON.' };
    } else {
      if (fs.existsSync(backupPath)) fs.renameSync(backupPath, pluginsPath);
      return { success: true, message: 'Safe Mode OFF.' };
    }
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('read-debug-log', async (_event, siteId: string) => {
  try {
    const logPath = path.join(app.getPath('userData'), 'sites', siteId, 'app_data', 'wp-content', 'debug.log');
    if (!fs.existsSync(logPath)) return { success: false, error: 'Log not found.' };
    return { success: true, content: fs.readFileSync(logPath, 'utf8').split('\n').slice(-100).join('\n') };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('wp-diagnostics', async (_event, siteId: string) => {
  const results: Record<string, string> = {};
  const siteDataDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data');
  results['wp-config.php'] = fs.existsSync(path.join(siteDataDir, 'wp-config.php')) ? '✅ EXISTS' : '❌ MISSING';
  try {
    const { stdout: ms } = await execAsync(`docker exec ${siteId}-wordpress php -m 2>/dev/null`);
    results['PHP mysqli'] = ms.includes('mysqli') ? '✅ LOADED' : '❌ MISSING';
  } catch { results['PHP'] = '⚠️ Offline'; }
  return { success: true, results };
})

async function getDbAuth(siteId: string): Promise<string> {
  try { await execAsync(`docker exec ${siteId}-db mysqladmin ping -ulocal -plocal -h 127.0.0.1 2>/dev/null`); return '-ulocal -plocal'; }
  catch { return '-uroot -proot'; }
}

ipcMain.handle('db-query', async (_event, siteId: string, sql: string) => {
  try {
    const auth = await getDbAuth(siteId);
    const { stdout, stderr } = await execAsync(`docker exec ${siteId}-db mysql ${auth} -h 127.0.0.1 local -e "${sql.replace(/"/g, '\\"')}" 2>&1`);
    return { success: true, output: stdout || stderr };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('db-list-tables', async (_event, siteId: string) => {
  try {
    const auth = await getDbAuth(siteId);
    const { stdout } = await execAsync(`docker exec ${siteId}-db mysql ${auth} -h 127.0.0.1 local -e "SHOW TABLES;" 2>/dev/null`);
    return { success: true, tables: stdout.split('\n').filter(t => t && !t.startsWith('Tables_in_')) };
  } catch (error: any) { return { success: false, error: error.message }; }
})

ipcMain.handle('db-export', async (_event, siteId: string) => {
  try {
    const auth = await getDbAuth(siteId);
    const p = path.join(app.getPath('userData'), 'sites', siteId, `db-export-${Date.now()}.sql`);
    await execAsync(`docker exec ${siteId}-db mysqldump ${auth} -h 127.0.0.1 local > "${p}" 2>/dev/null`);
    return { success: true, path: p };
  } catch (error: any) { return { success: false, error: error.message }; }
})

function createWindow() {
  const iconPath = process.env.VITE_PUBLIC ? path.join(process.env.VITE_PUBLIC, 'wpconnex_app_icon.png') : undefined;
  
  try {
    if (process.platform === 'darwin' && !app.isPackaged && iconPath && app.dock) {
      app.dock.setIcon(iconPath);
    }
  } catch (e) {
    console.log('Failed to load dock icon:', e);
  }

  const windowOptions: any = {
    webPreferences: { preload: path.join(__dirname, 'preload.mjs') },
    width: 1100, height: 800, titleBarStyle: 'hiddenInset', backgroundColor: '#0f172a',
  };

  try {
    win = new BrowserWindow({ ...windowOptions, icon: iconPath });
  } catch (e) {
    console.log('Failed to load window icon:', e);
    win = new BrowserWindow(windowOptions);
  }
  if (VITE_DEV_SERVER_URL) win.loadURL(VITE_DEV_SERVER_URL)
  else win.loadFile(path.join(RENDERER_DIST, 'index.html'))
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); win = null; })
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); })
app.whenReady().then(async () => {
  // Silent background license check on startup
  const localLicense = getLicense();
  if (localLicense.isPro && localLicense.key && localLicense.key !== 'PRO-TEST') {
    try {
      const response = await fetch('https://anakinformatika.com/api/v1/validate-license', {
        method: 'POST',
        body: JSON.stringify({ license_key: localLicense.key, hardware_id: machineIdSync(), device_name: os.hostname() }),
        headers: { 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        // If API explicitly rejects it (expired or deleted), revoke local license
        if (!data.success) {
          saveLicense({ key: '', isPro: false, customer: '' });
          console.log('License revoked by server (Expired/Deleted)');
        }
      }
    } catch (e) {
      console.log('Failed to check license on startup, keeping current status.');
    }
  }
  
  createWindow();
})
