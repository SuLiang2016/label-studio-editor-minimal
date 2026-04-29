const { spawn } = require("node:child_process");

const isWindows = process.platform === "win32";
const npmCommand = isWindows ? "npm.cmd" : "npm";

function start(name, command, args) {
  const child = spawn(command, args, {
    stdio: "inherit",
    shell: false,
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`${name} stopped by ${signal}`);
    } else if (code !== 0) {
      console.error(`${name} exited with code ${code}`);
      stopAll();
    }
  });

  return child;
}

const children = [
  start("api", "node", ["server/server.js"]),
  start("web", npmCommand, ["run", "dev:web"]),
];

function stopAll() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

process.on("SIGINT", () => {
  stopAll();
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopAll();
  process.exit(0);
});
