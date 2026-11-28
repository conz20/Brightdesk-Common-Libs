# Brightdesk Security Policy

**Repository:** Brightdesk-Common-Libs  
**Owner model:** Owner-controlled; repository access requires explicit approval for this repository and task.

## Supported versions

The Brightdesk 0.1.0 release is in preparation. Security fixes are assessed against the default `main` branch and the exact affected commit. Each shared library release must be traceable to its source revision and locked dependency set.

## Reporting a vulnerability

Do not publish vulnerability details, exploit steps, credentials, private data or unreleased security information in public issues, pull requests, discussions or commits.

- **Public repositories:** Use GitHub's **Security → Report a vulnerability** option only when it is visible and enabled. A `SECURITY.md` file alone does not enable private vulnerability reporting.
- **If private reporting is unavailable:** Request a private reporting route without technical details, exploit code, secrets or sensitive material.
- **Private repositories:** Use an owner-approved private channel. Do not copy private source or build output to an unapproved external service.

No bug bounty or fixed response-time commitment is offered. Use synthetic examples and never attach personal information, tokens, signing keys or recovery codes.

## Scope and dependency safety

This policy covers shared libraries, reusable modules, package exports, data parsers, file handling, authentication/permission helpers, dependencies, build workflows and distributed packages.

Validate untrusted input, file paths, archive contents, serialization boundaries and error handling. Review transitive dependencies and preserve upstream licences and notices. Do not introduce telemetry, advertising, cloud synchronisation, remote AI processing or customer-content uploads into customer-facing Brightdesk products.

## Response and handling

- Treat reports as confidential and share details only with people explicitly approved by the project owner.
- Preserve the minimum non-sensitive evidence needed to reproduce the issue.
- Revoke or rotate exposed credentials; removing them from a later commit is not sufficient.
- Record the affected library/API, dependency version, fix commit and verification.
- Coordinate public disclosure only after the issue and fix have been assessed.

## Repository access

A report, issue, pull request, fork or contribution does not grant repository access. CODEOWNERS requests review but does not enforce it unless a matching branch rule requires code-owner approval.

## Release security

Shared packages must be traceable to a reviewed source commit and dependency set. Retain required third-party notices and generate an SBOM for official product releases that include these libraries. Keep signing keys outside Git.
