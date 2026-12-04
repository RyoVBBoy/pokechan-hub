#!/usr/bin/env bash
# Install Playwright's Chromium for CI verification workflows.
# 2026/12/01: the Ubuntu archive mirror timed out fetching font packages (apt exit 100), so the
# single `playwright install --with-deps` step failed and later steps ran without a browser and
# without build artifacts. Same approach as deploy.yml: up to 3 attempts with --with-deps (refreshing
# apt and allowing --fix-missing between them), then the browser binary alone (the GitHub Ubuntu image
# already ships the runtime libraries). Finally the browser must actually launch, otherwise fail.
set -u
for i in 1 2 3; do
  if timeout 240 npx playwright install --with-deps chromium; then deps=ok; break; fi
  echo "playwright install --with-deps failed (attempt $i); refreshing apt and retrying"
  sudo apt-get update -o Acquire::Retries=3 || true
  sleep $((i*15))
done
if [ "${deps:-}" != ok ]; then
  echo "::warning::system dependencies could not be installed; installing the browser binary only"
  npx playwright install chromium || exit 1
fi
node -e "require('playwright').chromium.launch().then(b=>b.close()).then(()=>console.log('chromium launches'),e=>{console.error(e);process.exit(1)})"
