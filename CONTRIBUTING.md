# Contributing & Issue Guidelines

Thank you for helping improve **Enterprise Business Document ERP Suite**!

Because this project is licensed as **All Rights Reserved** (see [LICENSE](LICENSE)), please review the guidelines below before submitting feedback or changes.

## Reporting Bugs

Use the **Bug Report** issue template and include:
- The module name (e.g., `invoice.html`, `inventory.html`, `404.html`)
- Browser and device (e.g., Chrome Desktop, Safari iOS)
- Steps to reproduce (use sample/demo data only — never attach real business records)
- Screenshot or console error if available

## Suggesting Features

Use the **Feature Request** template and describe:
- The real business workflow problem it solves
- How it should fit into the A4 print layout or Dashboard
- Any regional/tax formatting considerations (e.g., PKR, NTN/STRN)

## Code Standards (Authorized Contributors)

- **Zero Dependencies:** Pure HTML5, CSS3, and Vanilla JavaScript — no build step required.
- **Offline-First:** New pages or assets must be added to `CORE_ASSETS` in `sw.js`, and `CACHE_NAME` must be bumped on release.
- **A4 Print Safety:** Always verify `@page` single-page print preview after changing styles in `assets/css/erp-style.css`.
- **Formatting:** Follow `.editorconfig` (UTF-8, 2-space indentation, final newline).
- **Testing:** Test with **Load Sample Data** on the Dashboard, then check desktop, mobile, offline reload, and print preview before submitting a PR.

## Local Preview

Because Service Workers require HTTP/HTTPS, serve the folder locally with any static server:

```bash
# Python 3
python -m http.server 8080

# Or VS Code Live Server extension
```

Then open `http://localhost:8080`.
