const { spawnSync } = require("child_process"),
  path = require("path");
const python = path.resolve(
  __dirname,
  "..",
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const result = spawnSync(python, ["-m", "pytest", "apps/api/tests", "-q"], {
  cwd: path.resolve(__dirname, ".."),
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
