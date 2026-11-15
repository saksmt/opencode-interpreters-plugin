import * as zod from "zod";
import { InterpreterDefinitionV2 } from "@/InterpreterDefinition.ts";

const Config = zod.object({
  interpreters: zod
    .record(zod.string(), InterpreterDefinitionV2.partial({ scriptLanguage: true }))
    .default({}),
});

export function parseConfig(
  options: unknown,
):
  | { ok: true; interpreters: (InterpreterDefinitionV2 & { configKey: string })[] }
  | { ok: false; message: string } {
  const configValidationResult = Config.strict().safeParse(options);
  if (!configValidationResult.success) {
    return {
      ok: false,
      message: zod.prettifyError(configValidationResult.error),
    };
  }
  const validatedConfig = configValidationResult.data;
  return {
    ok: true,
    interpreters: Object.entries(validatedConfig.interpreters).map(([name, interpreterConfig]) =>
      Object.assign(interpreterConfig, {
        configKey: name,
        scriptLanguage: interpreterConfig.scriptLanguage ?? name,
      }),
    ),
  };
}
