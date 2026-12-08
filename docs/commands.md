# Clarity CLI command reference

Generated from the command tree. Run `make docs` to refresh.

Global flags apply to every command.

```text
      --no-input[=true|false]    Disable interactive prompts
  -o, --output string            Output format: table, json, yaml (default "table")
      --profile string           Named project profile (or CLARITY_PROFILE)
  -q, --quiet[=true|false]       Suppress informational stderr output
      --read-only[=true|false]   Also block local credential changes and self-update
      --timeout duration         HTTP request timeout (default 30s)
      --token string             API token override (prefer CLARITY_API_TOKEN or auth login)
  -v, --verbose[=true|false]     Log request method, URL, and status to stderr (no tokens/bodies)
```

## clarity

Microsoft Clarity analytics and session recordings from your terminal

Read Microsoft Clarity data using project API tokens.
Export dashboard metrics, query analytics, find session recordings, and search documentation.
All remote operations are read-only. Profiles store one token per project.

```text
clarity
```

## clarity analytics

Query analytics through the endpoints used by Microsoft's MCP server

```text
clarity analytics
```

## clarity analytics query

Ask a focused analytics question with an explicit time range

```text
clarity analytics query QUESTION [flags]
```

```bash
  clarity analytics query 'Top pages by rage clicks in the last 3 days' --timezone Asia/Kolkata -o json
```

```text
      --timezone string   IANA timezone used to interpret the query (default "UTC")
```

## clarity auth

Manage project tokens and named profiles

```text
clarity auth
```

## clarity auth list

List saved project profiles, without tokens

```text
clarity auth list
```

## clarity auth login

Save a project token (hidden prompt, environment, or stdin)

Save a token generated in Clarity → Settings → Data Export.
This saves locally without making an API request unless --verify is set.
--verify consumes one Export API request; that API allows 10 per project per day.
Without --profile or CLARITY_PROFILE, the token goes to the current profile ("default" if none is set).
An existing profile's token is replaced, and the profile becomes current.

```text
clarity auth login [flags]
```

```bash
  clarity auth login --profile website
  clarity auth login --profile website --token-stdin < token.txt
  CLARITY_API_TOKEN=... clarity auth login --no-input --profile website
```

```text
      --token-stdin[=true|false]   Read token from stdin
      --verify[=true|false]        Verify remotely before saving (uses one export request)
```

## clarity auth logout

Remove a saved token locally; does not revoke it at Microsoft

```text
clarity auth logout
```

## clarity auth status

Show credential source without revealing the token

```text
clarity auth status [flags]
```

```text
      --verify[=true|false]   Check remote access (uses one export request)
```

## clarity auth use

Set the default project profile

```text
clarity auth use NAME
```

## clarity commands

Offline command discovery for agents

```text
clarity commands
```

## clarity commands resolve

Show the command, effect and flags that arguments would run, without running them

```text
clarity commands resolve -- <arguments>
```

```bash
  clarity commands resolve -- export --days 1
```

## clarity completion

Generate shell completion script

```text
clarity completion [bash|zsh|fish|powershell]
```

## clarity config

Inspect configuration and select profiles

```text
clarity config
```

## clarity config list-profiles

List saved project profiles, without tokens

```text
clarity config list-profiles
```

## clarity config show

Show credential source without revealing the token

```text
clarity config show [flags]
```

```text
      --verify[=true|false]   Check remote access (uses one export request)
```

## clarity config use-profile

Set the default project profile

```text
clarity config use-profile NAME
```

## clarity docs

Search Microsoft Clarity documentation

```text
clarity docs
```

## clarity docs search

Retrieve documentation snippets (requires a project token)

```text
clarity docs search QUESTION
```

## clarity export

Export dashboard metrics for the previous 1–3 days

Download aggregate dashboard data from the documented Export API.
Limits: 10 requests/project/day; previous 1–3 days; up to 3 dimensions;
1,000 rows without pagination. Times are UTC. No automatic retries.

```text
clarity export [flags]
```

```bash
  clarity export --days 3 --dimension Device --dimension Country/Region -o json
```

```text
      --days int            Lookback window in days (1, 2, or 3) (default 1)
      --dimension strings   Group by dimension; repeat up to 3 times (see export dimensions)
```

## clarity export dimensions

List supported export dimensions (offline)

```text
clarity export dimensions
```

## clarity login

Save a project token (hidden prompt, environment, or stdin)

Save a token generated in Clarity → Settings → Data Export.
This saves locally without making an API request unless --verify is set.
--verify consumes one Export API request; that API allows 10 per project per day.
Without --profile or CLARITY_PROFILE, the token goes to the current profile ("default" if none is set).
An existing profile's token is replaced, and the profile becomes current.

```text
clarity login [flags]
```

```bash
  clarity auth login --profile website
  clarity auth login --profile website --token-stdin < token.txt
  CLARITY_API_TOKEN=... clarity auth login --no-input --profile website
```

```text
      --token-stdin[=true|false]   Read token from stdin
      --verify[=true|false]        Verify remotely before saving (uses one export request)
```

## clarity recordings

Find sampled session recordings and interaction timelines

```text
clarity recordings
```

## clarity recordings filters

List supported JSON filter fields and enum values (offline)

```text
clarity recordings filters
```

## clarity recordings list

List up to 250 sampled recordings

List sampled recordings using Microsoft's MCP backend. This is not a full recording export.
Defaults to the previous 2 days. Dates accept RFC3339 or YYYY-MM-DD (midnight UTC).
--filters-file accepts a JSON filters object; explicit flags override matching fields.
Use recordings filters for the accepted schema. Range objects require min and max (number or null).

```text
clarity recordings list [flags]
```

