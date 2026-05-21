import * as vscode from "vscode";
import { registerAlupec } from "./alupec/index.js";
import { loadConfig } from "./shared/config/loader.js";

let outputChannel: vscode.OutputChannel | undefined;
let diagnostics: vscode.DiagnosticCollection | undefined;

export async function activate(
  context: vscode.ExtensionContext
): Promise<void> {
  outputChannel = vscode.window.createOutputChannel("Papia Studio");
  diagnostics = vscode.languages.createDiagnosticCollection("alupec");
  context.subscriptions.push(outputChannel, diagnostics);
  outputChannel.appendLine("Papia Studio extension activated");

  await registerAlupec(context, {
    output: outputChannel,
    diagnostics,
    loadConfig: (folder) =>
      loadConfig(folder, {
        readFile: (uri) =>
          Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
            (v) => v as Uint8Array
          ),
        getEnv: (name) => process.env[name],
        log: (msg) => outputChannel?.appendLine(msg),
      }),
  });
}

export function deactivate(): void {
  diagnostics?.dispose();
  diagnostics = undefined;
  outputChannel?.dispose();
  outputChannel = undefined;
}
