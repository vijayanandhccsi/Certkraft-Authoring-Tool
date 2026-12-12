import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

function getLanUrls(port) {
  const urls = [];
  const interfaces = networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) {
      continue;
    }
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        urls.push(`http://${entry.address}:${port}`);
      }
    }
  }
  return urls;
}

const port = 5173;
const lanUrls = getLanUrls(port);

console.log("Starting CertKraft Authoring Tool for LAN access...");
if (lanUrls.length > 0) {
  for (const url of lanUrls) {
    console.log(`  LAN URL: ${url}`);
  }
} else {
  console.log(`  LAN URL: run "hostname -I" and open http://<VM-IP>:${port}`);
}
console.log("  API stays bound to http://127.0.0.1:4000 (via /api proxy)");

const child = spawn("pnpm", ["dev"], {
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
