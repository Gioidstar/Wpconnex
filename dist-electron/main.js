import { BrowserWindow as e, app as t, ipcMain as n, shell as r } from "electron";
import i from "node:path";
import a from "node:fs";
import o from "node:net";
import { exec as s } from "node:child_process";
import { promisify as c } from "node:util";
import { fileURLToPath as l } from "node:url";
import u from "ssh2-sftp-client";
import { Client as d } from "ssh2";
import f from "path";
import p from "fs";
import { exec as m } from "child_process";
import { promisify as h } from "util";
import g from "node-machine-id";
import _ from "node:os";
//#region electron/deployment.ts
var v = h(m), y = class {
	constructor() {
		this.sftp = new u();
	}
	async testConnection(e) {
		try {
			return await this.sftp.connect({
				host: e.host,
				port: e.port,
				username: e.user,
				password: e.pass,
				readyTimeout: 2e4
			}), await this.sftp.end(), { success: !0 };
		} catch (e) {
			return console.error("Test connection error:", e), {
				success: !1,
				error: `Connection failed: ${e.message}`
			};
		}
	}
	async cloneSite(e, n, r, i, a) {
		let o = new d(), s = f.join(t.getPath("userData"), "sites", n, "app_data");
		return new Promise((i) => {
			let c = (e) => {
				console.error("Clone logic error:", e), o.end(), this.sftp.end().catch(() => {}), i({
					success: !1,
					error: e.message
				});
			};
			o.on("error", c), o.on("ready", () => {
				if (a?.(`[DEBUG] Connection established. Targeting: "${e.path}"`), !e.dbName || !e.dbUser || !e.dbPass) return c(/* @__PURE__ */ Error("Database credentials are required for cloning."));
				let l = `cd "${e.path}" && zip -r -1 -q wpconnex_backup.zip . -x "wp-content/cache/*" "wpconnex_*" && mysqldump -h "${e.dbHost || "localhost"}" -u "${e.dbUser}" -p'${e.dbPass}' "${e.dbName}" > wpconnex_db.sql`;
				o.exec(l, (l, u) => {
					if (l) return c(l);
					u.on("close", async (l) => {
						if (l !== 0) return c(/* @__PURE__ */ Error(`Remote backup failed with code ${l}`));
						try {
							a?.("Archive created! Starting download..."), await this.sftp.connect({
								host: e.host,
								port: e.port,
								username: e.user,
								password: e.pass,
								readyTimeout: 6e4
							});
							let c = e.path.startsWith("/") ? e.path.substring(1) : e.path;
							p.existsSync(s) || p.mkdirSync(s, { recursive: !0 }), await this.sftp.fastGet(`${c}/wpconnex_backup.zip`, f.join(s, "backup.zip")), await this.sftp.fastGet(`${c}/wpconnex_db.sql`, f.join(s, "db.sql")), await this.sftp.delete(`${c}/wpconnex_backup.zip`), await this.sftp.delete(`${c}/wpconnex_db.sql`), await this.sftp.end(), a?.("Extracting local files..."), await v(`unzip -o -q "${f.join(s, "backup.zip")}" -d "${s}"`), a?.("Patching wp-config.php...");
							let l = f.join(s, "wp-config.php");
							if (p.existsSync(l)) {
								let e = p.readFileSync(l, "utf-8"), t = (t, n) => {
									let r = RegExp(`define\\s*\\(\\s*(['"])${t}\\1\\s*,\\s*(['"]).*?\\2\\s*\\)`, "gi");
									e = e.replace(r, `define('${t}', '${n}')`);
								};
								t("DB_NAME", "local"), t("DB_USER", "local"), t("DB_PASSWORD", "local"), t("DB_HOST", "db"), e.includes("WP_HOME") || (e = e.replace("/* That's all", `define('WP_HOME', 'http://${r}');\ndefine('WP_SITEURL', 'http://${r}');\n/* That's all`)), p.writeFileSync(l, e);
							}
							a?.("Importing database to Docker...");
							let u = f.join(t.getPath("userData"), "sites", n);
							await v(`docker-compose -p "${n}" -f "${f.join(u, "docker-compose.yml")}" up -d db`);
							let d = !1;
							for (let e = 0; e < 30; e++) try {
								await v(`docker exec ${n}-db mysqladmin ping -ulocal -plocal -h 127.0.0.1`), d = !0;
								break;
							} catch {
								await new Promise((e) => setTimeout(e, 1e3));
							}
							d && await v(`docker exec -i ${n}-db mysql -ulocal -plocal -h 127.0.0.1 local < "${f.join(s, "db.sql")}"`), o.end(), i({
								success: !0,
								message: "Clone successful!"
							});
						} catch (e) {
							c(e);
						}
					});
				});
			}).connect({
				host: e.host,
				port: e.port,
				username: e.user,
				password: e.pass,
				readyTimeout: 6e4
			});
		});
	}
	async pushSite(e, n, r, i, a) {
		let o = new d(), s = f.join(t.getPath("userData"), "sites", n, "app_data"), c = f.join(t.getPath("userData"), "temp_deploy", n);
		return p.existsSync(c) || p.mkdirSync(c, { recursive: !0 }), new Promise((t) => {
			let l = (e) => {
				console.error("Push logic error:", e), o.end(), this.sftp.end().catch(() => {}), t({
					success: !1,
					error: e.message
				});
			};
			o.on("error", l), o.on("ready", async () => {
				try {
					a?.("Exporting local database...");
					let u = f.join(c, "local.sql");
					await v(`docker exec ${n}-db mysqldump -ulocal -plocal -h 127.0.0.1 local > "${u}"`), a?.(`Search & Replace: localhost:${r} -> ${i}`);
					let d = p.readFileSync(u, "utf-8"), m = `localhost:${r}`, h = i.replace(/\/$/, "");
					d = d.split(`http://${m}`).join(h), d = d.split(`https://${m}`).join(h), d = d.split(m).join(h.replace(/^https?:\/\//, "")), p.writeFileSync(u, d), a?.("Zipping wp-content...");
					let g = f.join(c, "wp-content.zip");
					await v(`cd "${s}" && zip -r -1 -q "${g}" wp-content -x "wp-content/cache/*"`), a?.("Connecting to remote via SFTP..."), await this.sftp.connect({
						host: e.host,
						port: e.port,
						username: e.user,
						password: e.pass,
						readyTimeout: 6e4
					});
					let _ = e.path.replace(/\/$/, "");
					a?.("Uploading files..."), await this.sftp.put(g, `${_}/wpconnex_push.zip`), await this.sftp.put(u, `${_}/wpconnex_push.sql`), await this.sftp.end(), a?.("Extracting and Importing on remote server...");
					let y = `cd "${_}" && unzip -o -q wpconnex_push.zip && mysql -h "${e.dbHost || "localhost"}" -u "${e.dbUser}" -p'${e.dbPass}' "${e.dbName}" < wpconnex_push.sql && rm wpconnex_push.zip wpconnex_push.sql`;
					o.exec(y, (e, n) => {
						if (e) return l(e);
						n.on("close", (e) => {
							o.end(), t(e === 0 || e === null ? {
								success: !0,
								message: "Deployment successful! Your site is now live."
							} : {
								success: !1,
								error: `Remote commands failed with code ${e}`
							});
						}), n.on("data", (e) => console.log("REMOTE:", e.toString())), n.stderr.on("data", (e) => console.error("REMOTE ERR:", e.toString()));
					});
				} catch (e) {
					l(e);
				}
			}).connect({
				host: e.host,
				port: e.port,
				username: e.user,
				password: e.pass,
				readyTimeout: 6e4
			});
		});
	}
}, { machineIdSync: b } = g;
if (process.platform === "darwin") {
	let e = process.env.HOME || `/Users/${process.env.USER}`;
	process.env.PATH = `${process.env.PATH || ""}:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin:${e}/.docker/bin`;
}
var x = new y(), S = c(s);
n.handle("open-external", (e, t) => {
	r.openExternal(t);
}), n.handle("open-site-folder", (e, n) => {
	let o = i.join(t.getPath("userData"), "sites", n, "app_data");
	a.existsSync(o) && r.openPath(o);
}), n.handle("open-site-shell", (e, n) => {
	let o = i.join(t.getPath("userData"), "sites", n, "app_data");
	a.existsSync(o) && (process.platform === "darwin" ? s(`open -a Terminal "${o}"`) : r.openPath(o));
}), n.handle("open-in-vscode", (e, n) => {
	let r = i.join(t.getPath("userData"), "sites", n, "app_data");
	a.existsSync(r) && s(`code "${r}"`);
}), n.handle("check-port", async (e, t) => new Promise((e) => {
	let n = new o.Socket(), r = () => {
		n.destroy(), e(!1);
	};
	n.setTimeout(500), n.once("error", r), n.once("timeout", r), n.connect(t, "127.0.0.1", () => {
		n.end(), e(!0);
	});
}));
var C = i.dirname(l(import.meta.url)), w = i.join(t.getPath("userData"), "sites.json");
function T() {
	return a.existsSync(w) ? JSON.parse(a.readFileSync(w, "utf-8")) : [];
}
function E(e) {
	a.writeFileSync(w, JSON.stringify(e, null, 2));
}
var D = i.join(C, ".."), O = process.env.VITE_DEV_SERVER_URL, k = i.join(D, "dist");
process.env.VITE_PUBLIC = O ? i.join(D, "public") : k, process.env.APP_ROOT = D;
var A;
n.handle("get-sites", () => T()), n.handle("save-sites", (e, t) => E(t));
var j = i.join(t.getPath("userData"), "license.json");
function M() {
	return a.existsSync(j) ? JSON.parse(a.readFileSync(j, "utf-8")) : {
		key: "",
		isPro: !1
	};
}
function N(e) {
	a.writeFileSync(j, JSON.stringify(e, null, 2));
}
n.handle("get-license", () => M()), n.handle("verify-license", async (e, t) => {
	try {
		let e = await fetch("https://anakinformatika.com/api/v1/validate-license", {
			method: "POST",
			body: JSON.stringify({
				license_key: t,
				hardware_id: b(),
				device_name: _.hostname()
			}),
			headers: { "Content-Type": "application/json" }
		});
		if (e.ok) {
			let n = await e.json();
			return n.success ? (N({
				key: t,
				isPro: !0,
				customer: n.customer || "Pro User"
			}), {
				success: !0,
				...n
			}) : {
				success: !1,
				message: n.message || "Kode lisensi tidak valid atau telah dihapus."
			};
		}
	} catch (e) {
		console.error("License API Error:", e);
	}
	return {
		success: !1,
		message: "Gagal memverifikasi lisensi. Pastikan koneksi internet stabil."
	};
}), n.handle("toggle-site-status", async (e, t, n, r) => {
	try {
		let { manageSite: e } = await import("./docker-D6v3__cA.js");
		return await e(t, n, r), E(T().map((e) => e.id === t ? {
			...e,
			status: n === "start" ? "running" : "stopped"
		} : e)), { success: !0 };
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("delete-site", async (e, t) => {
	try {
		let { deleteSite: e } = await import("./docker-D6v3__cA.js");
		return await e(t), E(T().filter((e) => e.id !== t)), { success: !0 };
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("setup-auto-login", async (e, n, r) => {
	try {
		let e = i.join(t.getPath("userData"), "sites", n, "app_data"), o = i.join(e, "wp-content", "mu-plugins"), s = i.join(o, "wpconnex-autologin.php");
		return r ? (a.existsSync(o) || a.mkdirSync(o, { recursive: !0 }), a.writeFileSync(s, "<?php\nadd_action('init', function() {\n    if (isset($_GET['wpconnex_login']) && $_GET['wpconnex_login'] === 'true') {\n        $user = get_user_by('login', isset($_GET['wpconnex_user']) ? $_GET['wpconnex_user'] : 'admin');\n        if ($user) {\n            wp_set_current_user($user->ID, $user->user_login);\n            wp_set_auth_cookie($user->ID);\n            wp_redirect(admin_url());\n            exit;\n        }\n    }\n});")) : a.existsSync(s) && a.unlinkSync(s), { success: !0 };
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("get-wp-version", async (e, t) => {
	try {
		let { stdout: e } = await S(`docker exec ${t}-wordpress php -d display_errors=Off -r "include 'wp-includes/version.php'; echo '___WPVER___' . \\$wp_version . '___WPVER___';" 2>/dev/null`), n = e.match(/___WPVER___(.*?)___WPVER___/);
		return {
			success: !0,
			version: n ? n[1] : "unknown"
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("setup-xdebug", async (e, n, r) => {
	try {
		let e = i.join(t.getPath("userData"), "sites", n), o = i.join(e, "php_conf"), s = i.join(o, "xdebug.ini"), c = i.join(o, "disable-xdebug.ini");
		if (a.existsSync(c) && a.unlinkSync(c), r) {
			a.existsSync(o) || a.mkdirSync(o, { recursive: !0 });
			try {
				await S(`docker exec ${n}-wordpress php -m | grep -i xdebug`);
			} catch {
				return {
					success: !1,
					error: "Xdebug not installed."
				};
			}
			a.writeFileSync(s, "zend_extension=xdebug\nxdebug.mode=debug\nxdebug.client_port=9003\nxdebug.client_host=host.docker.internal");
		} else a.existsSync(s) && a.unlinkSync(s), a.existsSync(o) || a.mkdirSync(o, { recursive: !0 }), a.writeFileSync(c, "; disabled\n");
		return { success: !0 };
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("get-php-version", async (e, t) => {
	try {
		let { stdout: e } = await S(`docker exec ${t}-wordpress php -d display_errors=Off -r "echo '___PHPVER___' . PHP_VERSION . '___PHPVER___';" 2>/dev/null`), n = e.match(/___PHPVER___(\d+\.\d+).*?___PHPVER___/);
		return {
			success: !0,
			version: n ? n[1] : "unknown"
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("test-connection", async (e, t) => x.testConnection(t)), n.handle("clone-site", async (e, t, n, r, i) => x.cloneSite(t, n, r, i, (t) => e.sender.send("clone-status", t))), n.handle("push-site", async (e, t, n, r, i) => x.pushSite(t, n, r, i, (t) => e.sender.send("clone-status", t))), n.handle("nuclear-repair", async (e, n) => {
	try {
		let e = i.join(t.getPath("userData"), "sites", n), r = i.join(e, "app_data"), o = i.join(e, "php_conf"), s = T().find((e) => e.id === n), c = s?.port ? `localhost:${s.port}` : s?.url || "localhost", l = "wp_", u = await P(n);
		try {
			let { stdout: e } = await S(`docker exec ${n}-db mysql ${u} -h 127.0.0.1 local -e "SHOW TABLES LIKE '%_options';" -N`);
			e.trim() && (l = e.trim().split("\n")[0].trim().replace("options", ""));
		} catch {
			console.log("Prefix detection error");
		}
		try {
			await S(`docker exec ${n}-db mysql ${u} -h 127.0.0.1 local -e "${`UPDATE ${l}options SET option_value = 'http://${c}' WHERE option_name IN ('siteurl', 'home');`}"`);
		} catch {
			console.log("Update URL error");
		}
		for (let e of [
			"wp-content/db.php",
			"wp-content/db-error.php",
			"wp-content/advanced-cache.php",
			"wp-content/object-cache.php"
		]) {
			let t = i.join(r, e);
			a.existsSync(t) && a.unlinkSync(t);
		}
		for (let e of [
			"wp-content/cache",
			"wp-content/uploads/cache",
			"wp-content/uploads/et_temp"
		]) {
			let t = i.join(r, e);
			a.existsSync(t) && a.rmSync(t, {
				recursive: !0,
				force: !0
			});
		}
		let d = i.join(r, "wp-config.php"), f = `<?php
define( 'DB_NAME', 'local' );
define( 'DB_USER', 'local' );
define( 'DB_PASSWORD', 'local' );
define( 'DB_HOST', 'db' );
define( 'DB_CHARSET', 'utf8' );
$table_prefix = '${l}';
define( 'WP_MEMORY_LIMIT', '512M' );
define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );
define( 'WP_HOME', 'http://${c}' );
define( 'WP_SITEURL', 'http://${c}' );
if ( ! defined( 'ABSPATH' ) ) define( 'ABSPATH', __DIR__ . '/' );
require_once ABSPATH . 'wp-settings.php';
`;
		return a.writeFileSync(d, f), a.existsSync(o) || a.mkdirSync(o, { recursive: !0 }), a.writeFileSync(i.join(o, "docker-php-ext-mysqli.ini"), "extension=mysqli\n"), a.writeFileSync(i.join(o, "memory.ini"), "memory_limit = 512M\nupload_max_filesize = 128M\npost_max_size = 128M\n"), {
			success: !0,
			message: `Repair Success! Prefix: ${l}. Memory: 512MB.`
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("toggle-safe-mode", async (e, n, r) => {
	try {
		let e = i.join(t.getPath("userData"), "sites", n, "app_data", "wp-content", "plugins"), o = e + "_bkp";
		return r ? (a.existsSync(e) && a.renameSync(e, o), {
			success: !0,
			message: "Safe Mode ON."
		}) : (a.existsSync(o) && a.renameSync(o, e), {
			success: !0,
			message: "Safe Mode OFF."
		});
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("read-debug-log", async (e, n) => {
	try {
		let e = i.join(t.getPath("userData"), "sites", n, "app_data", "wp-content", "debug.log");
		return a.existsSync(e) ? {
			success: !0,
			content: a.readFileSync(e, "utf8").split("\n").slice(-100).join("\n")
		} : {
			success: !1,
			error: "Log not found."
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("wp-diagnostics", async (e, n) => {
	let r = {}, o = i.join(t.getPath("userData"), "sites", n, "app_data");
	r["wp-config.php"] = a.existsSync(i.join(o, "wp-config.php")) ? "✅ EXISTS" : "❌ MISSING";
	try {
		let { stdout: e } = await S(`docker exec ${n}-wordpress php -m 2>/dev/null`);
		r["PHP mysqli"] = e.includes("mysqli") ? "✅ LOADED" : "❌ MISSING";
	} catch {
		r.PHP = "⚠️ Offline";
	}
	return {
		success: !0,
		results: r
	};
});
async function P(e) {
	try {
		return await S(`docker exec ${e}-db mysqladmin ping -ulocal -plocal -h 127.0.0.1 2>/dev/null`), "-ulocal -plocal";
	} catch {
		return "-uroot -proot";
	}
}
n.handle("db-query", async (e, t, n) => {
	try {
		let { stdout: e, stderr: r } = await S(`docker exec ${t}-db mysql ${await P(t)} -h 127.0.0.1 local -e "${n.replace(/"/g, "\\\"")}" 2>&1`);
		return {
			success: !0,
			output: e || r
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("db-list-tables", async (e, t) => {
	try {
		let { stdout: e } = await S(`docker exec ${t}-db mysql ${await P(t)} -h 127.0.0.1 local -e "SHOW TABLES;" 2>/dev/null`);
		return {
			success: !0,
			tables: e.split("\n").filter((e) => e && !e.startsWith("Tables_in_"))
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
}), n.handle("db-export", async (e, n) => {
	try {
		let e = await P(n), r = i.join(t.getPath("userData"), "sites", n, `db-export-${Date.now()}.sql`);
		return await S(`docker exec ${n}-db mysqldump ${e} -h 127.0.0.1 local > "${r}" 2>/dev/null`), {
			success: !0,
			path: r
		};
	} catch (e) {
		return {
			success: !1,
			error: e.message
		};
	}
});
function F() {
	let n = process.env.VITE_PUBLIC ? i.join(process.env.VITE_PUBLIC, "wpconnex_app_icon.png") : void 0;
	try {
		process.platform === "darwin" && !t.isPackaged && n && t.dock && t.dock.setIcon(n);
	} catch (e) {
		console.log("Failed to load dock icon:", e);
	}
	let r = {
		webPreferences: { preload: i.join(C, "preload.mjs") },
		width: 1100,
		height: 800,
		titleBarStyle: "hiddenInset",
		backgroundColor: "#0f172a"
	};
	try {
		A = new e({
			...r,
			icon: n
		});
	} catch (t) {
		console.log("Failed to load window icon:", t), A = new e(r);
	}
	O ? A.loadURL(O) : A.loadFile(i.join(k, "index.html"));
}
t.on("window-all-closed", () => {
	process.platform !== "darwin" && t.quit(), A = null;
}), t.on("activate", () => {
	e.getAllWindows().length === 0 && F();
}), t.whenReady().then(async () => {
	let e = M();
	if (e.isPro && e.key && e.key !== "PRO-TEST") try {
		let t = await fetch("https://anakinformatika.com/api/v1/validate-license", {
			method: "POST",
			body: JSON.stringify({
				license_key: e.key,
				hardware_id: b(),
				device_name: _.hostname()
			}),
			headers: { "Content-Type": "application/json" }
		});
		t.ok && ((await t.json()).success || (N({
			key: "",
			isPro: !1,
			customer: ""
		}), console.log("License revoked by server (Expired/Deleted)")));
	} catch {
		console.log("Failed to check license on startup, keeping current status.");
	}
	F();
});
//#endregion
