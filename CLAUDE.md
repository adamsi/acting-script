# Workflow

- Commit and push every change directly to `main`.
- Do not create feature branches or pull requests.
- After every push to `main`, wait for the Vercel deployment of that commit to finish and tell the
  user it is live (or that it failed). Check with:
  `gh api repos/adamsi/acting-script/commits/<sha>/statuses --jq '.[]|[.context,.state,.target_url]|@tsv'`
  (newest first; `Vercel` `success` = live, `failure`/`error` = failed, `pending` = still building).
