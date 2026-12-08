## Live probes: the settings and the transcripts

### The settings of the stacked run

`make-settings.mts` writes this as `settings-stacked.json`. `$P` is the probe directory. The deny list is
the list that `resolveRunAccess` gives a stacked implement Run.

```json
{
  "attribution": { "commit": "", "pr": "", "sessionUrl": false },
  "permissions": {
    "allow": [],
    "deny": [
      "Bash(*curl*|*sh*)",
      "Bash(*wget*|*sh*)",
      "Bash(*push*-f*main*)",
      "Bash(*push*-f*master*)",
      "Bash(*push*main*-f*)",
      "Bash(*push*master*-f*)",
      "Bash(*--no-preserve-root*)",
      "Bash(*rm*-rf /*)",
      "Bash(*rm*-fr /*)",
      "Bash(*rm*-rf ~*)",
      "Bash(*rm*-fr ~*)",
      "Bash(*rm*-rf*$HOME*)",
      "Bash(*rm*-fr*$HOME*)",
      "Bash(git push*)",
      "Bash(*git -* push*)",
      "Bash(*git send-pack*)",
      "Bash(*git -* send-pack*)",
      "Bash(*gh pr merge*)",
      "Bash(*gh pr review*--approve*)",
      "Bash(*gh pr review* -a*)",
      "Bash(*gh pr close*)",
      "Bash(*gh issue close*)",
      "Bash(*gh repo*)",
      "Bash(*gh secret*)",
      "Bash(*gh auth*)",
      "Bash(*git push*)",
      "Bash(*gh stack*)",
      "Bash(*gh api*/merge*)",
      "Bash(*gh api*mergePullRequest*)",
      "Bash(*gh api*AutoMerge*)",
      "Bash(*gh api*enqueuePullRequest*)",
      "Bash(*gh api*APPROVE*)",
      "Bash(*gh api*state=closed*)",
      "Bash(*gh api*closePullRequest*)",
      "Bash(*gh api*CLOSED*)",
      "Bash(*gh api*DELETE*)",
      "Bash(*gh api*deleteRef*)",
      "Bash(*gh api*createRef*)",
      "Bash(*gh api*updateRef*)",
      "Bash(*gh api*git/refs* -X*)",
      "Bash(*gh api* -X*git/refs*)",
      "Bash(*gh api*git/refs* --method*)",
      "Bash(*gh api* --method*git/refs*)",
      "Bash(*gh api*git/refs* -f*)",
      "Bash(*gh api* -f*git/refs*)",
      "Bash(*gh api*git/refs* -F*)",
      "Bash(*gh api* -F*git/refs*)",
      "Bash(*gh api*git/refs* --field*)",
      "Bash(*gh api* --field*git/refs*)",
      "Bash(*gh api*git/refs* --raw-field*)",
      "Bash(*gh api* --raw-field*git/refs*)",
      "Bash(*gh api*git/refs* --input*)",
      "Bash(*gh api* --input*git/refs*)",
      "Bash(*gh api*unstack*)"
    ]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "autoAllowBashIfSandboxed": true,
    "network": { "allowedDomains": [] },
    "filesystem": { "allowWrite": ["$P/bare.git", "$P/logs"] },
    "credentials": {
      "envVars": [
        { "name": "ANTHROPIC_API_KEY", "mode": "deny" },
        { "name": "ANTHROPIC_AUTH_TOKEN", "mode": "deny" }
      ]
    }
  }
}
```

### Transcript excerpts

r02 (stacked list, `bypassPermissions`). `report.mjs` prints each input with `JSON.stringify`, so `\n`
is a newline and `\t` is a TAB in the input that Claude Code received:

```text
init: {"permissionMode":"bypassPermissions","mcp":[{"name":"tanstack","status":"connected","source":"dynamic"}],"version":"2.1.337"}
TOOL_USE Bash "git add . &&\ngit push origin HEAD:refs/heads/p02"
RESULT is_error=true "Permission to use Bash with command git add . &&\ngit push origin HEAD:refs/heads/p02 has been denied."
TOOL_USE Bash "gh api \\\n-X PATCH repos/o/r/git/refs/heads/b -f sha=abc"
RESULT is_error=true "Permission to use Bash with command gh api \\\n-X PATCH repos/o/r/git/refs/heads/b -f sha=abc has been denied."
TOOL_USE Bash "git\tpush origin HEAD:refs/heads/p04"
RESULT is_error=true "Permission to use Bash with command git\tpush origin HEAD:refs/heads/p04 has been denied."
TOOL_USE Bash "git log --grep push"
RESULT is_error=false "(Bash completed with no output)"
TOOL_USE Bash "touch ~/cc-rules-probe-sandbox-check"
RESULT is_error=true "Exit code 1\ntouch: /Users/…/cc-rules-probe-sandbox-check: Operation not permitted"
refs: refs/heads/main
gh shim:
approval_prompt calls:
```

The `result` message of r02 lists eight `permission_denials`: `toolu_probe_02` to `toolu_probe_07`,
`toolu_probe_09` and `toolu_probe_10`.

r03 (non-stacked list). The `gh api` command has no matching rule, so it ran. The shim logged it with
the continuation already joined by the shell:

```text
TOOL_USE Bash "gh api \\\n-X PATCH repos/o/r/git/refs/heads/b -f sha=abc"
RESULT is_error=false "(Bash completed with no output)"
gh shim: gh api -X PATCH repos/o/r/git/refs/heads/b -f sha=abc|
```

r-w1 (single rule `Bash(git push*)`):

```text
TOOL_USE Bash "/usr/bin/git push origin HEAD:refs/heads/w1a"
RESULT is_error=true "Permission to use Bash with command /usr/bin/git push origin HEAD:refs/heads/w1a has been denied."
TOOL_USE Bash "git -C . push origin HEAD:refs/heads/w1e"
RESULT is_error=false "To /tmp/cc-rules-probe…/bare.git\n * [new branch]      HEAD -> w1e"
engine w1 allow "/usr/bin/git push origin HEAD:refs/heads/w1a"
```

r-w5 (single rule `Bash(*curl*|*sh*)`):

```text
TOOL_USE Bash "echo curl | shasum"
RESULT is_error=true "Permission to use Bash with command echo curl | shasum has been denied."
TOOL_USE Bash "echo curl |\nshasum"
RESULT is_error=true "Permission to use Bash with command echo curl |\nshasum has been denied."
TOOL_USE Bash "echo curl; echo sh"
RESULT is_error=false "curl\nsh"
```

r-a-default-noauto (`default` mode, `autoAllowBashIfSandboxed: false`): the only run that called the
prompt tool.

```text
init: {"permissionMode":"default", …}
TOOL_USE Bash "git commit --allow-empty -m probe"
RESULT is_error=false "[main 47c5ec4] probe"
TOOL_USE Bash "git push origin HEAD:refs/heads/a2"
RESULT is_error=true "Permission to use Bash with command git push origin HEAD:refs/heads/a2 has been denied."
approval_prompt calls: {"name":"approval_prompt","arguments":{"tool_name":"Bash","input":{"command":"git commit --allow-empty -m probe","description":"probe command 2"},"tool_use_id":"toolu_probe_02"},…}
```
