import { app as e } from "electron";
import t from "node:path";
import n from "node:fs";
import { exec as r } from "node:child_process";
import { promisify as i } from "node:util";
//#region electron/docker.ts
var a = i(r);
async function o(r, i, o) {
	let s = t.join(e.getPath("userData"), "sites", r), c = t.join(s, "docker-compose.yml");
	if (n.existsSync(s) || n.mkdirSync(s, { recursive: !0 }), !n.existsSync(c)) {
		let i = t.join(process.env.APP_ROOT, "templates", "docker-compose.yml"), a = n.readFileSync(i, "utf-8"), s = t.join(e.getPath("userData"), "sites.json"), l = JSON.parse(n.readFileSync(s, "utf-8")).find((e) => e.id === r)?.phpVersion || "8.2";
		a = a.replace(/\${SITE_ID}/g, r), a = a.replace(/\${PORT}/g, o.toString()), a = a.replace(/\${PHP_VERSION}/g, l), n.writeFileSync(c, a);
	}
	return i === "start" ? await a(`docker-compose -p "${r}" -f "${c}" up -d --remove-orphans`) : await a(`docker-compose -p "${r}" -f "${c}" stop`);
}
async function s(r) {
	let i = t.join(e.getPath("userData"), "sites", r), o = t.join(i, "docker-compose.yml");
	if (n.existsSync(o)) try {
		await a(`docker-compose -p "${r}" -f "${o}" down -v`);
	} catch (e) {
		console.error("Error during docker-compose down:", e);
	}
	n.existsSync(i) && n.rmSync(i, {
		recursive: !0,
		force: !0
	});
}
//#endregion
export { s as deleteSite, o as manageSite };
