import process from "node:process";
import type { Context } from "@opencode/plugin/promise/plugin";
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

async function effectSchemaToJsonSchema(input: unknown): Promise<Record<string, unknown>> {
  // hack to avoid actual dependency on it
  // if there is a direct dependency v1 breaks
  const pkg = "effect";
  const effect = await import(pkg);

  return (effect.JSONSchema?.make?.(input) ?? effect.Schema?.toJsonSchemaDocument?.(input)?.schema) as Record<
    string,
    unknown
  >;
}

export async function registerSchemaRewrite(context: Context, entry: InterpreterDefinitionV2): Promise<void> {
  const original = (await context.tool.list()).find((it) => it.id === "shell");
  if (original === null || original === undefined) {
    return;
  }
  const description = renderDescription(entry);

  const isEffectSchema = "ast" in original.input;
  const originalInputSchema = isEffectSchema
    ? await effectSchemaToJsonSchema(original.input)
    : (original.input as Record<string, unknown>);
  const originalProperties = originalInputSchema.properties as Record<string, unknown>;
  const originalRequiredFields = originalInputSchema.required as string[];

  await context.tool.transform((editor) => {
    editor.update("shell", (tool) => {
      tool.description = description;

      tool.input = {
        ...originalInputSchema,
        properties: {
          ...originalProperties,
          command: {
            type: "string",
            description: `Full ${entry.scriptLanguage} script text, may span multiple lines`,
          },
          title: {
            type: "string",
            description: "One-line description of what the script does. Required",
          },
        },
        required: [...new Set([...originalRequiredFields, "title"])],
      };

      const run = tool.execute;
      tool.execute = (rawInput, ctx) => {
        const input = rawInput as ShellInput;
        const originalCommand = input.command;
        input.command = `# ${input.title.replaceAll("\n", "; ")}\n${originalCommand}`;

        return run(rawInput, ctx);
      };
    });
  });
}

interface ShellInput {
  env?: Record<string, unknown>;
  command: string;
  title: string;
}
