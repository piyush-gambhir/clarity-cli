# Microsoft Clarity CLI

A Go command-line interface for Microsoft Clarity: export dashboard metrics, query analytics, find session recordings, and search documentation.

Designed for people and coding agents. Named project profiles, table/JSON/YAML output, shell completion, and a single cross-platform binary. Independent project; not affiliated with Microsoft.

[![CI](https://github.com/piyush-gambhir/clarity-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/piyush-gambhir/clarity-cli/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/piyush-gambhir/clarity-cli)](https://github.com/piyush-gambhir/clarity-cli/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Install a release

```bash
curl -fsSL https://raw.githubusercontent.com/piyush-gambhir/clarity-cli/main/install.sh | sh
```

Installs to `~/.local/bin` by default. Override with `INSTALL_DIR` or pin a release with `VERSION`:

```bash
curl -fsSL https://raw.githubusercontent.com/piyush-gambhir/clarity-cli/main/install.sh | VERSION=v0.1.2 sh
```

Prebuilt macOS/Linux/Windows binaries and checksums are on the [releases page](https://github.com/piyush-gambhir/clarity-cli/releases).

## Install from source

Requires Go 1.27+; this project selects Go 1.27.5, matching the other CLIs in the suite.

```bash
git clone https://github.com/piyush-gambhir/clarity-cli.git
cd clarity-cli/cli-go
make build                 # bin/clarity
make install               # $(go env GOPATH)/bin/clarity
# Or choose the destination:
make install INSTALL_DIR="$HOME/.local/bin"
```

From a checkout, you can also use the standalone release installer:

```bash
sh install.sh
# Optional: VERSION=v0.1.2 INSTALL_DIR="$HOME/.local/bin" sh install.sh
```

The installer supports macOS/Linux amd64 and arm64 and verifies SHA-256 checksums. Windows release archives contain `clarity.exe` (amd64/arm64).

## Updating

```bash
clarity update --check          # compare with the latest release (add -o json for scripts)
clarity update                  # asks "Update now? [Y/n]" in a terminal
clarity update --yes            # no prompt; required with --no-input
```

`clarity update` works on macOS, Linux, and Windows. It downloads this platform's release archive, verifies its SHA-256 checksum against the release's `checksums.txt`, extracts only the `clarity` binary, and replaces the running executable atomically. On Windows the running `clarity.exe` is renamed to `clarity.exe.old` and the new one takes its place; the leftover is deleted on a later start. If the executable's directory is not writable (for example `/usr/local/bin`), nothing changes: re-run with `sudo`, or reinstall with the install script into a writable directory. A copy in a Go bin directory (`$GOBIN`, `$GOPATH/bin`, `~/go/bin`) is a source build, so `update` prints the source update command (`git pull && make install` in your checkout) instead of replacing it. `--read-only` blocks installing; `update --check` stays available.

Release builds check GitHub for a newer release at most once a day and print a short notice on stderr after the command's output:

```text
A new version of clarity is available: v0.1.2 -> v0.1.3
Update with: clarity update
Release notes: https://github.com/piyush-gambhir/clarity-cli/releases/tag/v0.1.3
```

The check runs in the background; a notice for the same release is shown at most once a day. Only the run that makes the day's check may wait for it, at most one second after its own output, so a fast command does not lose the answer; a cached result never waits. It only runs in interactive terminals: never when stderr is not a terminal, when `CI` is set, with `--quiet`/`CLARITY_QUIET`, for development builds, or for `update`, `version`, `completion`, and `help`. Turn it off with `CLARITY_NO_UPDATE_NOTIFIER=1` or `NO_UPDATE_NOTIFIER=1`. The result is cached in `update-check.json` next to the config file, and `clarity update --check` and `clarity update` refresh it so the notice agrees with them; `clarity version` shows the cached latest release without contacting GitHub. The check and `clarity update` read the tag that the `releases/latest` page redirects to rather than calling the GitHub REST API, so shared networks (offices, VPNs, CI runners) do not run into its per-IP rate limit.

## Quick start

An admin generates a token in **Clarity → project → Settings → Data Export → Generate new API token**. Each project needs its own token; there is no documented account-wide API login.

```bash
# Hidden token prompt; saves a local profile, no API request
clarity auth login --profile my-website

# Inspect local configuration without spending API quota
clarity auth status

# Aggregate metrics from the documented REST API
clarity export --days 3 --dimension Device --dimension Country/Region -o json

# Natural-language query through Microsoft's MCP backend
clarity analytics query 'Top pages by rage clicks in the last 3 days' \
  --timezone Asia/Kolkata -o json

# Sample session recordings, not a complete recording export
clarity recordings list --days 7 --device Mobile --rage-clicks --count 25 -o json

clarity docs search 'How do I track custom events?' -o yaml
```

No MCP server, Node.js process, or LLM API key is required. The CLI calls the HTTPS endpoints used by Microsoft's official MCP server directly. Natural-language interpretation happens at Microsoft's backend.

## Commands

| Command | Purpose |
| --- | --- |
| `auth login`, `login` | Save a token from a hidden prompt, environment, or stdin |
| `auth status`, `status` | Inspect credential source; optional `--verify` checks remote access |
| `auth list`, `auth use NAME`, `auth logout` | List, select, and remove local profiles |
| `config show`, `config list-profiles`, `config use-profile NAME` | Configuration aliases consistent with the other CLIs |
| `export` | Aggregate dashboard data for 1–3 days |
| `export dimensions` | List supported dimensions offline |
| `analytics query QUESTION` | Ask a time-scoped analytics question |
| `recordings list` (`sessions list`) | Sample recordings by dates, device, URLs, behavior, and more |
| `recordings filters` | Inspect the JSON filter schema offline |
| `docs search QUESTION` | Search Clarity's documentation |
| `commands resolve -- ARGS` | Show which command and effect arguments would run, offline (for agents) |
| `report-bug` | File a scrubbed bug report on this repository (for agents) |
| `completion bash\|zsh\|fish\|powershell` | Generate shell completion |
| `version` | Version, commit, build date, and the last known latest release |
| `update [--check] [--yes]` | Check for or install the latest release (macOS, Linux, Windows) |

The complete [command and flag reference](docs/commands.md) is generated from the command tree with `make docs`.

## For AI agents

Agents should read [clarity/SKILL.md](clarity/SKILL.md); the LLM manual is [docs/llms.txt](docs/llms.txt).

- Run commands with `-o json --no-input`; data is on stdout, structured errors on stderr.
- `export` allows only 10 requests per project per day: plan dimensions first and never retry in a loop.
- `clarity commands resolve -- <args>` says whether a command line reads or writes, without running it.
- `clarity report-bug -t "what broke"` files a scrubbed, public GitHub issue (with the last failed command
  attached) so agents can report CLI bugs as they hit them. Site URLs, emails, ids, names, and tokens are
  removed first. Preview with `--dry-run`; turn it off with `NO_BUG_REPORTS=1` (all CLIs) or
  `CLARITY_NO_BUG_REPORTS=1`.

## Authentication and profiles

Summary of precedence, profiles, and storage: [docs/CREDENTIALS.md](docs/CREDENTIALS.md).

```bash
clarity auth login --profile production
clarity auth login --profile staging --token-stdin < /path/to/token-file
clarity auth list
clarity auth use production
clarity export --profile staging -o json
clarity auth logout --profile staging
```

Credentials resolve in order: `--token` → `CLARITY_API_TOKEN` → selected saved profile. Profile selection is `--profile` → `CLARITY_PROFILE` → saved current profile. **An environment token overrides a selected profile**; unset it when switching saved project tokens.

Config lives at `~/.config/clarity-cli/config.yaml`, respecting `XDG_CONFIG_HOME`. `CLARITY_CONFIG` overrides the full path. Local writes are locked and atomic. Unix credentials are stored in an owner-readable/writable file (0600); they are plaintext, not encrypted. Windows uses the user's filesystem ACLs. Tokens never appear in `auth status`, profile lists, or verbose request logs.

`auth login --verify` verifies before saving. `auth status --verify` checks the resolved token. Each verification consumes one Export API request; ordinary login/status are local only. Login uses the same profile selection, falling back to `default` when no current profile is saved, replaces that profile's token, and makes it current. Logout removes only the local saved token; revoke or rotate it in Clarity as needed. There is no automatic token refresh.

For CI, set `CLARITY_API_TOKEN` through your secret manager and use `--no-input`; saving a profile is optional. The CLI makes no background authentication calls. Its only background request is the once-a-day GitHub release check, which runs only in interactive terminals and never in CI (see [Updating](#updating)).

| Environment variable | Meaning |
| --- | --- |
| `CLARITY_API_TOKEN` | Project token; overrides saved profile credentials |
| `CLARITY_PROFILE` | Default profile selection |
| `CLARITY_CONFIG` | Full config file path |
| `XDG_CONFIG_HOME` | Base config directory |
| `CLARITY_NO_INPUT` | Disable prompts (`1` or `true`) |
| `CLARITY_QUIET` | Suppress informational stderr messages |
| `CLARITY_VERBOSE` | Log method/URL/status, not headers or request bodies |
| `CLARITY_READ_ONLY` | Block local credential modifications and self-update |
| `CLARITY_NO_UPDATE_NOTIFIER`, `NO_UPDATE_NOTIFIER` | Any non-empty value turns off the update check and notice |
| `CLARITY_NO_BUG_REPORTS`, `NO_BUG_REPORTS` | `1`/`true` turns off `report-bug` and the recording of failed commands |
| `CI` | Any non-empty value turns off the update check and notice |

## Output and automation

`-o table` is the default; `-o json` and `-o yaml` preserve the returned data, including large numeric identifiers. Table output presents export metrics in separate tables and nests variable backend objects as JSON cells. Use JSON for detailed recordings/analytics responses. No response pagination or hidden aggregation is performed.

Data goes to stdout; diagnostics/errors go to stderr. JSON/YAML modes also format errors structurally. Exit status is 0 for success and 1 for failure (2 if the CLI crashes). `--timeout` defaults to 30s. Interrupts cancel API requests. All remote operations are read-only, even when the HTTP method is POST. `--read-only` additionally blocks local profile changes and binary updates; `update --check` remains available.

## Advanced recording filters

```json
{
  "deviceType": ["Mobile"],
  "visitedUrls": [{"url": "/checkout", "operator": "contains"}],
  "javascriptErrors": [""],
  "sessionDuration": {"min": 1, "max": null},
  "scrollDepth": {"min": 50, "max": 100}
}
```

```bash
clarity recordings list --filters-file filters.json \
  --start 2026-09-01 --end 2026-09-08 --count 50 \
  --sort SessionDuration_DESC -o json
clarity recordings filters -o json
```

Dates accept RFC3339 or `YYYY-MM-DD` (midnight UTC). A date-only `--end` means 00:00 UTC on that day, so `--end 2026-09-08` leaves out September 8; use `--end 2026-09-09` to include it. The backend receives both top-level start/end and matching `filters.date`. Without explicit dates, the interval ends now and starts two days earlier. `--days` can change this interval but cannot combine with an explicit start or a file-provided date. Explicit flags override matching file filters. Use `--rage-clicks=false` to explicitly request false. Range filters need both `min` and `max`; either may be null. Supported ranges are nonnegative; percentages must be 0–100. Device values use `PC`, not `Desktop`.

The maximum sample size is 250. Date lookbacks do not extend Clarity's retention or guarantee data availability. These commands return metadata/links/timelines exposed by the backend, not downloadable recording videos or heatmap images.

## API coverage and limits

| Surface | Endpoint | Notes |
| --- | --- | --- |
| Export | `GET https://www.clarity.ms/export-data/api/v1/project-live-insights` | 1–3 days; 10 requests/project/day; max 3 dimensions; 1,000 rows; no pagination |
| Analytics | `POST https://clarity.microsoft.com/mcp/dashboard/query` | Natural-language query plus IANA timezone |
| Recordings | `POST https://clarity.microsoft.com/mcp/recordings/sample` | Dates, filters, numeric sort, count (1–250) |
| Documentation | `POST https://clarity.microsoft.com/mcp/documentation/query` | A focused documentation question |

The MCP-backed endpoints are taken from Microsoft's open-source server and have no separately versioned public REST contract. Their quotas are not assumed to match Export API quotas. The CLI makes no automatic retries, reports 429/Retry-After, and rejects explicit backend error responses even if HTTP returned 200. A successful empty/zero response is preserved; verify unexpected results against the dashboard.

Project/team administration and browser tracking APIs are outside this read-only CLI's scope. Browser APIs must run in your instrumented website, not a terminal.

Upstream references checked 2026-09-20:

- [Data Export API](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api)
- [MCP endpoints](https://github.com/microsoft/clarity-mcp-server/blob/main/src/constants.ts)
- [MCP request bodies](https://github.com/microsoft/clarity-mcp-server/blob/main/src/tools.ts)
- [MCP filters and sort values](https://github.com/microsoft/clarity-mcp-server/blob/main/src/types.ts)

## Development and releases

```bash
make build
make test       # race-enabled tests; mocked HTTP, no Clarity token required
make vet
make docs       # refresh docs/commands.md from actual flags
```

Layout follows the CLI suite: Go implementation in `cli-go/`, user docs in `docs/`, agent skill in `clarity/`, CI/release workflows in `.github/`. Release tags `v*` trigger GoReleaser to produce macOS/Linux/Windows binaries and checksums. Run CI before tagging. No repository, release, remote data, or deployment is created by building locally.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CLAUDE.md](CLAUDE.md), and [the agent skill](clarity/SKILL.md). MIT licensed.

## Website workspace

The product site lives in [`web`](web). From the repository root, run
`make web-dev` for a local preview on port 3000 (Python 3 and npm), or
`make web-check` to check the scripts and links and build the static site in
`web/.output` with Node.js. The website has no runtime dependencies.
