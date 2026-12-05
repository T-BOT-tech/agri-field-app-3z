# Worker deployment

## Repository layout

The Cloudflare Worker configuration is in `worker/wrangler.toml`, and its
workspace package is named `@agri-field/worker`. The repository root is not a
Wrangler project and has no root `wrangler.toml`.

## Supported repository-root command

Install the locked workspace dependencies and deploy the Worker package:

```sh
pnpm install --frozen-lockfile
pnpm run deploy:worker
```

The root `deploy:worker` script delegates to
`pnpm --filter=@agri-field/worker deploy`. The package's deploy script invokes
`wrangler deploy` from the Worker package context, where Wrangler discovers
`worker/wrangler.toml`.

Do not configure Cloudflare Workers Builds to run bare `npx wrangler deploy`
from the monorepo root. That command does not select the Worker package's
configuration. Configure the build command to use `pnpm run deploy:worker`
from the repository root (or use the equivalent package-scoped command).

## Required Cloudflare resources and settings

Before deployment, verify in the Cloudflare dashboard that:

- the Worker build is connected to this repository and the intended branch;
- the build command is `pnpm run deploy:worker`;
- the root directory is the repository root;
- the configured Wrangler version is the repository-pinned version;
- the D1 database and R2 buckets named in `worker/wrangler.toml` exist and
  are the intended non-production/staging resources for a preview deployment;
- required Worker secrets are configured without exposing their values in logs.

## Current configuration is not a staging target

The checked-in `worker/wrangler.toml` currently binds D1 database
`agri-field-db` and R2 buckets `agri-field-evidence` and
`agri-field-db-r2`. The bootstrap safety guard explicitly treats the remote
`agri-field-db` target as production and refuses to bootstrap it. There is no
separate staging environment or staging resource binding in this configuration.

Therefore, do **not** use the current `pnpm run deploy:worker` command as a PR
preview or staging deployment. Before any preview deployment, provision
separate staging D1/R2 resources and add an explicit Wrangler environment whose
bindings point only to those resources. Verify the Cloudflare build is using
that environment. Keep the production binding unchanged, and do not run a
production deployment without separate explicit authorization.

A successful GitHub Actions CI run is not evidence that the Cloudflare build
configuration, credentials, bindings, or deployment succeeded. Verify the
Cloudflare build against the exact commit SHA separately.

## Safety

Do not use this deployment guide as authorization to deploy production. Verify
the target environment and obtain explicit production-deployment approval.
Do not run D1 migrations or ownership backfills as an incidental part of
deploying the Worker.


## Production release workflow

The repository's GitHub Actions production deployment workflow is manual-only.
It requires the operator to dispatch the workflow and explicitly set
`confirm_production_deploy` to `true`. A push or merge to `main` must not
deploy the Worker.

The workflow uses Node.js 24.22.1, the workspace-pinned pnpm version, the
locked dependencies, and the Worker package's pinned Wrangler version through
the root `pnpm run deploy:worker` script.

**The Worker deployment workflow does not apply D1 migrations.** Production
schema migrations and ownership backfills are separate operations requiring
their own exact-schema review, migration plan, backup/restore readiness,
explicit authorization, and post-migration verification. Never combine them
with an ordinary Worker deployment.

A successful PR merge, CI run, Wrangler dry-run, or manual workflow dispatch
with confirmation unset is not authorization to access or change production
resources. Do not dispatch the production workflow unless the operator has
explicitly authorized that exact production deployment.
