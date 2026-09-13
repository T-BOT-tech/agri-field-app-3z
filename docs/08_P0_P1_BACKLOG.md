# P0 / P1 Backlog

## P0 — Platform readiness

- [x] P0-01 platform foundation and explicit bootstrap
- [x] P0-02 authentication and tenant boundary foundation
- [x] P0-03 idempotent sync contract
- [x] P0-04 mobile sync/session integration foundation
- [x] P0-05 project-scoped farmer/plot operational API
- [x] P0-06 evidence, conflicts, and audit APIs
- [x] P0-07 web operations dashboard API integration and CI
- [ ] P0-08 production OIDC integration and web session boundary
- [ ] P0-09 production evidence object-storage binding and lifecycle validation
- [ ] P0-10 end-to-end field capture → sync → review → report validation

## P1 — Pilot productization

- [ ] Organization/project administration
- [ ] Agent management and assignment
- [ ] Farmer/plot CRUD from the operations dashboard
- [ ] Survey schema/version management
- [ ] Evidence review UI
- [ ] Conflict review UI
- [ ] Audit log UI/export
- [ ] Compliance/report generation
- [ ] Pilot telemetry and KPI instrumentation

## Current gate

P0-07 Web CI is green on the correction branch. The dashboard now typechecks and builds against the project-scoped API layer. Production authentication remains intentionally blocked on provider-specific OIDC configuration; do not add local/password authentication as a workaround.
