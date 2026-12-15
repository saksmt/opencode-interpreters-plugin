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

async function effectSchemaToJsonSchemaConverter(): Promise<(input: unknown) => Record<string, unknown>> {
  // hack to avoid actual dependency on it
  // if there is a direct dependency v1 breaks
  const pkg = "effect";
  const effect = await import(pkg);

  return (input) =>
    (effect.JSONSchema?.make?.(input) ?? effect.Schema?.toJsonSchemaDocument?.(input)?.schema) as Record<
      string,
      unknown
    >;
}

function schemaUpdater(
  baseSchema: object,
  schemaConverter: (input: unknown) => Record<string, unknown>,
): (additionalProperties: Record<string, unknown>, additionalRequired: string[]) => Record<string, unknown> {
  const isEffectSchema = "ast" in baseSchema;
  const originalInputSchema = isEffectSchema
    ? schemaConverter(baseSchema)
    : (baseSchema as Record<string, unknown>);
  const originalProperties = (originalInputSchema.properties as Record<string, unknown>) ?? {};
  const originalRequiredFields = (originalInputSchema.required as string[]) ?? [];

  return (additionalProperties, additionalRequired) => ({
    ...originalInputSchema,
    properties: {
      ...originalProperties,
      ...additionalProperties,
    },
    required: [...new Set([...originalRequiredFields, ...additionalRequired])],
  });
}

export async function registerSchemaRewrite(context: Context, entry: InterpreterDefinitionV2): Promise<void> {
  const description = renderDescription(entry);
  const schemaConverter = await effectSchemaToJsonSchemaConverter();

  await context.tool.transform((editor) => {
    const original = editor.get("shell");
    if (original === null || original === undefined) {
      return;
    }

    const propertyOverrides = {
      command: {
        type: "string",
        description: `Full ${entry.scriptLanguage} script text, may span multiple lines`,
      },
      title: {
        type: "string",
        description: "One-line description of what the script does. Required",
      },
    };
    const extraRequired = ["title"];
    const updateToolInput = schemaUpdater(original.input, schemaConverter);
    const codemode = original.options?.codemode;
    const updateCodemodeInput =
      typeof codemode === "object"
        ? schemaUpdater(codemode.input as object, schemaConverter)
        : () => {
            throw new Error("should not happen");
          };

    editor.update("shell", (tool) => {
      tool.description = description;

      tool.input = updateToolInput(propertyOverrides, extraRequired);

      if (typeof tool.options?.codemode === "object") {
        tool.options = {
          ...tool.options,
          codemode: {
            ...tool.options.codemode,
            description,
            input: updateCodemodeInput(propertyOverrides, extraRequired),
          },
        };
      }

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
