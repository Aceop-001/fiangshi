# Scheduled ALLOW-only census refresh (Windows Task Scheduler, every 36 h; installed 2026-11-24).
# Runs scripts/refresh-allow.ts with a 60-credit budget and a 100-credit floor; it commits only when the test suite is
# green and pushes main, which redeploys the API and the site. Every run appends to data\refresh-allow-scheduled.log.
# Refuses to run (and changes nothing) unless the repository is on a clean main branch.
# "Continue", not "Stop": git writes progress ("From https://...") to stderr, which Windows PowerShell turns into a
# terminating error under "Stop" whenever the pull fetches anything (2026-12-03). Each step checks $LASTEXITCODE instead.
$ErrorActionPreference = "Continue"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
$log = Join-Path $repo "data\refresh-allow-scheduled.log"
New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
function Write-Log([string]$m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ"), $m) }

Write-Log "start"
$branch = (git branch --show-current).Trim()
$dirty = git status --porcelain --untracked-files=no
if ($branch -ne "main") { Write-Log "skipped: on branch '$branch', not main"; exit 2 }
# A run cut off mid-way (sleep, shutdown) leaves the credits it spent in artifacts/costs.md and nothing else.
# Commit that ledger so the spend stays on record, instead of skipping every later run until someone notices.
if ($dirty -and (@($dirty) | Where-Object { $_ -notmatch 'artifacts/costs\.md$' }).Count -eq 0) {
  git add artifacts/costs.md
  git commit -q -m "costs: Surf credits spent by an interrupted ALLOW refresh" 2>&1 | ForEach-Object { Write-Log "git: $_" }
  Write-Log "committed the cost ledger left by an interrupted run"
  $dirty = git status --porcelain --untracked-files=no
}
if ($dirty) { Write-Log "skipped: uncommitted changes in tracked files"; exit 2 }
git pull --ff-only origin main 2>&1 | ForEach-Object { Write-Log "git: $_" }
if ($LASTEXITCODE -ne 0) { Write-Log "skipped: git pull failed"; exit 2 }
npx tsx scripts/refresh-allow.ts --budget 60 --floor 100 --commit --push *>> $log
$code = $LASTEXITCODE
Write-Log "exit $code"
exit $code
