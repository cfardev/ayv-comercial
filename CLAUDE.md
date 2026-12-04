@AGENTS.md

## Commits and PRs

- Do not add Claude's signature: no `Co-Authored-By: Claude ...` trailer in commits and no "Generated with Claude Code" line in PR descriptions.

## Deploy (Railway)

- Service `app` builds from `main` on GitHub with Railpack.
- The API compiles to `apps/api/dist/src/main.js` (not `dist/main.js`); start with `pnpm --filter @ayv-comercial/api run start:prod`.
- Pre-deploy runs only `prisma:migrate`. Never run `prisma:seed` on deploy: it clears every table.
- A crash on startup shows up as a ~5 min healthcheck failure, not a slow build: check the deploy logs first.
