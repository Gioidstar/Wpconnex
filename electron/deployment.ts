import Client from 'ssh2-sftp-client';
import { Client as SSHClient } from 'ssh2';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface HostingConfig {
  host: string;
  user: string;
  pass?: string;
  port: number;
  path: string;
  dbName?: string;
  dbUser?: string;
  dbPass?: string;
  dbHost?: string;
}

export class DeploymentManager {
  private sftp = new Client();

  async testConnection(config: HostingConfig) {
    try {
      await this.sftp.connect({
        host: config.host,
        port: config.port,
        username: config.user,
        password: config.pass,
        readyTimeout: 20000,
      });
      await this.sftp.end();
      return { success: true };
    } catch (error: any) {
      console.error('Test connection error:', error);
      return { success: false, error: `Connection failed: ${error.message}` };
    }
  }

  async cloneSite(config: HostingConfig, siteId: string, localUrl: string, port: number, onStatus?: (status: string) => void) {
    const ssh = new SSHClient();
    const localSitesDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data');

    return new Promise((resolve) => {
      const handleError = (err: any) => {
        console.error('Clone logic error:', err);
        ssh.end();
        this.sftp.end().catch(() => { });
        resolve({ success: false, error: err.message });
      };

      ssh.on('error', handleError);

      ssh.on('ready', () => {
        onStatus?.(`[DEBUG] Connection established. Targeting: "${config.path}"`);
        if (!config.dbName || !config.dbUser || !config.dbPass) {
          return handleError(new Error('Database credentials are required for cloning.'));
        }

        const backupCmd = `cd "${config.path}" && zip -r -1 -q wpconnex_backup.zip . -x "wp-content/cache/*" "wpconnex_*" && mysqldump -h "${config.dbHost || 'localhost'}" -u "${config.dbUser}" -p'${config.dbPass}' "${config.dbName}" > wpconnex_db.sql`;

        ssh.exec(backupCmd, (err, stream) => {
          if (err) return handleError(err);

          stream.on('close', async (code: number) => {
            if (code !== 0) return handleError(new Error(`Remote backup failed with code ${code}`));

            try {
              onStatus?.('Archive created! Starting download...');
              await this.sftp.connect({
                host: config.host,
                port: config.port,
                username: config.user,
                password: config.pass,
                readyTimeout: 60000,
              });

              const cleanPathLocal = config.path.startsWith('/') ? config.path.substring(1) : config.path;
              if (!fs.existsSync(localSitesDir)) fs.mkdirSync(localSitesDir, { recursive: true });

              await this.sftp.fastGet(`${cleanPathLocal}/wpconnex_backup.zip`, path.join(localSitesDir, 'backup.zip'));
              await this.sftp.fastGet(`${cleanPathLocal}/wpconnex_db.sql`, path.join(localSitesDir, 'db.sql'));

              await this.sftp.delete(`${cleanPathLocal}/wpconnex_backup.zip`);
              await this.sftp.delete(`${cleanPathLocal}/wpconnex_db.sql`);
              await this.sftp.end();

              onStatus?.('Extracting local files...');
              await execAsync(`unzip -o -q "${path.join(localSitesDir, 'backup.zip')}" -d "${localSitesDir}"`);

              onStatus?.('Patching wp-config.php...');
              const wpConfigPath = path.join(localSitesDir, 'wp-config.php');
              if (fs.existsSync(wpConfigPath)) {
                let wpConfig = fs.readFileSync(wpConfigPath, 'utf-8');
                const patch = (key: string, value: string) => {
                  const regex = new RegExp(`define\\s*\\(\\s*(['"])${key}\\1\\s*,\\s*(['"]).*?\\2\\s*\\)`, 'gi');
                  wpConfig = wpConfig.replace(regex, `define('${key}', '${value}')`);
                };
                patch('DB_NAME', 'local');
                patch('DB_USER', 'local');
                patch('DB_PASSWORD', 'local');
                patch('DB_HOST', 'db');
                if (!wpConfig.includes('WP_HOME')) {
                  wpConfig = wpConfig.replace('/* That\'s all', `define('WP_HOME', 'http://${localUrl}');\ndefine('WP_SITEURL', 'http://${localUrl}');\n/* That's all`);
                }
                fs.writeFileSync(wpConfigPath, wpConfig);
              }

              onStatus?.('Importing database to Docker...');
              const siteDir = path.join(app.getPath('userData'), 'sites', siteId);
              const composeFile = path.join(siteDir, 'docker-compose.yml');
              await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" up -d db`);
              
              // Wait for MySQL
              let isReady = false;
              for (let i = 0; i < 30; i++) {
                try {
                  await execAsync(`docker exec ${siteId}-db mysqladmin ping -ulocal -plocal -h 127.0.0.1`);
                  isReady = true; break;
                } catch { await new Promise(r => setTimeout(r, 1000)); }
              }
              
              if (isReady) {
                await execAsync(`docker exec -i ${siteId}-db mysql -ulocal -plocal -h 127.0.0.1 local < "${path.join(localSitesDir, 'db.sql')}"`);
              }

              ssh.end();
              resolve({ success: true, message: 'Clone successful!' });
            } catch (error) { handleError(error); }
          });
        });
      }).connect({
        host: config.host,
        port: config.port,
        username: config.user,
        password: config.pass,
        readyTimeout: 60000,
      });
    });
  }

