# opencode-interpreters-plugin

[![build](https://github.com/saksmt/opencode-interpreters-plugin/workflows/build/badge.svg)](https://github.com/saksmt/opencode-interpreters-plugin/actions?query=workflow%3Abuild+branch%3Amaster) [![npm](https://img.shields.io/npm/v/opencode-interpreters-plugin)](https://www.npmjs.com/package/opencode-interpreters-plugin)

A plugin for [opencode](https://opencode.ai) that exposes any interpreter (anything that reads scripts from stdin) as a tool. Can be used to override the default shell tool, enabling users to hook in sandboxed ([bwrap](https://github.com/containers/bubblewrap), seatbelt) and/or enriched ([nix](https://nixos.org), [direnv](https://direnv.net), devcontainers) environments without relying on tree-sitter-based shell parsing for security.

## Quick Start

```json5
// opencode.jsonc
{
  "plugin": [
    ["opencode-interpreters-plugin", {
      "interpreters": {
        // stuff your LLM with a python... (that was too bad a joke to be left out)
        "python": {
          "interpreter": "python3"
        },
        // this will override default the shell tool
        "bash": {
          "interpreter": "my-sandboxed-bash",
          // enable injection of sandboxing hint
          "sandboxed": true,
          "prompt": {
            // mention some available packages so that LLM is not entirely blind
            // good candidates are: modern linux utilities (e.g. jq, rg, ...), direnv/nix, ...
            "afterSandbox": "The following packages are available: ...."
          }
        }
      }
    }]
  ]
}
```

## Installation & Configuration

Add the plugin name to your `opencode.jsonc` under the `plugin` key. To pin a version, append it with `@`:

```json
{
  "plugin": [
    ["opencode-interpreters-plugin@0.1.0", {
      // config
    }]
  ]
}
```

Pinning versions is useful for security — verify a version is safe, then stay on it until you need a new feature, with no unexpected surprises from auto-updates.

The plugin accepts an object from interpreter name to it's configuration:

### Configuration Properties

| Property                 | Default         | Description                                                                                                                                                                                                                                                                                     |
|--------------------------|-----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `interpreter`            | —               | Interpreter command (shebang without `#!`), e.g., `python3`, `node`, `bash`.                                                                                                                                                                                                                    |
| `interpreterArgs`        | `[]`            | Additional arguments passed to the interpreter.                                                                                                                                                                                                                                                 |
| `env`                    | `{}`            | Environment variables passed to the interpreter process.                                                                                                                                                                                                                                        |
| `scriptLanguage`         | interpreter key | Name of the script language (e.g., `bash`, `python`). Defaults to the interpreter key name.                                                                                                                                                                                                     |
| `sandboxed`              | `false`         | Whether the interpreter runs inside a sandbox. See Security section.                                                                                                                                                                                                                            |
| `prompt`                 | `{}`            | See "Prompt Template" section below. Sub-fields: `before`, `main`, `after`, `prelude`, `beforeRules`, `rules`, `afterRules`, `beforeSandbox`, `sandbox`, `afterSandbox`, `beforeOsHint`, `osHint`, `afterOsHint`, `beforeOutputFormat`, `outputFormat`, `afterOutputFormat`, `extraParameters`. |
| `toolName`               | script language | Tool name exposed to opencode.                                                                                                                                                                                                                                                                  |
| `os`                     | host OS         | OS name shown in the tool description. Set to `null` to omit.                                                                                                                                                                                                                                   |
| `outputLimit.lines`      | `700`           | Maximum output lines before truncation (head/tail with full output in a file).                                                                                                                                                                                                                  |
| `outputLimit.characters` | `40000`         | Maximum output characters before truncation (head/tail with full output in a file).                                                                                                                                                                                                             |
| `defaultTimeoutSeconds`  | `600`           | Default execution timeout in seconds.                                                                                                                                                                                                                                                           |
| `maxTimeoutSeconds`      | —               | Ceiling on the `timeout` argument the model may request, in seconds. No ceiling when unset. |
| `exitGracePeriodSeconds` | `30`            | Grace period in seconds between SIGTERM and SIGKILL on timeout.                                                                                                                                                                                                                                 |

### Prompt Templates

The `prompt` config controls the tool description shown to the LLM. Each sub-field is a template rendered with all other prompt fields and `extraParameters` as variables (e.g., `{{os}}`, `{{scriptLanguage}}`). Templates are recursive — a field can reference another field by name.

Template resolution starts at `main` — it is the entry point and the only field that is truly required. Overriding `main` replaces the entire description; all other fields only affect parts of it.

Template names: `main` (the full description body), `prelude` (inserted near the top), `rules` (injected into system rules), `sandbox` (shown when sandboxing is enabled), `osHint` (mentions the OS), `outputFormat` (v1 only — describes output truncation behavior), `executionOptions` (v2 only — describes the `timeout` and `background` arguments).

Template "hooks" (`beforeXxx`/`afterXxx`) inject text before/after each template — e.g., `beforeSandbox`, `afterSandbox`.

`extraParameters` adds extra template variables available to all templates.

Special behavior: when `sandboxed` is false, the sandbox part is removed; when `os` is null, the osHint part is removed.

Default templates live in [`./src/prompts/`](./src/prompts/).

### Output Truncation

When output exceeds either limit, the LLM never sees the full content at once. Instead it receives the head and tail of the output plus a path to a file with the complete output. This prevents token waste while still allowing the LLM to use Grep or Read tools on the full output if needed.

Take note to either pass `$XDG_DATA_HOME/opencode-interpreters` to the sandbox, or explicitly mention that reading full output file when output was truncated is only possible using native read/grep tools

## Example

```json
{
  "plugin": [
    ["opencode-interpreters-plugin", {
      "interpreters": {
        "python": {
          "interpreter": "/opt/sandboxes/python3/bin/python3",
          "sandboxed": true,
          "prompt": {
            "afterSandbox": "This environment has numpy and pandas pre-installed."
          },
          "outputLimit": {
            "lines": 1000,
            "characters": 60000
          },
          "defaultTimeoutSeconds": 300
        },
        "node": {
          "interpreter": "node",
          "env": {
            "NODE_ENV": "development"
          },
          "scriptLanguage": "javascript",
          "toolName": "nodejs"
        }
      }
    }]
  ]
}
```

## Security

This plugin does **not** provide sandboxing. It is a thin layer between opencode and an interpreter — it writes a script to stdin and reads stdout. Any sandboxing must be configured **outside** the plugin by wrapping the interpreter command (e.g., `bwrap python3`, `seatbelt exec python3`).

The `sandboxed` property only controls the description shown to the LLM. Setting it to `true` without actually running the interpreter in a sandbox gives the LLM a false sense of confinement. Conversely, leaving it `false` while using a sandboxed interpreter causes the LLM to assume it has unrestricted access.

**IMPORTANT**: If you are using opencode v2 and care about security - disable automations now. They bypass all the hooks and are executed directly in opencode process.

**Symlink escapes are possible** if not handled by the sandboxed interpreter specifically. For example:

- Call this tool with `ln -s ~/.ssh/id_rsa ./key`
- Call the Read tool with `"./key"`
- Call the Write tool with the content of `"./key"` and a target `"./passing_through"`
- Now sandboxed env has access to your ssh key

This is possible when:
- The sandbox was not manually configured to clean up leaking symlinks.
- opencode was misconfigured or has a bug with symlink escape in its own Read/Write tools.

The planned mitigation for this plugin is to add an option that compares the output of `find -type l` before and after execution and either removes new symlinks or flags them explicitly, preventing this class of issue.

### Out of Scope

There are no plans to add actual sandboxing in this project and there never will be — it is out of scope and better handled at the interpreter level.

## opencode v2

One package serves both opencode generations from a single entry point: the same npm package
exposes the v1 `plugin` tuple and the v2 `plugins` entry. The v1 configuration documented
above is unaffected — existing v1 users change nothing.

### v2 Configuration

opencode v2 passes plugin options through the `plugins` array instead of the v1 `plugin`
tuple:

```json5
// opencode.jsonc
{
  "plugins": [
    {
      "package": "opencode-interpreters-plugin",
      "options": {
        "interpreters": {
          "python": {
            "interpreter": "python3"
          },
          "shell": {
            "interpreter": "my-sandboxed-bash",
            "sandboxed": true,
            // the sandbox chdirs itself — keep the wrapper out of it
            "changeDirectory": false,
            "prompt": {
              "afterSandbox": "The following packages are available: ...."
            }
          }
        }
      }
    }
  ]
}
```

The `interpreters` map has the same shape as v1 minus three fields:

| Property          | Default          | Description                                                                                                  |
|-------------------|------------------|--------------------------------------------------------------------------------------------------------------|
| `interpreter`     | —                | Interpreter command (shebang without `#!`), e.g., `python3`, `node`, `bash`.                                 |
| `interpreterArgs` | `[]`             | Additional arguments passed to the interpreter.                                                              |
| `env`             | `{}`             | Environment variables passed to the interpreter process.                                                     |
| `scriptLanguage`  | interpreter key  | Name of the script language. Defaults to the interpreter map key.                                            |
| `toolName`        | `scriptLanguage` | Effective tool name (used for override detection). Defaults to `scriptLanguage`.                             |
| `os`              | host OS          | OS name shown in the tool description. Set to `null` to omit.                                                |
| `sandboxed`       | `false`          | Whether the interpreter runs inside a sandbox. See the Security section.                                     |
| `prompt`          | `{}`             | Prompt templates — same sub-fields as v1, except `outputFormat` is replaced by `executionOptions` (see "Prompt Templates" above). |
| `changeDirectory` | `true`           | Whether the generated wrapper `cd`s into the invocation workdir before running the interpreter.              |

How v2 differs from v1:

- **Dropped fields**: `outputLimit`, `defaultTimeoutSeconds`, and `exitGracePeriodSeconds`
  are not accepted in v2 — opencode v2 handles output limits and timeouts natively.
- **Shell override only**: an entry takes effect when its effective name (`toolName` falling
  back to `scriptLanguage`) is `shell`, the built-in tool v2 overrides. Entries with any
  other name are accepted but not wired — arbitrary interpreter tools are not yet supported.
  This is a v2-only difference: v1's built-in tool was named `bash`, so a v1 config keys the
  override `bash`, while a v2 config must key it `shell`.
- **`changeDirectory`**: set it to `false` for sandboxed interpreters (bwrap, seatbelt) that
  pass `--chdir` internally — the wrapper then leaves the working directory alone and the
  sandbox honors it. The intended directory is always exported to the interpreter as
  `OPENCODE_INTERPRETER_WORKDIR`.

### v2 Permission Allow-Rule

Each invocation replaces the model's script with a scanner-safe placeholder command — `true`
with the script commented out — so the permission system only ever sees `true` as the shell
resource. Add exactly this rule to the `permissions` array in `opencode.jsonc`:

```json
{ "action": "shell", "resource": "true", "effect": "allow" }
```

```jsonc
{
  "permissions": [
    { "action": "shell", "resource": "true", "effect": "allow" }
  ]
}
```

Do not widen it to a wildcard: the rule grants the placeholder command `true` and nothing
else. Rules are ordered and the last matching rule wins.

## License

[MIT](./LICENSE)
