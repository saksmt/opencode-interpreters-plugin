import { describe, expect, it } from "bun:test";
import { InterpreterDefinition, InterpreterDefinitionV2 } from "../src/InterpreterDefinition";

describe("InterpreterDefinition", () => {
  const fullV1Entry = {
    interpreter: "python3",
    interpreterArgs: ["-u"],
    scriptLanguage: "python",
    sandboxed: true,
    toolName: "python",
    os: "linux",
    outputLimit: { lines: 10, characters: 20 },
    env: { pythonHashSeed: "0" },
    defaultTimeoutSeconds: 5,
    exitGracePeriodSeconds: 1,
    changeDirectory: false,
    prompt: {
      before: "BEFORE",
      main: "MAIN",
      beforeOutputFormat: "BEFORE_OUTPUT_FORMAT",
      outputFormat: "OUTPUT_FORMAT",
      afterOutputFormat: "AFTER_OUTPUT_FORMAT",
      extraParameters: { parameter: "value" },
    },
  };
  const v1OnlyFieldsEntry = {
    interpreter: "node",
    scriptLanguage: "javascript",
    outputLimit: { lines: 10, characters: 20 },
    defaultTimeoutSeconds: 5,
    exitGracePeriodSeconds: 1,
  };

  it("should accept an entry with only interpreter at the record level", () => {
    const recordEntrySchema = InterpreterDefinitionV2.partial({ scriptLanguage: true });
    const parsed = recordEntrySchema.parse({ interpreter: "python3" });
    expect(parsed.interpreter).toBe("python3");
    // scriptLanguage is filled from the map key in the loader, not by the schema
    expect(parsed.scriptLanguage).toBeUndefined();
  });

  it("should accept a full v1 entry", () => {
    const parsed = InterpreterDefinition.parse(fullV1Entry);
    expect(parsed).toEqual(fullV1Entry);
  });

  it("should strip the three v1-only fields from v2 parsed output", () => {
    const parsed = InterpreterDefinitionV2.parse(v1OnlyFieldsEntry);
    expect(parsed).not.toHaveProperty("outputLimit");
    expect(parsed).not.toHaveProperty("defaultTimeoutSeconds");
    expect(parsed).not.toHaveProperty("exitGracePeriodSeconds");
  });

  it("should accept the three v1-only fields in v1", () => {
    const parsed = InterpreterDefinition.parse(v1OnlyFieldsEntry);
    expect(parsed.outputLimit).toEqual({ lines: 10, characters: 20 });
    expect(parsed.defaultTimeoutSeconds).toBe(5);
    expect(parsed.exitGracePeriodSeconds).toBe(1);
  });

  it("should default changeDirectory to true and allow overriding it", () => {
    const parsedDefault = InterpreterDefinitionV2.parse({ interpreter: "python3", scriptLanguage: "python" });
    expect(parsedDefault.changeDirectory).toBe(true);
    const parsedOverride = InterpreterDefinitionV2.parse({
      interpreter: "python3",
      scriptLanguage: "python",
      changeDirectory: false,
    });
    expect(parsedOverride.changeDirectory).toBe(false);
  });

  it("should accept the output-format prompt fields in v1 and strip them in v2", () => {
    const promptWithOutputFormatFields = {
      beforeOutputFormat: "BEFORE_OUTPUT_FORMAT",
      outputFormat: "OUTPUT_FORMAT",
      afterOutputFormat: "AFTER_OUTPUT_FORMAT",
    };
    const parsedV1 = InterpreterDefinition.parse({
      interpreter: "python3",
      scriptLanguage: "python",
      prompt: promptWithOutputFormatFields,
    });
    expect(parsedV1.prompt.beforeOutputFormat).toBe("BEFORE_OUTPUT_FORMAT");
    expect(parsedV1.prompt.outputFormat).toBe("OUTPUT_FORMAT");
    expect(parsedV1.prompt.afterOutputFormat).toBe("AFTER_OUTPUT_FORMAT");
    const parsedV2 = InterpreterDefinitionV2.parse({
      interpreter: "python3",
      scriptLanguage: "python",
      prompt: promptWithOutputFormatFields,
    });
    expect(parsedV2.prompt).not.toHaveProperty("beforeOutputFormat");
    expect(parsedV2.prompt).not.toHaveProperty("outputFormat");
    expect(parsedV2.prompt).not.toHaveProperty("afterOutputFormat");
  });
});
