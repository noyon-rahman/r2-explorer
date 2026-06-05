# Security policy

## Reporting a vulnerability

R2 Explorer is a client-only app and never sees your credentials, but if you find a vulnerability that could expose user credentials, allow unauthorized access to objects, or otherwise compromise users of the app, please report it privately.

Please use [GitHub's private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability) for this repository, **not** a public issue.

We aim to acknowledge new reports within **3 business days** and to provide a fix or remediation plan within **30 days** for high-severity issues.

## Supported versions

Only the `main` branch is supported. We do not maintain separate security branches for older releases at this time.

## Scope

In-scope:

- Bugs in the application that would expose credentials stored in `localStorage` to other origins
- XSS, prototype pollution, or other injection attacks
- Issues with how presigned URLs are constructed or shared
- Bugs that allow privilege escalation against an R2 bucket

Out of scope:

- Issues that require a malicious browser extension to exploit
- Issues caused by user-misconfigured CORS or overly broad R2 tokens
- Denial-of-service attacks against the user's own browser
