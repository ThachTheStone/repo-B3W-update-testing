import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const project = ["../backend", "../be/backend"]
  .map(root => resolve(frontend, root, "SelfStorageSystem/SelfStorageSystem.csproj"))
  .find(existsSync);
if (!project) {
  console.error("Backend project not found. Use a full GoBox checkout (frontend/backend or fe/be/backend).");
  process.exit(1);
}
// HTTP-only local launch; never install/trust certificates or depend on a developer's home path.
const child = spawn("dotnet", ["run", "--project", project, "--no-launch-profile", "--urls", "http://localhost:51283", ...process.argv.slice(2)], { stdio: "inherit", cwd: dirname(project) });
child.on("error", error => { console.error(error.message); process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 1; });
