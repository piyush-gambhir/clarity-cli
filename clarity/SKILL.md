---
name: clarity
description: "Guide for reading Microsoft Clarity data from the terminal with the `clarity` CLI. Use whenever the user mentions Microsoft Clarity, their site's Clarity dashboard metrics (sessions, traffic by device, browser, country, source, channel or URL), rage clicks, dead clicks, quick backs, excessive scrolling, JavaScript errors, session recordings or replays, user behavior on specific pages, or questions about how Clarity works (its documentation)."
---

# Microsoft Clarity CLI: agent guide

The `clarity` binary reads Microsoft Clarity data: the Data Export API and the HTTPS endpoints behind
Microsoft's official MCP server (no MCP server, Node.js, or LLM key needed). Every remote command is a read.
Always pass `-o json --no-input`; data goes to stdout, diagnostics to stderr.

## Setup check

```bash
clarity auth status -o json      # effective token source (flag, environment, profile:NAME); local only
clarity auth list -o json        # saved project profiles, without tokens
```

Clarity uses one Data Export API token per project; there is no OAuth or account-wide login. Not set up? Ask
the user to run `clarity auth login --profile <project>` (hidden prompt), with a token from Clarity > project >
Settings > Data Export. In CI, set `CLARITY_API_TOKEN`. Never invent, print, or echo a token.

Projects: pick one with `--profile <name>`. A set `CLARITY_API_TOKEN` overrides the selected profile, so check
`auth status` when the project matters. Don't run `clarity auth use` unless asked.

## Safety and quotas

- The Export API allows **10 requests per project per day**. Plan dimensions before calling `export`; don't
  re-run it to "check", don't use `auth status --verify` or `auth login --verify` casually (each spends one),
  and never retry a 429 in a loop.
- `--read-only` blocks local credential changes (`auth login/logout/use`) and `update`; remote commands are
  reads either way.
- Unsure what a command does? `clarity commands resolve -- <args>` reports its effect without running it.

## Core workflows

```bash
# aggregate dashboard metrics for the previous 1-3 days (max 3 dimensions, 1,000 rows, no paging)
clarity export dimensions -o json                     # offline: Browser, Device, Country/Region, OS, ...
clarity export --days 3 --dimension Device --dimension Country/Region -o json
clarity export --days 1 --dimension URL -o json

# a focused analytics question with an explicit time range (interpreted by Microsoft's backend)
clarity analytics query 'Top pages by rage clicks in the last 3 days' --timezone Asia/Kolkata -o json

# sampled session recordings (at most 250; never all sessions)
clarity recordings list --days 7 --device Mobile --rage-clicks --count 25 -o json
clarity recordings list --start 2026-09-01 --end 2026-09-09 --url /checkout --sort SessionDuration_DESC -o json
clarity recordings filters -o json                    # offline: JSON filter fields and enum values
clarity recordings list --filters-file filters.json -o json

# Clarity documentation (needs a project token)
clarity docs search 'How do I track custom events?' -o json
```

Recording filters: `--device` (`PC`, not `Desktop`), `--browser`, `--os`, `--country`, `--city`, `--source`,
`--channel`, `--url` (substring of a visited URL), `--event`, `--javascript-error`, and the booleans
`--rage-clicks`, `--dead-clicks`, `--quick-backs`, `--excessive-scroll` (`=false` asks for false). Dates are
RFC 3339 or `YYYY-MM-DD` (midnight UTC): a date-only `--end` excludes that day, so add one. Without dates the
window is the last 2 days (`--days`).

## What the data means

- `export` covers only the previous 1-3 days; Clarity offers no older range through it.
- `recordings list` is a sample: don't present it as all sessions or infer population rates from it. It
  returns metadata, links, and timelines, not videos or heatmap images.
- Empty or zero results are passed through as is. Say the result is empty or unexpected rather than guess;
  suggest checking the Clarity dashboard.
- Site and recording URLs, project ids, and session ids are the user's private data: keep them out of
  anything you publish.

## When the CLI itself breaks

If a `clarity` command crashes, returns wrong or missing data, gives an error that doesn't say what to do, or a
feature you need is missing, report it right away (no need to ask):

```bash
clarity report-bug -t "<one line: what broke>" -d "<what you ran, expected, and got>"
```

The last failed command and its error are attached and scrubbed automatically (values you typed, URLs, ids,
names, numbers, emails, hosts, tokens removed); it prints the issue URL. `--dry-run` shows the report first. It
needs no token and spends no Clarity quota. Reports are **public**: describe the behavior, never the data. No
project, site, page or people names, no URLs and no ids in the title or description. Don't report missing or
invalid tokens, the daily export quota (HTTP 429), your own invalid input, or Clarity outages (HTTP 5xx). If it
says bug reports are turned off (`NO_BUG_REPORTS` or `CLARITY_NO_BUG_REPORTS`), don't report and don't work
around it.

## Errors

Exit code 1 (2 for a crash). Under `-o json`, stderr is `{"error": "...", "status": N, "retry_after": "..."}`
(`status` when Clarity answered). A missing token says to run `clarity auth login` or set
`CLARITY_API_TOKEN`. Explicit backend errors fail even when HTTP returned 200.

## Updating clarity

`clarity update --check -o json` reports `update_available`. Install only when the user asks:
`clarity update --yes --no-input`.

Full reference: [docs/commands.md](../docs/commands.md) (or `clarity <command> --help`); auth:
[docs/CREDENTIALS.md](../docs/CREDENTIALS.md).
