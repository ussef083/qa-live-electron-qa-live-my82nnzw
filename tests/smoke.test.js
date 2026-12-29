"use strict";
const fs = require("node:fs"); const path = require("node:path");
for (const f of ["main.js", "preload.js", "desktop-server.js"]) new Function(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
console.log("smoke ok");
