import { quote } from "shell-quote";

export function renderWrapper(
  interpreter: string,
  interpreterArgs: readonly string[],
  changeDirectory: boolean,
): string {
  const interpreterCommand = quote([interpreter, ...interpreterArgs]);
  const lines = ["#!/bin/sh", "set -eu", "trap 'rm -f \"$OPENCODE_INTERPRETER_SCRIPT\"' EXIT"];
  if (changeDirectory) {
    lines.push(`[ -n "\${OPENCODE_INTERPRETER_WORKDIR:-}" ] && cd "$OPENCODE_INTERPRETER_WORKDIR"`);
  }
  lines.push(`cat "$OPENCODE_INTERPRETER_SCRIPT" | ${interpreterCommand}`);
  return `${lines.join("\n")}\n`;
}
