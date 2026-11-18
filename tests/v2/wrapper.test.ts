import { describe, expect, it } from "bun:test";
import { parse } from "shell-quote";
import { renderWrapper } from "../../src/v2/wrapper";

describe("renderWrapper", () => {
  it("should emit the working-directory line when changeDirectory is true", () => {
    const wrapper = renderWrapper("python3", ["-u"], true);
    expect(wrapper).toBe(
      [
        "#!/bin/sh",
        "set -eu",
        "trap 'rm -f \"$OPENCODE_INTERPRETER_SCRIPT\"' EXIT",
        `[ -n "\${OPENCODE_INTERPRETER_WORKDIR:-}" ] && cd "$OPENCODE_INTERPRETER_WORKDIR"`,
        'cat "$OPENCODE_INTERPRETER_SCRIPT" | python3 -u',
        "",
      ].join("\n"),
    );
  });

  it("should omit the working-directory line when changeDirectory is false", () => {
    const wrapper = renderWrapper("python3", ["-u"], false);
    expect(wrapper).toBe(
      [
        "#!/bin/sh",
        "set -eu",
        "trap 'rm -f \"$OPENCODE_INTERPRETER_SCRIPT\"' EXIT",
        'cat "$OPENCODE_INTERPRETER_SCRIPT" | python3 -u',
        "",
      ].join("\n"),
    );
  });

  it("should quote interpreter and arguments containing spaces and single quotes", () => {
    const interpreter = "my interpreter's bin";
    const interpreterArgs = ["-e", "it's a 'quoted' arg"];
    const wrapper = renderWrapper(interpreter, interpreterArgs, true);
    const commandLine = wrapper.trimEnd().split("\n").at(-1) ?? "";
    const commandLinePrefix = 'cat "$OPENCODE_INTERPRETER_SCRIPT" | ';
    expect(commandLine.startsWith(commandLinePrefix)).toBe(true);
    expect(parse(commandLine.slice(commandLinePrefix.length))).toEqual([interpreter, ...interpreterArgs]);
  });
});
