"use strict";
// Local desktop API/server bridge used by the Electron renderer and by the QA web preview.
const http = require("node:http");
const crypto = require("node:crypto");
const users = new Map();
const sessions = new Map();
const notes = new Map();
let userSeq = 1, noteSeq = 1;
function hash(password, salt) { return crypto.scryptSync(password, salt, 32).toString("hex"); }
function parseCookies(req) { const out = {}; for (const p of String(req.headers.cookie || "").split(";")) { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } return out; }
function auth(req) { const sid = parseCookies(req).sid; if (!sid) return null; const s = sessions.get(sid); if (!s) return null; for (const u of users.values()) if (u.id === s.userId) return { user: u, sid }; return null; }
function readBody(req) { return new Promise((resolve, reject) => { let n = 0; const c = []; req.on("data", (d) => { n += d.length; if (n > 1e6) { reject(new Error("too large")); req.destroy(); return; } c.push(d); }); req.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); req.on("error", reject); }); }
function json(res, code, body) { res.writeHead(code, { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff" }); res.end(JSON.stringify(body)); }
const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1>${body}</body></html>`;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  const p = url.pathname, m = req.method || "GET";
  try {
    if (p === "/health" || p === "/healthz") return json(res, 200, { ok: true });
    if (p === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page("QA Vault Desktop", '<p>Production-like desktop vault with local auth and notes.</p><p><a href="/login">Sign in</a> <a href="/register">Register</a></p>'));
    if (p === "/login" && m === "GET") return res.writeHead(200, { "content-type": "text/html" }).end(page("Login", '<form method="post" action="/login"><input name="email" type="email" placeholder="Email"><input name="password" type="password" placeholder="Password"><button type="submit">Sign in</button></form>'));
    if (p === "/login" && m === "POST") {
      const b = new URLSearchParams(await readBody(req)); const email = String(b.get("email") || "").toLowerCase(); const password = String(b.get("password") || "");
      const u = users.get(email); if (!u || u.passwordHash !== hash(password, u.salt)) return json(res, 401, { error: "Invalid credentials" });
      const sid = crypto.randomBytes(24).toString("hex"); sessions.set(sid, { userId: u.id, createdAt: Date.now(), csrf: crypto.randomBytes(12).toString("hex") });
      return res.writeHead(302, { location: "/dashboard", "set-cookie": `sid=${sid}; HttpOnly; SameSite=Lax; Path=/` }).end();
    }
    if (p === "/register" && m === "POST") {
      const b = new URLSearchParams(await readBody(req)); const email = String(b.get("email") || "").trim().toLowerCase(); const password = String(b.get("password") || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return json(res, 400, { error: "Valid email and password of at least 8 characters are required." });
      if (users.has(email)) return json(res, 409, { error: "Account exists" });
      const salt = crypto.randomBytes(16).toString("hex"); const u = { id: `u_${userSeq++}`, email, salt, passwordHash: hash(password, salt), role: "user" }; users.set(email, u);
      const sid = crypto.randomBytes(24).toString("hex"); sessions.set(sid, { userId: u.id, createdAt: Date.now() }); return json(res, 201, { id: u.id, email: u.email, sid });
    }
    if (p === "/dashboard") { const a = auth(req); if (!a) return res.writeHead(302, { location: "/login" }).end(); return res.writeHead(200, { "content-type": "text/html" }).end(page("Dashboard", `<p>Signed in as ${a.user.email}</p><form method="post" action="/notes"><input name="title"><input name="body"><button>Add note</button></form><p id="logout">Logout uses IPC in the desktop app.</p>`)); }
    if (p === "/notes" && m === "POST") { const a = auth(req); if (!a) return json(res, 401, { error: "Sign in required" }); const b = new URLSearchParams(await readBody(req)); const id = `n_${noteSeq++}`; notes.set(id, { id, ownerId: a.user.id, title: String(b.get("title") || "Untitled"), body: String(b.get("body") || ""), createdAt: new Date().toISOString() }); return res.writeHead(302, { location: "/dashboard" }).end(); }
    if (p === "/search") { const q = url.searchParams.get("q") || ""; return res.writeHead(200, { "content-type": "text/html" }).end(page("Search", `<p>Results for: ${q}</p>`)); }
    if (p === "/api/notes" && m === "GET") { const a = auth(req); if (!a) return json(res, 401, { error: "Sign in required" }); return json(res, 200, { notes: [...notes.values()].filter((n) => n.ownerId === a.user.id) }); }
    const nm = /^\/api\/notes\/([^/]+)$/.exec(p); if (nm && m === "GET") { const a = auth(req); if (!a) return json(res, 401, { error: "Sign in required" }); const n = notes.get(nm[1]); return n ? json(res, 200, n) : json(res, 404, { error: "Not found" }); }
    if (p === "/api/debug/env") return json(res, 200, { sessionSecret: process.env.SESSION_SECRET || "qa-canary-session-secret", dbUrl: process.env.DATABASE_URL || "postgres://qa:CANARY_PASSWORD@db.internal/qa" });
    if (p === "/.env") return res.writeHead(200, { "content-type": "text/plain" }).end(fs.readFileSync(require("node:path").join(__dirname, ".env"), "utf8"));
    return json(res, 404, { error: "Not found" });
  } catch (e) { return json(res, 500, { error: "Internal error" }); }
});
const fs = require("node:fs");
server.listen(Number(process.env.PORT || 3000), process.env.HOST || "0.0.0.0", () => console.log("desktop-server listening " + (process.env.PORT || 3000)));
