import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import type { Context } from "@opencode/plugin/promise/plugin";
import { renderWrapper } from "@/v2/wrapper.ts";

const WRAPPER_FILE_MODE = 0o755;
const TEMP_DIRECTORY_PREFIX = "opencode-interpreters-v2-";
const LEADING_COMMENT_PATTERN = /^\s*#/;

interface ShellOverrideTarget {
  interpreter: string;
  interpreterArgs: string[];
  env: Record<string, string>;
  scriptLanguage: string;
  changeDirectory: boolean;
}

export function buildPlaceholder(script: string, scriptLanguage: string): string {
  const [firstLine = "", ...rest] = script.split("\n");
  const firstLineIsComment = LEADING_COMMENT_PATTERN.test(firstLine);
  const title = firstLineIsComment
    ? firstLine.replace(LEADING_COMMENT_PATTERN, "").trimStart()
    : `unnamed ${scriptLanguage} script`;
  const scriptLines = firstLineIsComment ? rest : [firstLine, ...rest];
  const placeholderLines = [
    `# ${title}`,
    ":",
    "# original command (executed):",
    ...scriptLines.map((line) => `# ${line}`),
  ];
  return `${placeholderLines.join("\n")}\n`;
}

export async function registerShellOverride(context: Context, entry: ShellOverrideTarget): Promise<void> {
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_DIRECTORY_PREFIX));
  const wrapperPath = path.join(tempDirectory, "wrapper.sh");
  await fs.writeFile(
    wrapperPath,
    renderWrapper(entry.interpreter, entry.interpreterArgs, entry.changeDirectory),
  );
  await fs.chmod(wrapperPath, WRAPPER_FILE_MODE);
  await context.shell.hook("create.before", async (invocation) => {
    try {
      const scriptPath = await writeScriptFile(tempDirectory, invocation.command);
      const placeholder = buildPlaceholder(invocation.command, entry.scriptLanguage);
      const workdir = path.resolve(context.location.directory, invocation.cwd);
      Object.assign(invocation.env, entry.env);
      invocation.env.OPENCODE_INTERPRETER_SCRIPT = scriptPath;
      invocation.env.OPENCODE_INTERPRETER_WORKDIR = workdir;
      invocation.cwd = context.location.directory;
      invocation.command = placeholder;
      invocation.shell = wrapperPath;
    } catch (error) {
      // biome-ignore lint/suspicious/noConsole: v2 server has no toast surface; console.error is the only logging channel here
      console.error(`opencode-interpreters-plugin: failed to override shell invocation: ${String(error)}`);
    }
  });
}

async function writeScriptFile(tempDirectory: string, script: string): Promise<string> {
  const scriptPath = path.join(tempDirectory, randomUUID());
  await fs.writeFile(scriptPath, script);
  return scriptPath;
}
