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

A successful GitHub Actions CI run is not evidence that the Cloudflare build
configuration, credentials, bindings, or deployment succeeded. Verify the
Cloudflare build against the exact commit SHA separately.

## Safety

Do not use this deployment guide as authorization to deploy production. Verify
the target environment and obtain explicit production-deployment approval.
Do not run D1 migrations or ownership backfills as an incidental part of
deploying the Worker.
