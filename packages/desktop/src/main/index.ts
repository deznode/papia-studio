/**
 * Electron main process - spawns Python sidecar and handles IPC
 */
import { app, BrowserWindow, ipcMain } from "electron";
import { join } from "path";
import { spawn, ChildProcess } from "child_process";
import { electronApp, optimizer } from "@electron-toolkit/utils";

let mainWindow: BrowserWindow | null = null;
let pythonProcess: ChildProcess | null = null;
let pythonBackendReady = false;

const PYTHON_PORT = 5555;

// Set to true to enable Python backend (requires uv installed)
// Disable during UI-only development to avoid spawn errors
const ENABLE_PYTHON_BACKEND = false;

// Fix PATH for macOS apps launched from Finder/Dock
// Without this, Homebrew tools like `uv` won't be found
async function fixMacOSPath(): Promise<void> {
  if (process.platform === "darwin") {
    try {
      const fixPath = await import("fix-path");
      fixPath.default();
      console.log("[Main] Fixed PATH for macOS");
    } catch (error) {
      console.error("[Main] Failed to fix PATH:", error);
    }
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
    },
    titleBarStyle: "hiddenInset",
  });

  // Load the renderer
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

function startPythonBackend(): void {
  // In development, run from source
  // In production, use bundled PyInstaller binary
  const isDev = !app.isPackaged;

  try {
    if (isDev) {
      // Development: run Python module directly
      // Use absolute path to uv since Electron doesn't inherit shell PATH
      const uvPath =
        process.platform === "darwin"
          ? "/opt/homebrew/bin/uv" // Apple Silicon Homebrew path
          : "uv"; // Assume in PATH on other platforms

      pythonProcess = spawn(
        uvPath,
        ["run", "python", "-m", "src.server", "--port", String(PYTHON_PORT)],
        {
          cwd: join(__dirname, "../../../../inference"),
          stdio: ["pipe", "pipe", "pipe"],
        }
      );
    } else {
      // Production: run bundled binary
      const binaryPath = join(
        process.resourcesPath,
        "inference",
        "papia-inference"
      );
      pythonProcess = spawn(binaryPath, ["--port", String(PYTHON_PORT)]);
    }

    pythonProcess.stdout?.on("data", (data) => {
      console.log(`[Python] ${data}`);
      // Check if server is ready
      if (data.toString().includes("started on port")) {
        pythonBackendReady = true;
      }
    });

    pythonProcess.stderr?.on("data", (data) => {
      console.error(`[Python Error] ${data}`);
    });

    pythonProcess.on("error", (error) => {
      console.error(`[Python] Failed to start: ${error.message}`);
      pythonBackendReady = false;
      // Don't crash the app - continue without backend in dev mode
    });

    pythonProcess.on("close", (code) => {
      console.log(`[Python] Process exited with code ${code}`);
      pythonBackendReady = false;
    });
  } catch (error) {
    console.error("[Python] Failed to spawn process:", error);
    // Continue without backend - app can still show UI
  }
}

function stopPythonBackend(): void {
  if (pythonProcess) {
    pythonProcess.kill();
    pythonProcess = null;
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId("com.papia.desktop");

  app.on("browser-window-created", (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  // Fix PATH before spawning Python (macOS Finder/Dock don't inherit shell PATH)
  await fixMacOSPath();

  // Start Python backend (optional during UI development)
  if (ENABLE_PYTHON_BACKEND) {
    startPythonBackend();
  } else {
    console.log(
      "[Main] Python backend disabled (ENABLE_PYTHON_BACKEND = false)"
    );
  }

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  stopPythonBackend();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  stopPythonBackend();
});

// IPC handlers for renderer communication
ipcMain.handle("get-python-port", () => PYTHON_PORT);
ipcMain.handle("is-backend-ready", () => pythonBackendReady);
