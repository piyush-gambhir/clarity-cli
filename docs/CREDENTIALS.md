# Credentials and configuration

Clarity's APIs use one Data Export API token per project. There is no OAuth login and no documented
account-wide token, so each project you want to read needs its own token, usually saved as its own profile.

## Getting a token

A project admin generates it in **Clarity > project > Settings > Data Export > Generate new API token**.
Revoke or rotate it there; `clarity auth logout` only forgets the local copy.

## Which token is used

For each command, the first of these that is set wins:

1. `--token <token>`
2. `CLARITY_API_TOKEN`
3. The profile named by `--profile` or `CLARITY_PROFILE`
4. The current profile (`clarity auth use <name>`)

An environment token overrides a selected profile: unset `CLARITY_API_TOKEN` when switching between saved
project tokens. `clarity auth status` shows the effective source (`flag`, `environment`, or `profile:<name>`)
without contacting Microsoft.

## Saving a token

```bash
clarity auth login --profile my-website                          # hidden prompt
clarity auth login --profile staging --token-stdin < token.txt   # from stdin
CLARITY_API_TOKEN=... clarity auth login --no-input --profile ci # from the environment
clarity auth login --profile my-website --verify                 # check before saving (one export request)
```

Login uses the same profile selection, falling back to `default` when no current profile is saved, replaces
that profile's token, and makes it current. Ordinary login and `auth status` are local only;
`auth login --verify` and `auth status --verify` each spend one of the project's 10 Export API requests a day.
Prefer the prompt, stdin, or the environment over `--token`, which can end up in shell history.

For CI and agents, set `CLARITY_API_TOKEN` from a secret manager and pass `--no-input`; saving a profile is
optional.

## Profiles

```bash
clarity auth list                          # saved profiles, without tokens (also: config list-profiles)
clarity auth use production                # change the current profile (also: config use-profile)
clarity export --profile staging -o json   # one command against another project (or CLARITY_PROFILE)
clarity auth logout --profile staging      # forget the saved token locally
```

## Where things are stored

| What | Where | Permissions |
| --- | --- | --- |
| Profiles and their tokens (plaintext, not encrypted) | `~/.config/clarity-cli/config.yaml` (`$XDG_CONFIG_HOME/clarity-cli/`, or `CLARITY_CONFIG`) | file `0600` on Unix (Windows: the user's directory ACLs), directory `0700`, atomic writes under a lock |
| Update check cache | `update-check.json` next to the config file | |
| `report-bug` state | `last-failure.json`, `reports.json` next to the config file | `0600` |

Tokens never appear in `auth status`, profile lists, verbose logs, or errors, and are never sent through HTTP
redirects. There is no OS keychain support and no token refresh.

## Environment variables

| Variable | Meaning |
| --- | --- |
| `CLARITY_API_TOKEN` | Project token; overrides saved profiles |
| `CLARITY_PROFILE` | Profile to use |
| `CLARITY_CONFIG` | Full config file path |
| `XDG_CONFIG_HOME` | Base config directory |
| `CLARITY_READ_ONLY` | `1`/`true` blocks local credential changes and self-update (cannot be turned off by a flag) |
| `CLARITY_NO_INPUT` | `1`/`true` disables prompts |
| `CLARITY_QUIET` | `1`/`true` hides informational stderr output |
| `CLARITY_VERBOSE` | `1`/`true` logs method, URL, and status (no tokens or bodies) |
| `CLARITY_NO_UPDATE_NOTIFIER` / `NO_UPDATE_NOTIFIER` | Turn off the daily update notice (also off under `CI`) |
| `CLARITY_NO_BUG_REPORTS` / `NO_BUG_REPORTS` | Turn off `report-bug` and the recording of failed commands |