```bash
  clarity recordings list --days 7 --device Mobile --rage-clicks -o json
  clarity recordings list --start 2026-09-01 --end 2026-09-08 --count 25
  clarity recordings list --filters-file filters.json -o yaml
```

```text
      --browser stringArray             Filter by browser (repeat flag for multiple values)
      --campaign stringArray            Filter by campaign (repeat flag for multiple values)
      --channel stringArray             Filter by channel (repeat flag for multiple values)
      --city stringArray                Filter by city (repeat flag for multiple values)
      --count int                       Number of sampled recordings (1–250) (default 100)
      --country stringArray             Filter by country (repeat flag for multiple values)
      --days int                        Lookback days; used when start is not specified (default 2)
      --dead-clicks[=true|false]        Filter sessions by dead-clicks; explicit =false is supported
      --device stringArray              Filter by device (repeat flag for multiple values)
      --end string                      End date/time sent to Clarity (default: now)
      --event stringArray               Filter by event (repeat flag for multiple values)
      --excessive-scroll[=true|false]   Filter sessions by excessive-scroll; explicit =false is supported
      --filters-file string             JSON filters file, or - for stdin
      --javascript-error stringArray    Filter by javascript-error (repeat flag for multiple values)
      --medium stringArray              Filter by medium (repeat flag for multiple values)
      --os stringArray                  Filter by os (repeat flag for multiple values)
      --quick-backs[=true|false]        Filter sessions by quick-backs; explicit =false is supported
      --rage-clicks[=true|false]        Filter sessions by rage-clicks; explicit =false is supported
      --sort string                     Sort: SessionStart_DESC, SessionStart_ASC, SessionDuration_ASC, SessionDuration_DESC, SessionClickCount_ASC, SessionClickCount_DESC, PageCount_ASC, PageCount_DESC (default "SessionStart_DESC")
      --source stringArray              Filter by source (repeat flag for multiple values)
      --start string                    Start date/time, inclusive interval boundary sent to Clarity
      --state stringArray               Filter by state (repeat flag for multiple values)
      --url string                      Match a substring of a visited URL
```

## clarity report-bug

Report a bug in this CLI to its maintainers (scrubbed GitHub issue)

Report a bug in this CLI as a GitHub issue on piyush-gambhir/clarity-cli.

Use it when the CLI itself misbehaves: a crash, wrong or missing output, a
confusing error, a flag that does not work, or a missing feature you needed.
Not for token problems, typos, the 10-requests-a-day export quota or Clarity outages.

The last failed clarity command (if it failed in the last 15 minutes) is attached
automatically. Everything is scrubbed before it leaves your machine: the
command keeps only its words and flag names, and tokens, emails, URLs (your
site and recording URLs included), hosts, IPs, ids and quoted text are removed
from the error and from your title and description, as are the values you
typed if the server echoes them back. The report includes the CLI version, OS
and auth method, never your project, sites or account.

Reports are public. To turn reporting off, set NO_BUG_REPORTS=1 (every CLI by
this author) or CLARITY_NO_BUG_REPORTS=1 (this one): nothing is recorded and
report-bug refuses to file.

Filed with the GitHub CLI (gh) when it is installed and signed in; an open
report with the same title gets a comment instead of a duplicate. Without gh,
a prefilled link to open the issue is printed. At most 5 reports a day.
--dry-run shows the report without filing it. Needs no Clarity token and is
not blocked by --read-only.

```text
clarity report-bug [flags]
```

```bash
  clarity report-bug -t "export ignores --dimension" -d "Ran export --days 1 --dimension browser; rows were not split"
  clarity report-bug -t "crash on recordings list" --dry-run
```

```text
  -d, --description string     What you ran, what you expected, what happened instead
      --dry-run[=true|false]   Show the report without filing it
      --last[=true|false]      Attach the last failed command even if it is older than 15 minutes
      --no-last[=true|false]   Do not attach the last failed command
  -t, --title string           One line: what broke (required)
```

## clarity status

Show credential source without revealing the token

```text
clarity status [flags]
```

```text
      --verify[=true|false]   Check remote access (uses one export request)
```

## clarity update

Check for or install the latest release

Check for or install the latest clarity release from GitHub.

update downloads this platform's release archive (tar.gz on macOS and Linux, zip
on Windows), verifies its SHA-256 checksum against the release's checksums.txt,
and replaces the running executable. On Windows the running clarity.exe is renamed
to clarity.exe.old and the leftover is removed on a later start. In a terminal it
asks before installing; --yes skips the prompt and is required with --no-input.
If the executable's directory is not writable, nothing changes: re-run with sudo
or reinstall with the install script into a writable directory. A build in a Go
bin directory ($GOBIN, $GOPATH/bin, ~/go/bin) is not replaced; update prints the
source install command instead. --check only reports and works with --read-only.
Both record the latest release for the update notice.

Update notice: at most once a day, in an interactive terminal, clarity checks
GitHub for a newer release in the background and prints a short notice on stderr
after the command's output. If the command finishes first, it waits at most one
second for that day's answer; otherwise it never delays output. It never runs
when stderr is not a terminal, when CI is set, with --quiet, for development
builds, or for update, version, completion, and help. Turn it off with
CLARITY_NO_UPDATE_NOTIFIER=1 or NO_UPDATE_NOTIFIER=1.

```text
clarity update [flags]
```

```bash
  clarity update --check
  clarity update --check -o json
  clarity update --yes
```

```text
      --check[=true|false]   Only report the latest release (always queries GitHub)
  -y, --yes[=true|false]     Install without asking for confirmation
```

## clarity version

Print build information

Print build information. When an earlier update check found the latest release, also show it and whether an update is available (from the cache only, never the network).

```text
clarity version
```
