import { describe, expect, it } from "bun:test";
import process from "node:process";
import type { Context } from "@opencode/plugin/promise/plugin";
import type { InterpreterDefinitionV2 } from "../../src/InterpreterDefinition";
import { parseConfig } from "../../src/v2/config";
import { registerSchemaRewrite, renderDescription } from "../../src/v2/schema";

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

interface TestTool {
  id: string;
  name: string;
  description: string;
  input: Record<string, unknown>;
  execute: (input: Record<string, unknown>, context: unknown) => Promise<unknown>;
}

describe("registerSchemaRewrite", () => {
  it("should replace the shell tool description and input schema from the tool transform", async () => {
    const executedInputs: Record<string, unknown>[] = [];
    const shellTool: TestTool = {
      id: "shell",
      name: "shell",
      description: "original shell description",
      input: {
        type: "object",
        properties: { command: { type: "string", description: "original command" } },
        required: ["command"],
      },
      execute: (input) => {
        executedInputs.push(input);
        return Promise.resolve({ content: "ok" });
      },
    };
    const readTool: TestTool = {
      id: "read",
      name: "read",
      description: "untouched description",
      input: { type: "object", properties: {} },
      execute: () => Promise.resolve({ content: "read" }),
    };
    const toolsById = new Map<string, TestTool>([
      [shellTool.id, shellTool],
      [readTool.id, readTool],
    ]);
    const context = {
      tool: {
        list: () => Promise.resolve([...toolsById.values()]),
        transform: (callback: (editor: unknown) => void) => {
          callback({
            get: (id: string) => toolsById.get(id),
            update: (id: string, update: (tool: TestTool) => void) => {
              const tool = toolsById.get(id);
              if (tool) {
                update(tool);
              }
            },
          });
          return Promise.resolve({ dispose: () => Promise.resolve() });
        },
      },
    } as unknown as Context;

    await registerSchemaRewrite(context, interpreterEntry());

    expect(shellTool.description).toBe(renderDescription(interpreterEntry()));
    expect(shellTool.description).toContain("python");
    expect(readTool.description).toBe("untouched description");
    expect(shellTool.input).toMatchObject({
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "Full python script text, may span multiple lines",
        },
        title: { type: "string" },
      },
      required: ["command", "title"],
    });

    await shellTool.execute({ command: "print(1)", title: "say\nhello" }, {});
    expect(executedInputs).toEqual([{ command: "# say; hello\nprint(1)", title: "say\nhello" }]);
  });
});
