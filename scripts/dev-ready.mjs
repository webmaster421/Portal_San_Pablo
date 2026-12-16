import { spawn, spawnSync } from "node:child_process";

const isWin = process.platform === "win32";
const pnpm = "pnpm";

const API_HEALTH_URL = process.env.API_HEALTH_URL || "http://localhost:3003/api/v1/health";
const CMS_HEALTH_URL = process.env.CMS_HEALTH_URL || "http://localhost:3001/api/health";
const POLL_INTERVAL_MS = Number(process.env.READINESS_POLL_INTERVAL_MS || 2000);
const TIMEOUT_MS = Number(process.env.READINESS_TIMEOUT_MS || 180000);
const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS || 8000);

const children = new Map(); // pid -> { name, child }
let shuttingDown = false;
let shutdownPromise = null;

function log(msg) {
  console.log(`[dev:ready] ${msg}`);
}

function killTree(pid, name) {
  if (!pid || !Number.isFinite(pid)) return;
  try {
    if (isWin) {
      // /T kills child processes; /F forces. Scoped to this PID tree only.
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } else {
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        process.kill(pid, "SIGTERM");
      }
    }
  } catch {
    // best effort; process may already be gone
  }
  log(`Sent termination to ${name} tree (pid=${pid}).`);
}

function forceKillTree(pid, name) {
  if (!pid || !Number.isFinite(pid)) return;
  try {
    if (isWin) {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } else {
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        try { process.kill(pid, "SIGKILL"); } catch {}
      }
    }
  } catch {
    // ignore
  }
}

async function waitForChildrenExit(timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const alive = [...children.entries()].filter(([, v]) => v.child.exitCode === null && v.child.signalCode === null);
    if (alive.length === 0) return true;
    await sleep(250);
  }
  return false;
}

async function shutdown(exitCode = 0, reason = "shutdown") {
  if (shutdownPromise) return shutdownPromise;
  shuttingDown = true;
  shutdownPromise = (async () => {
    log(`Shutting down (${reason})...`);
    const snapshot = [...children.values()];
    for (const { child, name } of snapshot) {
      if (child.exitCode === null && child.signalCode === null) {
        killTree(child.pid, name);
      }
    }

    const exited = await waitForChildrenExit(SHUTDOWN_TIMEOUT_MS);
    if (!exited) {
      log("Some child processes did not exit in time; forcing termination of owned process trees.");
      for (const { child, name } of snapshot) {
        if (child.exitCode === null && child.signalCode === null) {
          forceKillTree(child.pid, name);
        }
      }
      await waitForChildrenExit(2000);
    }

    // Final check
    const stillAlive = [...children.values()].filter(({ child }) => child.exitCode === null && child.signalCode === null);
    if (stillAlive.length > 0) {
      log(`Warning: ${stillAlive.length} process(es) may still be running: ${stillAlive.map((p) => `${p.name}:${p.child.pid}`).join(", ")}`);
    } else {
      log("All owned child processes exited.");
    }

    process.exit(exitCode);
  })();
  return shutdownPromise;
}

function spawnPnpm(args, name) {
  const child = spawn(pnpm, args, {
    stdio: "inherit",
    env: process.env,
    shell: isWin,
    windowsHide: false,
  });
  children.set(child.pid, { name, child });

  child.on("exit", (code, signal) => {
    // keep record for status, but mark as exited by nature of exitCode/signalCode
    log(`${name} exited (code=${code ?? ""} signal=${signal ?? ""} pid=${child.pid ?? ""}).`);
    if (shuttingDown) return;
    if (name === "web") {
      void shutdown(code ?? 0, "web exited");
    } else {
      log(`${name} exited unexpectedly. Orchestrator will keep running; restart the service manually or rerun dev:ready.`);
    }
  });

  child.on("error", (err) => {
    log(`Failed to start ${name}: ${err.message}`);
    if (!shuttingDown && name !== "web") {
      log(`${name} could not be started.`);
    }
  });

  return child;
}

process.on("SIGINT", () => { void shutdown(0, "SIGINT"); });
process.on("SIGTERM", () => { void shutdown(0, "SIGTERM"); });
if (isWin) {
  process.on("SIGBREAK", () => { void shutdown(0, "SIGBREAK"); });
}
process.on("uncaughtException", (err) => {
  console.error(`[dev:ready] Uncaught exception: ${err.message}`);
  void shutdown(1, "uncaughtException");
});
process.on("unhandledRejection", (reason) => {
  console.error(`[dev:ready] Unhandled rejection: ${String(reason)}`);
  void shutdown(1, "unhandledRejection");
});

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function isHealthy(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForHealthy(name, url) {
  const start = Date.now();
  log(`Waiting for ${name} readiness: ${url}`);
  while (Date.now() - start < TIMEOUT_MS) {
    if (shuttingDown) return false;
    if (await isHealthy(url)) {
      log(`${name} is ready.`);
      return true;
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`Timeout waiting for ${name} readiness at ${url} (${TIMEOUT_MS}ms)`);
}

async function maybeStartPostgres() {
  return new Promise((resolve) => {
    const child = spawn("docker", ["compose", "up", "-d", "postgres"], {
      stdio: "inherit",
      shell: false,
      windowsHide: false,
    });
    child.on("error", () => {
      log("Docker not available; assuming PostgreSQL is already running.");
      resolve();
    });
    child.on("exit", (code) => {
      if (code === 0) log("PostgreSQL (docker compose) started or already running.");
      else log(`docker compose up -d postgres exited with code ${code}; assuming PostgreSQL is managed externally.`);
      resolve();
    });
  });
}

async function main() {
  log("Starting development services with readiness checks (P0-01).");
  log("Individual services remain available via pnpm --filter @portal/api dev / @portal/cms dev / @portal/web dev");

  await maybeStartPostgres();
  if (shuttingDown) return;

  log("Starting API and CMS...");
  spawnPnpm(["--filter", "@portal/api", "dev"], "api");
  spawnPnpm(["--filter", "@portal/cms", "dev"], "cms");

  const [apiReady, cmsReady] = await Promise.all([
    waitForHealthy("API", API_HEALTH_URL),
    waitForHealthy("CMS", CMS_HEALTH_URL),
  ]);
  if (shuttingDown || !apiReady || !cmsReady) return;

  log("API and CMS are ready. Starting web...");
  spawnPnpm(["--filter", "@portal/web", "dev"], "web");
}

main().catch((err) => {
  console.error(`[dev:ready] ${err.message}`);
  void shutdown(1, "startup error");
});
