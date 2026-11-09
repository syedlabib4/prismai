const { spawn, execFileSync } = require("child_process"),
  path = require("path"),
  fs = require("fs");
const root = path.resolve(__dirname, "..");
execFileSync(process.execPath, [path.join(__dirname, "prepare-web.cjs")], {
  stdio: "inherit",
});
const python =
  process.platform === "win32"
    ? path.join(root, ".venv/Scripts/python.exe")
    : path.join(root, ".venv/bin/python");
if (!fs.existsSync(python))
  throw Error("Create .venv and install apps/api/requirements.txt first.");
const port = process.env.PORT || "4183",
  apiPort = process.env.API_PORT || "8002",
  apiEnv = { ...process.env, APP_ORIGIN: "http://127.0.0.1:" + port };
const azureGatewayFile = path.join(root, "infrastructure/os-gateway/.env.azure");
const gatewayFile = fs.existsSync(azureGatewayFile)
  ? azureGatewayFile
  : path.join(root, "infrastructure/os-gateway/.env.laptop");
if (fs.existsSync(gatewayFile)) {
  const config = require("node:util").parseEnv(
    fs.readFileSync(gatewayFile, "utf8"),
  );
  apiEnv.OS_GATEWAY_TOKEN = apiEnv.OS_GATEWAY_TOKEN || config.OS_GATEWAY_TOKEN;
  apiEnv.OS_GATEWAY_URL = apiEnv.OS_GATEWAY_URL || config.PUBLIC_ORIGIN;
}
const backend = spawn(
  python,
  [
    "-m",
    "uvicorn",
    "main:app",
    "--app-dir",
    "apps/api",
    "--host",
    "127.0.0.1",
    "--port",
    apiPort,
  ],
  { cwd: root, stdio: "inherit", env: apiEnv },
);
const frontend = spawn(
  process.execPath,
  [
    path.join(root, "node_modules/next/dist/bin/next"),
    "dev",
    "apps/web",
    "-H",
    "127.0.0.1",
    "-p",
    port,
  ],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, PRISM_BACKEND_URL: "http://127.0.0.1:" + apiPort },
  },
);
let stopping = false;
function kill(child) {
  if (!child.pid) return;
  if (process.platform === "win32")
    spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
  else child.kill();
}
function stop() {
  if (stopping) return;
  stopping = true;
  kill(backend);
  kill(frontend);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
backend.on("exit", (code) => {
  if (code) stop();
});
frontend.on("exit", stop);
