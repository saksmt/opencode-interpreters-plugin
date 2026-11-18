import type { Context } from "@opencode/plugin/promise/plugin";
import { parseConfig } from "@/v2/config.ts";
import { registerDescriptionRewrite } from "@/v2/description.ts";
import { registerShellOverride } from "@/v2/shell-override.ts";

export async function setup(context: Context): Promise<void> {
  const result = parseConfig(context.options);
  if (!result.ok) {
    // biome-ignore lint/suspicious/noConsole: v2 server has no toast surface; console.error is the only logging channel here
    console.error(`opencode-interpreters-plugin: invalid configuration:\n${result.message}`);
    return;
  }
  const shellTool = (await context.tool.list()).find((candidate) => candidate.name === "shell");
  if (!shellTool) {
    // biome-ignore lint/suspicious/noConsole: v2 server has no toast surface; console.error is the only logging channel here
    console.error(`opencode-interpreters-plugin: built-in "shell" tool not found`);
    return;
  }
  const registrationPromises: Promise<unknown>[] = [];
  for (const entry of result.interpreters) {
    const name = entry.toolName ?? entry.scriptLanguage;
    if (name === "shell") {
      registrationPromises.push(registerShellOverride(context, entry));
      registrationPromises.push(registerDescriptionRewrite(context, entry));
      break;
    }
    // biome-ignore lint/suspicious/noConsole: v2 server has no toast surface; console.error is the only logging channel here
    console.error(
      `opencode-interpreters-plugin: arbitrary interpreter "${name}" is not supported on v2 yet; ignoring`,
    );
  }
  await Promise.all(registrationPromises);
}
