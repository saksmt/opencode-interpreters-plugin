{{ beforeExecutionOptions }}
Commands accept an optional `timeout` argument (milliseconds; `0` disables it). Set `background` to run in the background and return immediately — you will be notified when it completes, so do not poll for completion.

Background jobs: completion notifications show a title, followed by a `:` placeholder and the submitted script as comments labeled “original script (executed).” The placeholder is not what ran; the script shown as comments is. Use output and state for results.
Example:
 - input `command` argument: `ls ..`; `title`: `list parent directory`
 - completion notification command field:
   ```
   # list parent directory
   :
   # original script (executed):
   # ls ..
   ```
{{ afterExecutionOptions }}
