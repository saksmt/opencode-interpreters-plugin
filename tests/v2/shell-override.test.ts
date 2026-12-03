import { describe, expect, it } from "bun:test";
import { buildPlaceholder } from "../../src/v2/shell-override";

describe("buildPlaceholder", () => {
  it("should use a comment first line as the placeholder title", () => {
    expect(buildPlaceholder("# delete temporary files\nrm -rf /tmp/example", "python")).toBe(
      ["# delete temporary files", ":", "# original command (executed):", "# rm -rf /tmp/example", ""].join(
        "\n",
      ),
    );
  });

  it("should ignore leading whitespace when detecting a comment first line", () => {
    expect(buildPlaceholder("   # cleanup\nrm -rf /tmp/example", "python")).toBe(
      ["# cleanup", ":", "# original command (executed):", "# rm -rf /tmp/example", ""].join("\n"),
    );
  });

  it("should fall back to a generated title when the first line is not a comment", () => {
    expect(buildPlaceholder("rm -rf /tmp/example", "python")).toBe(
      ["# unnamed python script", ":", "# original command (executed):", "# rm -rf /tmp/example", ""].join(
        "\n",
      ),
    );
  });

  it("should comment out every line of a multi-line script", () => {
    expect(buildPlaceholder("# report\nprint(1)\nprint(2)", "python")).toBe(
      ["# report", ":", "# original command (executed):", "# print(1)", "# print(2)", ""].join("\n"),
    );
    expect(buildPlaceholder("print(1)\nprint(2)", "python")).toBe(
      ["# unnamed python script", ":", "# original command (executed):", "# print(1)", "# print(2)", ""].join(
        "\n",
      ),
    );
  });
});
