import process from "node:process";
import type { Context } from "@opencode/plugin/promise/plugin";
import type { Registration } from "@opencode/plugin/promise/registration";
import { DescriptionRenderer, defaultPromptsFrom } from "@/DescriptionRenderer.ts";
import type { InterpreterDefinitionV2 } from "@/InterpreterDefinition.ts";
import * as v2Prompts from "@/v2/prompts/index.ts";

const v2DefaultPrompts = defaultPromptsFrom(v2Prompts);

export function renderDescription(entry: InterpreterDefinitionV2): string {
  return new DescriptionRenderer(
    entry.prompt,
    {
      sandboxed: entry.sandboxed,
      scriptLanguage: entry.scriptLanguage,
      os: entry.os === undefined ? process.platform : entry.os,
    },
    v2DefaultPrompts,
  ).description;
}

export function registerDescriptionRewrite(
  context: Context,
  entry: InterpreterDefinitionV2,
): Promise<Registration> {
  const description = renderDescription(entry);
  return context.session.hook("context", (event) => {
    if (event.tools.shell) {
      event.tools.shell.description = description;
    }
  });
}
