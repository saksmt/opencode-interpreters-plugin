import { describe, expect, it } from "bun:test";
import process from "node:process";
import type { Context } from "@opencode/plugin/promise/plugin";
import type { InterpreterDefinitionV2 } from "../../src/InterpreterDefinition";
import { parseConfig } from "../../src/v2/config";
import { registerDescriptionRewrite, renderDescription } from "../../src/v2/description";

function interpreterEntry(
  overrides: { sandboxed?: boolean; os?: string | null } = {},
): InterpreterDefinitionV2 {
  const result = parseConfig({
    interpreters: {
      python: { interpreter: "python3", sandboxed: overrides.sandboxed ?? false, os: overrides.os },
    },
  });
  if (!result.ok) {
    throw new Error(`expected valid configuration, got: ${result.message}`);
  }
  const [entry] = result.interpreters;
  if (!entry) {
    throw new Error("expected exactly one interpreter entry");
  }
  return entry;
}

describe("renderDescription", () => {
  it("should include the sandbox hint only for sandboxed interpreters", () => {
    const sandboxedDescription = renderDescription(interpreterEntry({ sandboxed: true }));
    const unsandboxedDescription = renderDescription(interpreterEntry({ sandboxed: false }));

    expect(sandboxedDescription).toContain("transparent sandboxed environment");
    expect(unsandboxedDescription).not.toContain("transparent sandboxed environment");
  });

  it("should include the OS hint when os is a string and disable it when null", () => {
    expect(renderDescription(interpreterEntry({ os: "linux" }))).toContain(
      "Script will run on linux operating system",
    );
    expect(renderDescription(interpreterEntry({ os: null }))).not.toContain("operating system");
    expect(renderDescription(interpreterEntry())).toContain(
      `Script will run on ${process.platform} operating system`,
    );
  });

  it("should instruct the model to begin the script with a one-line # description comment", () => {
    expect(renderDescription(interpreterEntry())).toContain("one-line `#` comment");
  });

  it("should not contain the working-directory and environment-variable advice", () => {
    const description = renderDescription(interpreterEntry());

    expect(description).not.toContain("use native");
    expect(description).not.toContain("environment variables");
  });

  it("should not contain the truncated output format markers", () => {
    const description = renderDescription(interpreterEntry());

    expect(description).not.toContain("<exit>");
    expect(description).not.toContain("<total>");
  });
});

describe("registerDescriptionRewrite", () => {
  it("should replace the shell tool description from the session context hook", () => {
    const registeredCallbacks: ((event: unknown) => void)[] = [];
    const context = {
      session: {
        hook: (name: string, callback: (event: unknown) => void) => {
          expect(name).toBe("context");
          registeredCallbacks.push(callback);
          return Promise.resolve();
        },
      },
    } as unknown as Context;

    registerDescriptionRewrite(context, interpreterEntry());

    expect(registeredCallbacks).toHaveLength(1);
    const callback = registeredCallbacks[0];
    if (!callback) {
      throw new Error("expected the session context hook to be registered");
    }
    const tools = {
      shell: { description: "original shell description", input: {} },
      read: { description: "untouched description", input: {} },
    };
    callback({ tools });
    expect(tools.shell.description).toContain("one-line `#` comment");
    expect(tools.read.description).toBe("untouched description");
  });
});
