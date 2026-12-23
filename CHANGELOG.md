# Changelog

All notable changes to **Enterprise Business Document ERP Suite** are documented in this file.

## [3.2.0] - 2026-12-23

### Added
- **Sync & Backup Status Truthfulness:** Google Drive sync now tracks persistent sync status (`erp_gdrive_last_status`), detects expired/revoked OAuth tokens (`401`/`403`), clears stale session state, and surfaces exact error details in the Drive modal, Dashboard button, and Sidebar backup status.
- **Demo Mode Visual Lock:** Added a persistent warning banner (`#erpDemoBanner`) and topbar badge (`#erpDemoPill`) across all ERP modules whenever Sample Demo Data is active, with a 1-click **Clear Demo Data** action to prevent mixing sample and real business records.
- **PWA Cache Update Prompt:** Updated Service Worker (`sw.js`, cache `erp-suite-v3.2`) to support `SKIP_WAITING` messaging and show an **Update & Reload** banner (`#erpSwUpdateBanner`) whenever a newer release is installed.
- **GitHub Documentation:** Updated `README.md` with a Mermaid architecture diagram, screenshots from `assets/screenshots/`, the `ERP_SUITE_BACKUP_V2` encryption model, and a **Known Limitations & User Responsibility** section.

## [3.1.0] - 2026-12-23

### Added
- **Backup Format `ERP_SUITE_BACKUP_V2`:** Added structural validation (`validateErpBackupStructure`) and SHA-256 payload checksum verification (`verifyErpBackupChecksum`), maintaining backward compatibility with `ERP_SUITE_BACKUP_V1`.
- **Schema Migration & Storage:** Unified `schemaVersion: 1` state management across `localStorage` (`business_document_suite_v2`, `biz_counters_v2`) and `IndexedDB` (`ErpSuiteDB`), plus `BroadcastChannel` (`erp_suite_sync_v1`) multi-tab synchronization.
- **Google Drive Cloud Sync:** Added zero-backend `appDataFolder` backup/restore with optional client-side `PBKDF2` + `AES-GCM-256` encryption.
- **Recycle Bin & Editable PDFs:** Added soft-delete recovery (`erp_recycle_bin_v1`) and ERP-native PDF metadata embedding for re-importing and correcting generated PDFs.

## [2.2.0]

### Added
- Multi-page 15-in-1 ERP Suite (`index.html`, `quotation.html`, `invoice.html`, `proforma-invoice.html`, `purchase-order.html`, `delivery-challan.html`, `fbr-invoice.html`, `production.html`, `inventory.html`, `crm.html`, `accounts.html`, `salary-slip.html`, `expense-voucher.html`, `cash-receipt.html`, `cheque-print.html`, `attendance-sheet.html`).
- A4 single-page print engine, area calculation mode (`in`, `ft`, `mm` to `Sq. Ft.`), and responsive mobile/desktop editor.
