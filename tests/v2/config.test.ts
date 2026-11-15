import { describe, expect, it } from "bun:test";
import { parseConfig } from "../../src/v2/config";

describe("parseConfig", () => {
  it("should accept a minimal interpreter entry and fill the defaults", () => {
    const result = parseConfig({ interpreters: { python: { interpreter: "python3" } } });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`expected valid configuration, got: ${result.message}`);
    }
    expect(result.interpreters).toHaveLength(1);
    const entry = result.interpreters[0];
    expect(entry.configKey).toBe("python");
    expect(entry.scriptLanguage).toBe("python");
    expect(entry.changeDirectory).toBe(true);
  });

  it("should keep an explicit scriptLanguage and toolName", () => {
    const result = parseConfig({
      interpreters: {
        python: { interpreter: "python3", scriptLanguage: "py", toolName: "shell" },
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`expected valid configuration, got: ${result.message}`);
    }
    const entry = result.interpreters[0];
    expect(entry.configKey).toBe("python");
    expect(entry.scriptLanguage).toBe("py");
    expect(entry.toolName).toBe("shell");
  });

  it("should return a message on invalid config", () => {
    const missingInterpreter = parseConfig({ interpreters: { python: {} } });
    expect(missingInterpreter.ok).toBe(false);
    if (missingInterpreter.ok) {
      throw new Error("expected missing interpreter to be invalid");
    }
    expect(missingInterpreter.message.length).toBeGreaterThan(0);

    const unknownTopLevelKey = parseConfig({ interpreters: {}, outputLimit: 1 });
    expect(unknownTopLevelKey.ok).toBe(false);
    if (unknownTopLevelKey.ok) {
      throw new Error("expected an unknown top-level key to be rejected by strict mode");
    }

    expect(parseConfig("not an object").ok).toBe(false);
    expect(parseConfig(undefined).ok).toBe(false);
  });

  it("should accept an empty interpreters map and wire nothing", () => {
    const result = parseConfig({});
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`expected empty configuration to be valid, got: ${result.message}`);
    }
    expect(result.interpreters).toHaveLength(0);
  });

  it("should reject v1-only fields from the parsed interpreters", () => {
    const result = parseConfig({
      interpreters: {
        python: {
          interpreter: "python3",
          outputLimit: { lines: 10, characters: 20 },
          defaultTimeoutSeconds: 5,
          exitGracePeriodSeconds: 1,
        },
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`expected valid configuration, got: ${result.message}`);
    }
    const entry = result.interpreters[0];
    expect(entry).not.toHaveProperty("outputLimit");
    expect(entry).not.toHaveProperty("defaultTimeoutSeconds");
    expect(entry).not.toHaveProperty("exitGracePeriodSeconds");
  });
});
