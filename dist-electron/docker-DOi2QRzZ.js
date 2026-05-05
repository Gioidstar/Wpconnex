import { app } from "electron";
import path from "node:path";
import fs from "node:fs";
import { exec } from "node:child_process";
import { promisify } from "node:util";
//#region electron/docker.ts
var execAsync = promisify(exec);
async function manageSite(siteId, action, port) {
	const siteDir = path.join(app.getPath("userData"), "sites", siteId);
	const composeFile = path.join(siteDir, "docker-compose.yml");
	if (!fs.existsSync(siteDir)) fs.mkdirSync(siteDir, { recursive: true });
	if (!fs.existsSync(composeFile)) {
		const templatePath = path.join(process.env.APP_ROOT, "templates", "docker-compose.yml");
		let template = fs.readFileSync(templatePath, "utf-8");
		const SITES_FILE = path.join(app.getPath("userData"), "sites.json");
		const phpVersion = JSON.parse(fs.readFileSync(SITES_FILE, "utf-8")).find((s) => s.id === siteId)?.phpVersion || "8.2";
		template = template.replace(/\${SITE_ID}/g, siteId);
		template = template.replace(/\${PORT}/g, port.toString());
		template = template.replace(/\${PHP_VERSION}/g, phpVersion);
		fs.writeFileSync(composeFile, template);
	}
	if (action === "start") return await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" up -d --remove-orphans`);
	else return await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" stop`);
}
async function deleteSite(siteId) {
	const siteDir = path.join(app.getPath("userData"), "sites", siteId);
	const composeFile = path.join(siteDir, "docker-compose.yml");
	if (fs.existsSync(composeFile)) try {
		await execAsync(`docker-compose -p "${siteId}" -f "${composeFile}" down -v`);
	} catch (error) {
		console.error("Error during docker-compose down:", error);
	}
	if (fs.existsSync(siteDir)) fs.rmSync(siteDir, {
		recursive: true,
		force: true
	});
}
//#endregion
export { deleteSite, manageSite };
