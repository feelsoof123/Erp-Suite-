# Security Policy

## Architecture & Data Privacy

**Enterprise Business Document ERP Suite** is a **local-first, zero-backend** Progressive Web App:

- Business records stay inside the user's browser (`localStorage` and `IndexedDB`).
- There is no central application server, analytics tracker, or telemetry collection.
- Local JSON backups (`ERP_SUITE_BACKUP_V2`) are verified with a **SHA-256** checksum and strict schema validation before restore.
- Optional Google Drive sync uses each user's own OAuth Web Client ID and private `appDataFolder`, with optional client-side encryption (**PBKDF2-SHA256**, 100,000 iterations + **AES-GCM-256**).

## Supported Versions

| Version | Supported |
| --- | --- |
| `3.5.x` | Yes |
| `3.2.x` – `3.4.x` | Upgrade recommended |
| `< 3.2.0` | No |

## Reporting a Vulnerability

If you discover a security or privacy issue (for example: XSS in document rendering, backup parsing flaw, or OAuth token handling issue):

1. **Please do not** post exploit details in a public GitHub issue.
2. Report privately via WhatsApp (`+92 311-1855512`) or contact `@feelsoof123` through [GitHub](https://github.com/feelsoof123).
3. Include:
   - Affected page/file and browser version
   - Steps to reproduce (use dummy data only — never share real client records)
   - Expected vs. actual behavior

We aim to acknowledge reports within **48 hours** and issue a fix promptly.

## User Best Practices

- Keep regular unencrypted local JSON backups in a safe location if you use cloud encryption (forgotten passphrases cannot be recovered).
- Avoid leaving business data in shared/public browsers; export a backup and clear site data after finishing.
- Verify tax/FBR/accounting figures with a qualified accountant before official submission.