  async pushSite(config: HostingConfig, siteId: string, localPort: number, liveUrl: string, onStatus?: (status: string) => void) {
    const ssh = new SSHClient();
    const localSitesDir = path.join(app.getPath('userData'), 'sites', siteId, 'app_data');
    const tempDir = path.join(app.getPath('userData'), 'temp_deploy', siteId);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    return new Promise((resolve) => {
      const handleError = (err: any) => {
        console.error('Push logic error:', err);
        ssh.end();
        this.sftp.end().catch(() => { });
        resolve({ success: false, error: err.message });
      };

      ssh.on('error', handleError);

      ssh.on('ready', async () => {
        try {
          onStatus?.('Exporting local database...');
          const localSql = path.join(tempDir, 'local.sql');
          await execAsync(`docker exec ${siteId}-db mysqldump -ulocal -plocal -h 127.0.0.1 local > "${localSql}"`);

          onStatus?.(`Search & Replace: localhost:${localPort} -> ${liveUrl}`);
          let sqlContent = fs.readFileSync(localSql, 'utf-8');
          const localBase = `localhost:${localPort}`;
          const escapedLive = liveUrl.replace(/\/$/, '');
          sqlContent = sqlContent.split(`http://${localBase}`).join(escapedLive);
          sqlContent = sqlContent.split(`https://${localBase}`).join(escapedLive);
          sqlContent = sqlContent.split(localBase).join(escapedLive.replace(/^https?:\/\//, ''));
          fs.writeFileSync(localSql, sqlContent);

          onStatus?.('Zipping wp-content...');
          const localZip = path.join(tempDir, 'wp-content.zip');
          await execAsync(`cd "${localSitesDir}" && zip -r -1 -q "${localZip}" wp-content -x "wp-content/cache/*"`);

          onStatus?.('Connecting to remote via SFTP...');
          await this.sftp.connect({
            host: config.host,
            port: config.port,
            username: config.user,
            password: config.pass,
            readyTimeout: 60000,
          });

          const remotePath = config.path.replace(/\/$/, '');
          onStatus?.('Uploading files...');
          await this.sftp.put(localZip, `${remotePath}/wpconnex_push.zip`);
          await this.sftp.put(localSql, `${remotePath}/wpconnex_push.sql`);
          await this.sftp.end();

          onStatus?.('Extracting and Importing on remote server...');
          const remoteCmd = `cd "${remotePath}" && unzip -o -q wpconnex_push.zip && mysql -h "${config.dbHost || 'localhost'}" -u "${config.dbUser}" -p'${config.dbPass}' "${config.dbName}" < wpconnex_push.sql && rm wpconnex_push.zip wpconnex_push.sql`;

          ssh.exec(remoteCmd, (err, stream) => {
            if (err) return handleError(err);
            
            stream.on('close', (code: number) => {
              ssh.end();
              if (code === 0 || code === null) {
                resolve({ success: true, message: 'Deployment successful! Your site is now live.' });
              } else {
                resolve({ success: false, error: `Remote commands failed with code ${code}` });
              }
            });

            stream.on('data', (data: any) => console.log('REMOTE:', data.toString()));
            stream.stderr.on('data', (data: any) => console.error('REMOTE ERR:', data.toString()));
          });
        } catch (error) { handleError(error); }
      }).connect({
        host: config.host,
        port: config.port,
        username: config.user,
        password: config.pass,
        readyTimeout: 60000,
      });
    });
  }
}
