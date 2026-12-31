# Changelog

## [Unreleased]

- ドキュメントを日本語正本へ統一した: `docs/dependencies.md` は日本語版を正本ファイル名、英語版を `.en.md` とし、言語切替・参照リンクを更新した（旧 `.ja.md` は廃止）

### Changed

- 📌 READMEを日本語正本に統一した（日本語を `README.md`、英語を `README.en.md` とし、相互リンクと参照を更新）。

- Add Dependabot (weekly, minor/patch grouped) and a CI dependency
  audit (`npm audit --audit-level=high`) guarded by a lockfile-size
  check, plus dependency update/rollback docs. Override `tmp` to `^0.2.7` so the audit
  passes at the high severity level.
- Broadcast bar and map clock now show the age of the last successful
  fetch when updates stall for over 90 seconds.

## 0.1.0

- Initial release.
