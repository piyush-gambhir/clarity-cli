package cmd

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

// fakeGH puts a gh stub first on PATH that logs each call and answers
// `issue list` with listJSON; it returns the log path.
func fakeGH(t *testing.T, listJSON string) string {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("shell stub")
	}
	binDir := t.TempDir()
	logPath := filepath.Join(binDir, "calls.log")
	script := `#!/bin/sh
echo "ARGS: $*" >> "` + logPath + `"
case "$1 $2" in
  "issue list") printf '%s' '` + listJSON + `' ;;
  "issue create") cat >> "` + logPath + `"; echo "https://github.com/piyush-gambhir/clarity-cli/issues/42" ;;
  "issue comment") cat >> "` + logPath + `" ;;
esac
`
	if err := os.WriteFile(filepath.Join(binDir, "gh"), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", binDir+string(os.PathListSeparator)+os.Getenv("PATH"))
	return logPath
}

func runCLI(args ...string) (int, string, string) {
	var out, errOut bytes.Buffer
	code := Run(context.Background(), args, strings.NewReader(""), &out, &errOut)
	return code, out.String(), errOut.String()
}

func TestReportBugFilesScrubbedIssueWithLastFailure(t *testing.T) {
	isolate(t)
	t.Setenv("CLARITY_NO_UPDATE_NOTIFIER", "1")
	log := fakeGH(t, `[]`)
	if code, _, _ := runCLI("auth", "use", "jane@example-private.com", "--token", "clarityprivatetoken0123456789"); code == 0 {
		t.Fatal("expected auth use to fail")
	}
	code, out, stderr := runCLI("report-bug", "-t", "auth use fails for https://shop.example-private.com/", "-d", "user bob@acme.com", "-o", "json")
	if code != 0 {
		t.Fatalf("exit %d: %s", code, stderr)
	}
	var res struct{ Action, URL string }
	if err := json.Unmarshal([]byte(out), &res); err != nil || res.Action != "created" || !strings.HasSuffix(res.URL, "/issues/42") {
		t.Fatalf("result = %q (%v)", out, err)
	}
	calls, _ := os.ReadFile(log)
	c := string(calls)
	for _, want := range []string{"issue create -R piyush-gambhir/clarity-cli --title [clarity] auth use fails for <url>",
		"--label agent-report", "clarity auth use <value> --token <value>", "### Error", "not found"} {
		if !strings.Contains(c, want) {
			t.Errorf("gh calls lack %q:\n%s", want, c)
		}
	}
	for _, leak := range []string{"example-private", "bob@", "jane@", "clarityprivatetoken"} {
		if strings.Contains(c, leak) {
			t.Errorf("report leaked %q:\n%s", leak, c)
		}
	}
}

func TestReportBugCommentsOnDuplicateAndDryRunFilesNothing(t *testing.T) {
	isolate(t)
	t.Setenv("CLARITY_NO_UPDATE_NOTIFIER", "1")
	log := fakeGH(t, `[{"number":7,"title":"[clarity] crash on list","url":"https://github.com/piyush-gambhir/clarity-cli/issues/7"}]`)
	if code, out, stderr := runCLI("report-bug", "-t", "crash on list", "--dry-run"); code != 0 || !strings.Contains(out, "Title: [clarity] crash on list") {
		t.Fatalf("dry run: %d %q %q", code, out, stderr)
	}
	if calls, _ := os.ReadFile(log); len(calls) != 0 {
		t.Fatalf("dry run called gh: %s", calls)
	}
	code, out, stderr := runCLI("report-bug", "-t", "crash on list", "-o", "json", "--read-only")
	if code != 0 || !strings.Contains(out, `"commented"`) || !strings.Contains(out, "/issues/7") {
		t.Fatalf("duplicate: %d %q %q", code, out, stderr)
	}
	if calls, _ := os.ReadFile(log); !strings.Contains(string(calls), "ARGS: issue comment 7") || strings.Contains(string(calls), "issue create") {
		t.Fatalf("expected a comment on #7, got:\n%s", calls)
	}
}

func TestReportBugWithoutGHPrintsLink(t *testing.T) {
	isolate(t)
	t.Setenv("CLARITY_NO_UPDATE_NOTIFIER", "1")
	t.Setenv("PATH", t.TempDir()) // no gh on PATH
	code, out, stderr := runCLI("report-bug", "-t", "something broke")
	if code != 0 || !strings.HasPrefix(out, "https://github.com/piyush-gambhir/clarity-cli/issues/new?") {
		t.Fatalf("%d %q %q", code, out, stderr)
	}
}
