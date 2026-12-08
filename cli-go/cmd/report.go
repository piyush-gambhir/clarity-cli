package cmd

import (
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/piyush-gambhir/clarity-cli/cli-go/internal/build"
	"github.com/piyush-gambhir/clarity-cli/cli-go/internal/config"
	"github.com/piyush-gambhir/clarity-cli/cli-go/internal/report"
	"github.com/spf13/cobra"
	"github.com/spf13/pflag"
)

// reportRepo receives bug reports.
const reportRepo = "piyush-gambhir/clarity-cli"

// recentFailure is how old the last failure may be and still be attached by default.
const recentFailure = 15 * time.Minute

// reportHosts are public hosts that are the same for every user (the Export
// API and MCP backend hosts; paths, which hold project and session ids, are
// always dropped). Not clarity.ms: its subdomains may be project-specific, and
// the user's own site URLs identify them, so both are scrubbed.
var reportHosts = []string{"www.clarity.ms", "clarity.microsoft.com", "github.com"}

func (a *app) reportConfig() report.Config {
	var dir string
	if p, err := config.Path(); err == nil {
		dir = filepath.Dir(p)
	}
	return report.Config{
		App:          "clarity",
		Repo:         reportRepo,
		Dir:          dir,
		Version:      build.Version,
		Commit:       build.Commit,
		Auth:         a.reportAuthType(),
		AllowedHosts: reportHosts,
	}
}

// reportAuthType names the auth method in use, never a credential. Clarity has
// one method: a per-project Data Export API token.
func (a *app) reportAuthType() string {
	cfg, _, err := a.load()
	if err != nil {
		return ""
	}
	if _, _, err := cfg.Resolve(a.profile, a.token); err != nil {
		return ""
	}
	return "api_token"
}

func (a *app) reportBugCmd() *cobra.Command {
	var title, desc string
	var noLast, last, dryRun bool
	c := &cobra.Command{
		Use:     "report-bug",
		Aliases: []string{"bug", "report"},
		Short:   "Report a bug in this CLI to its maintainers (scrubbed GitHub issue)",
		Long: `Report a bug in this CLI as a GitHub issue on ` + reportRepo + `.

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
not blocked by --read-only.`,
		Example: `  clarity report-bug -t "export ignores --dimension" -d "Ran export --days 1 --dimension browser; rows were not split"
  clarity report-bug -t "crash on recordings list" --dry-run`,
		Args: cobra.NoArgs,
		RunE: func(cmd *cobra.Command, args []string) error {
			rc := a.reportConfig()
			r := report.Report{Title: title, Description: desc}
			if !noLast {
				f, err := report.LastFailure(rc)
				switch {
				case err == nil && (last || failedRecently(f.At)):
					r.Failure = f
				case last:
					return err
				}
			}
			machine := a.format == "json" || a.format == "yaml"
			if dryRun {
				t, body := report.Preview(rc, r)
				if machine {
					return a.print(map[string]any{"title": t, "body": body, "repo": rc.Repo})
				}
				fmt.Fprintf(a.out, "Title: %s\n\n%s", t, body)
				return nil
			}
			res, err := report.Submit(rc, r)
			if err != nil {
				return err
			}
			switch res.Action {
			case "created":
				a.info("Filed %s", res.URL)
			case "commented":
				a.info("An open report has the same title; added this occurrence to %s", res.URL)
			default:
				a.info("GitHub CLI (gh) is not available or not signed in. Open this link to file the report:")
			}
			if machine {
				return a.print(res)
			}
			fmt.Fprintln(a.out, res.URL)
			return nil
		},
	}
	c.Flags().StringVarP(&title, "title", "t", "", "One line: what broke (required)")
	c.Flags().StringVarP(&desc, "description", "d", "", "What you ran, what you expected, what happened instead")
	c.Flags().BoolVar(&last, "last", false, "Attach the last failed command even if it is older than 15 minutes")
	c.Flags().BoolVar(&noLast, "no-last", false, "Do not attach the last failed command")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "Show the report without filing it")
	c.MarkFlagsMutuallyExclusive("last", "no-last")
	return c
}

func failedRecently(at string) bool {
	t, err := time.Parse(time.RFC3339, at)
	return err == nil && time.Since(t) < recentFailure
}

// maskedCommandLine renders args with every value replaced, for bug reports,
// and returns the values so they can be removed from the error text too.
func maskedCommandLine(root *cobra.Command, args []string) (string, []string) {
	cur := root
	isCommand := func(word string, _ int) bool {
		for _, c := range cur.Commands() {
			if c.Name() == word || slices.Contains(c.Aliases, word) {
				cur = c
				return true
			}
		}
		return false
	}
	takesValue := func(name string) bool {
		for c := cur; c != nil; c = c.Parent() {
			for _, fs := range []*pflag.FlagSet{c.Flags(), c.PersistentFlags()} {
				var f *pflag.Flag
				if len(name) == 1 {
					f = fs.ShorthandLookup(name)
				} else {
					f = fs.Lookup(name)
				}
				if f != nil {
					return f.NoOptDefVal == ""
				}
			}
		}
		return false
	}
	return report.MaskArgsValues("clarity", args, isCommand, takesValue)
}

// recordFailure keeps a scrubbed copy of a failed command for report-bug.
func (a *app) recordFailure(root *cobra.Command, args []string, err error) {
	if len(args) > 0 && (args[0] == "report-bug" || args[0] == "bug" || args[0] == "report") {
		return
	}
	rc := a.reportConfig()
	masked, values := maskedCommandLine(root, args)
	rc.Values = values
	report.RecordFailure(rc, masked, err)
}

// crashed is printed when a command panics. The hint to report it is left
// out when bug reporting is turned off.
func crashed(r any) string {
	msg := fmt.Sprintf("clarity crashed: %v\n", strings.TrimSpace(fmt.Sprint(r)))
	if off, _ := report.Disabled("clarity"); !off {
		msg += "This is a bug. Report it (details are scrubbed first):\n  clarity report-bug -t \"crash: <what you ran>\"\n"
	}
	return msg
}
