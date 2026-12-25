# Changelog

## [Unreleased]

- Add Dependabot (weekly, minor/patch grouped) and a CI dependency
  audit (`npm audit --audit-level=high`) guarded by a lockfile-size
  check, plus dependency update/rollback docs. Override `tmp` to `^0.2.7` so the audit
  passes at the high severity level.
- Broadcast bar and map clock now show the age of the last successful
  fetch when updates stall for over 90 seconds.

## 0.1.0

- Initial release.
