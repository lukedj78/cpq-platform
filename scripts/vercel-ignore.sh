#!/usr/bin/env bash
# Vercel's "Ignored Build Step" (apps/web/vercel.json → ignoreCommand): exit 0 skips the deployment, exit 1 builds it.
# Many pushes here only touch documents, the roadmap, the boards or the tests, which change nothing online. Those skip
# the build, though Vercel still counts them in the free plan's 100 deployments a day; anything else builds. When git
# can't tell what changed (first deployment, history too shallow), it builds.
set -u

previous="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$previous" ] || ! git cat-file -e "${previous}^{commit}" 2>/dev/null; then
  echo "No previous deployment to compare with: building."
  exit 1
fi

cd "$(git rev-parse --show-toplevel)" || exit 1
# What the site is built from: everything but these paths.
if git diff --quiet "$previous" HEAD -- . \
  ':(exclude)docs/**' \
  ':(exclude)roadmap/**' \
  ':(exclude).workflow/**' \
  ':(exclude).github/**' \
  ':(exclude).claude/**' \
  ':(exclude)scripts/**' \
  ':(exclude)**/*.md' \
  ':(exclude)apps/web/e2e/**' \
  ':(exclude)apps/web/test/**' \
  ':(exclude)packages/*/test/**'; then
  echo "Only documents, roadmap, boards, CI or tests changed since ${previous:0:7}: skipping the deployment."
  exit 0
fi
echo "The app changed since ${previous:0:7}: building."
exit 1
