import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';

const execAsync = promisify(exec);

export async function manageSite(siteId: string, action: 'start' | 'stop', port: number) {
  const siteDir = path.join(app.getPath('userData'), 'sites', siteId);
  const composeFile = path.join(siteDir, 'docker-compose.yml');

  if (!fs.existsSync(siteDir)) {
    fs.mkdirSync(siteDir, { recursive: true });
  }

  // Always ensure compose file exists and matches current config
  if (action === 'start') {
    const templatePath = path.join(process.env.APP_ROOT!, 'templates', 'docker-compose.yml');
    let template = fs.readFileSync(templatePath, 'utf-8');
    
    // Find site PHP version from sites.json
    const SITES_FILE = path.join(app.getPath('userData'), 'sites.json');
    const sites = JSON.parse(fs.readFileSync(SITES_FILE, 'utf-8'));
    const site = sites.find((s: any) => s.id === siteId);
    const phpVersion = site?.phpVersion || '8.2';

    template = template.replace(/\${SITE_ID}/g, siteId);
    template = template.replace(/\${PORT}/g, port.toString());
    template = template.replace(/\${PHP_VERSION}/g, phpVersion);
    fs.writeFileSync(composeFile, template);
  }

  if (action === 'start') {
    return await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" up -d --remove-orphans`);
  } else {
    return await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" stop`);
  }
}

export async function deleteSite(siteId: string) {
  const siteDir = path.join(app.getPath('userData'), 'sites', siteId);
  const composeFile = path.join(siteDir, 'docker-compose.yml');

  if (fs.existsSync(composeFile)) {
    try {
      // Stop and remove containers and volumes
      await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" down -v`);
    } catch (error) {
      console.error('Error during docker-compose down:', error);
    }
  }

  if (fs.existsSync(siteDir)) {
    fs.rmSync(siteDir, { recursive: true, force: true });
  }
}
