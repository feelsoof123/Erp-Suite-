
<div align="center">

# 🏢 Enterprise Business Document ERP Suite

**A complete, offline-first, A4-perfect Business Document Generation System**

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-Open_Website-174a83?style=for-the-badge)](https://feelsoof123.github.io/Erp-Suite-/)

[![Version](https://img.shields.io/badge/Version-3.5.0--pwa-059669?style=for-the-badge)](CHANGELOG.md)
[![License](https://img.shields.io/badge/License-All_Rights_Reserved-dc2626?style=for-the-badge)](LICENSE)
[![No Dependencies](https://img.shields.io/badge/Dependencies-Zero_(Vanilla_JS)-f59e0b?style=for-the-badge)](#)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_Ready-0284c7?style=for-the-badge)](manifest.json)

> **Created & Maintained by:** [Shaiekh Fielsouf Ansari](https://github.com/feelsoof123) · `feelsoof123`

</div>


---

## 📋 Overview

A complete, responsive, enterprise-grade **15-in-1 Commercial Business Document, HR & Management ERP System** built with pure HTML5, CSS3, and modern Vanilla JavaScript — zero frameworks, zero dependencies.

| ✅ Feature | Detail |
|---|---|
| 🖥️ Works Offline | 100% client-side, no server required |
| 💾 Auto-Save | All data saved in `localStorage` automatically |
| 🖨️ A4 Print Perfect | Single-page guaranteed, no cutoffs |
| 📱 Fully Responsive | Desktop, Tablet & Mobile optimized |
| 🔒 Private | No data ever sent to any server |
| ⚡ Fast | Instant load, no build step needed |

---

## 📸 Screenshots

| Dashboard & Live Analytics | A4 Quotation / Document Print Preview |
|---|---|
| ![ERP Suite Dashboard](assets/screenshots/01-dashboard.png) | ![A4 Quotation Preview](assets/screenshots/02-quotation-preview.png) |

> 💡 **Try it instantly:** Click **Load Sample Data** on the Dashboard to explore live KPIs, charts, inventory, and A4 previews. A persistent **DEMO MODE** banner prevents mixing sample data with real business records.

---

## 🏗️ Architecture & Data Flow

```mermaid
flowchart LR
    UI["Browser UI (18 Module Pages)"] <--> Core["erp-core.js (State & Calculations)"]
    Core <--> LS["localStorage + IndexedDB (ErpSuiteDB)"]
    Core <--> BC["BroadcastChannel (Multi-Tab Sync)"]
    UI <--> SW["Service Worker (sw.js · erp-suite-v3.5)"]
    SW <--> Cache["Offline App Shell Cache"]
    Core <-->|"Optional OAuth2 (drive.appdata)"| Drive["Google Drive appDataFolder"]
```

- **Local-First Persistence:** All business state (`business_document_suite_v2`, counters, `ErpSuiteDB` IndexedDB store, and `erp_recycle_bin_v1`) lives in the user's browser.
- **PWA Offline Shell:** `sw.js` (`erp-suite-v3.5`) caches core HTML/CSS/JS assets for offline operation and prompts users with an **Update & Reload** banner whenever a new version is deployed.
- **Zero-Backend Cloud Sync (Optional):** Users can connect their own Google OAuth Web Client ID to store and restore `erp-suite-cloud-backup.json` inside their private Google Drive `appDataFolder`, with real-time sync status and token-expiry detection.

---

## 🔐 Backup & Encryption Model (`ERP_SUITE_BACKUP_V2`)

- **Integrity Verification:** Local JSON backups (`ERP_SUITE_BACKUP_V2`) include a SHA-256 payload checksum (`verifyErpBackupChecksum`) and strict structural validation (`validateErpBackupStructure`) before any restore overwrites existing data.
- **Optional Zero-Knowledge Cloud Encryption:** When a passphrase is provided for Google Drive sync, the payload is encrypted client-side using **Web Crypto API**:
  - **Key Derivation:** `PBKDF2` (`SHA-256`, `100,000` iterations, random 16-byte salt)
  - **Cipher:** `AES-GCM` (`256-bit`, random 12-byte IV)
- **Important:** Because encryption is zero-knowledge and client-side, **forgotten passphrases cannot be recovered**. Always keep an unencrypted local JSON backup in a safe location if you use cloud encryption.

---

## ⚠️ Known Limitations & User Responsibility

- **Browser Storage Scope:** Clearing browser site data/cache or using Incognito/Private mode can erase `localStorage` and `IndexedDB`. Export regular JSON backups or enable Google Drive Sync.
- **Single-Browser Concurrency:** While `BroadcastChannel` syncs state across tabs, avoid running simultaneous stock-deducting operations (`Finalize & Sync Invoice`) across multiple open tabs at the exact same moment.
- **Shared PCs:** On public or shared computers, always clear local browser data after exporting your backup so the next user cannot view your records.
- **Tax & Accounting Verification:** FBR / GST calculations, rounding, and ledger summaries are provided as operational aids; business owners remain responsible for verifying tax filings and statutory compliance with a qualified accountant.

---

## 📁 Project File Tree

```
Erp-Suite-/
│
├── 📄 index.html                  ← Dashboard / Main Hub (root)
├── 📄 404.html                    ← Interactive 404 Page (redirects legacy links + mini-game)
├── 📄 manifest.json               ← PWA Web App Manifest (with shortcuts & screenshots)
├── ⚙️  sw.js                       ← Service Worker (Offline Cache v3.5)
├── 🖼️  favicon.ico                 ← Root Browser Tab Icon
├── 🖼️  og-image.png                ← Social Share Preview Image (root)
├── 📄 robots.txt                  ← Search Engine Crawl Rules
├── 📄 sitemap.xml                 ← XML Sitemap (all 19 routes)
├── 📄 .nojekyll                   ← Disables Jekyll on GitHub Pages
├── 📄 .gitignore                  ← Git Ignore Rules
├── 📄 .editorconfig               ← Editor Formatting Standards
├── 📄 LICENSE                     ← Copyright & License Terms
├── 📄 SECURITY.md                 ← Security Policy & Disclosure Guide
├── 📄 CONTRIBUTING.md             ← Contribution & Issue Guide
├── 📄 CHANGELOG.md                ← Release History
├── 📄 README.md                   ← Documentation
│
├── 📁 .github/                    ← GitHub Templates & CI Checks
│   ├── PULL_REQUEST_TEMPLATE.md
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   ├── feature_request.md
│   │   └── config.yml
│   └── workflows/
│       └── pages-health.yml       ← Automated link, JSON & HTML health check
│
├── 📁 pages/                      ← 18 ERP Module Pages
│   ├── quotation.html             ← Quotation / Price Estimate Maker
│   ├── invoice.html               ← Tax / Sales Invoice Generator
│   ├── proforma-invoice.html      ← Proforma Invoice (International Trade)
│   ├── purchase-order.html        ← Purchase Order (PO) for Vendors
│   ├── delivery-challan.html      ← Delivery Challan / Dispatch Note
│   ├── fbr-invoice.html           ← FBR Tax Invoice (Pakistan NTN/STRN)
│   ├── production.html            ← Production / Job Card Management
│   ├── inventory.html             ← Inventory / Stock Management
│   ├── crm.html                   ← CRM / Leads & Customer Pipeline
│   ├── accounts.html              ← Accounts / Payment Ledger
│   ├── hr.html                    ← HR Management & Payroll
│   ├── salary-slip.html           ← Employee Salary Slip & Payroll
│   ├── expense-voucher.html       ← Business Expense Voucher & Approval
│   ├── cash-receipt.html          ← Cash Receipt / Payment Raseed
│   ├── cheque-print.html          ← Bank Cheque Printing & Counterfoil
│   ├── attendance-sheet.html      ← Monthly Staff Attendance Register
│   ├── reports.html               ← Business Analytics & Reports
│   └── archive.html               ← Searchable Document Archive
│
└── 📁 assets/                     ← Styles, Scripts, Images & Icons
    ├── css/
    │   └── erp-style.css          ← Global Stylesheet (A4, Print, Responsive)
    ├── js/
    │   └── erp-core.js            ← Core Engine (all logic, rendering, state)
    ├── images/
    │   └── Developer.png          ← Developer Card Portrait Photo
    ├── icons/
    │   ├── favicon.png            ← High-res PNG Favicon (64×64)
    │   ├── apple-touch-icon.png   ← iOS Home Screen Icon (180×180)
    │   ├── icon-192.png           ← PWA Icon (192×192)
    │   └── icon-512.png           ← PWA Icon (512×512)
    └── screenshots/
        ├── 01-dashboard.png
        └── 02-quotation-preview.png
```

---

## 🌟 Modules & Features

### 📄 1. Quotation Maker (`quotation.html`)
- Commercial estimate generation with auto-numbering (`QT-001`, `QT-002` …)
- Validity date tracking, client contact directory, and itemized line items
- **📎 Attachment Engine:** Attach images, drawings, and spec sheets — prints as a professional Annexure page (only when attachments exist — no blank extra page)
- **⚡ 1-Click Convert to Tax Invoice** — promotes approved quotation instantly

### 🧾 2. Tax / Sales Invoice (`invoice.html`)
- Official Tax / Commercial invoice with auto-numbering (`INV-001`)
- **Payment Badges:** `UNPAID` 🔴 · `PARTIAL` 🟡 · `PAID` 🟢
- Advance tracking, balance due auto-calculation, bank wire instructions (IBAN)
- **⚡ 1-Click Convert to Delivery Challan**

### 📋 3. Proforma Invoice (`proforma-invoice.html`)
- International trade / pre-shipment invoice (`PI-001`)
- Expiry date, country of origin, trade terms (FOB / CIF / Ex-Works)
- SWIFT code + IBAN for international wire payments
- **⚡ 1-Click Convert to Final Tax Invoice**

### 📦 4. Purchase Order (`purchase-order.html`)
- Formal vendor PO with auto-numbering (`PO-001`)
- Supplier directory integration, delivery deadline, ship-to warehouse routing
- Dual approval signatures: *Prepared By* & *Approved / Authorized By*

### 🚚 5. Delivery Challan / Dispatch Note (`delivery-challan.html`)
- Dispatch management with auto-numbering (`DC-001`)
- Vehicle number, driver contact, carrier / bilty tracking number
- Toggle to show/hide monetary values on dispatch copies
- Dual signatures: *Dispatched By (Warehouse)* & *Received In Good Condition (Consignee)*

### 🧾 6. FBR Tax Invoice (`fbr-invoice.html`)
- Pakistan Federal Board of Revenue compliant invoice
- NTN / STRN fields, Sales Tax (17%) auto-calculation
- FBR QR placeholder for POS integration

### 🏭 7. Production / Job Card (`production.html`)
- Job Card management with Kanban-style stage tracking
- Stages: Queued → Material Prep → In Production → Quality Check → Completed
- Bill of Materials (BOM), supervisor assignment, priority levels

### 📊 8. Management Modules
| Module | File | Description |
|---|---|---|
| 📦 Inventory | `inventory.html` | Stock levels, SKU, reorder alerts, in/out logs |
| 👥 CRM | `crm.html` | Leads pipeline, follow-up dates, deal values, stage tracking |
| 💰 Accounts | `accounts.html` | Payment receipts, payment ledger, party-wise history |

### 👔 9. HR & Finance Modules
| Module | File | Description |
|---|---|---|
| 👨‍💼 Salary Slip | `salary-slip.html` | Employee payroll slip with earnings, deductions & net pay |
| 🧾 Expense Voucher | `expense-voucher.html` | Business expense tracking with approval status & line items |
| 💵 Cash Receipt | `cash-receipt.html` | Payment raseed with amount in words & balance tracking |
| 🏦 Cheque Printing | `cheque-print.html` | Pakistani bank cheque printing with A/C Payee & counterfoil |
| 📅 Attendance Sheet | `attendance-sheet.html` | Monthly staff attendance, leave, late & overtime register |

---

## 🔧 Advanced Calculation Engines

### 📐 Area Calculation Mode (Width × Height)
Perfect for glass, marble, woodwork, doors, windows, construction:
- **Units Supported:** Inches (`in`) · Feet (`ft`) · Millimeters (`mm`)
- Auto-converts to **Square Feet (Sq. Ft.)**
- Formula: `1-piece area × number of pieces × rate = line total`

### 🏷️ Dual Pricing Mode
- **Manual Mode:** `Unit Qty × Item Qty = Total Qty`
- **Auto-calculate:** Subtotal → Discount → Tax → Total

---

## 🖨️ Print System — Technical Notes

| Feature | Detail |
|---|---|
| Page Size | A4 Portrait — `@page { size: A4 portrait; margin: 8mm 10mm; }` |
| Color Accuracy | `-webkit-print-color-adjust: exact` — colors print true |
| Single Page Fit | Auto-compact mode triggers when items overflow |
| Attachment Page | Only prints when attachments exist (blank 2nd page bug fixed ✅) |
| FBR / Multi-copy | Specific modules support multi-copy print layouts |

---

## 🌐 How to Deploy on GitHub Pages

> This project is designed for GitHub Pages — zero build step, upload and go.

### Step 1 — Create Repository
1. Go to [github.com/new](https://github.com/new)
2. Name it `Erp-Suite-` (to match the live URL)
3. Set visibility to **Public**
4. **Do NOT** initialize with README (you already have one)

### Step 2 — Upload All Files
Upload every file from this folder. **Critical files that must be present:**

| File | Why It's Required |
|---|---|
| `.nojekyll` | Without this, GitHub Pages ignores files/folders starting with `_` |
| `favicon.ico` | Browser tab icon — must be in root |
| `assets/icons/favicon.png` | High-res PNG fallback favicon |
| `assets/icons/apple-touch-icon.png` | iPhone/iPad home screen icon |
| `og-image.png` | WhatsApp / social media share preview image |
| `404.html` | Interactive custom error page for broken/legacy links |
| `robots.txt` & `sitemap.xml` | Search engine indexing and discovery |
| `assets/js/erp-core.js` | The entire application logic lives here |
| `assets/css/erp-style.css` | All styling — missing this = broken layout |

### Step 3 — Enable GitHub Pages
1. Go to **Settings** → **Pages** (left sidebar under *Code and automation*)
2. Under **Build and deployment** → **Source** → select **Deploy from a branch**
3. Under **Branch** → select `main` → folder `/ (root)` → click **Save**

### Step 4 — Live! 🎉
Within **1–2 minutes** your site is live at:
```
https://feelsoof123.github.io/Erp-Suite-/
```

---

## 📱 Responsive Design

| Device | Behavior |
|---|---|
| 🖥️ Desktop / Laptop | Side-by-side: Editor Panel (left) + Live A4 Preview (right) |
| 📱 Mobile / Tablet | Sticky switcher: `✏️ Edit Details` / `👁️ Document Preview` |
| 📱 Fit-to-Screen | `📱 Fit to Screen` button zooms document to screen width |
| 🍎 iOS Safari | Font-size 16px on inputs — prevents auto-zoom on focus |

---

## 🔐 Data Privacy & Security

- **Browser Storage** — ERP records remain stored in your browser (localStorage / IndexedDB)
- **No Analytics, No Trackers** — The ERP does not send business records to an application server
- **ERP-native PDF editing** — PDFs generated by a module's **Print / Save PDF** button carry the original editable form data. Upload them from that same module to restore and edit the form, then export a corrected PDF.
- **Factory Reset independence** — Factory Reset clears ERP records in browser storage; it does not invalidate PDF files already downloaded because their editable snapshot is embedded in the PDF metadata.

### PDF editing notes

- The **Edit ERP PDF** button appears only inside document modules, not on the dashboard.
- Only PDFs generated by this ERP's updated **Print / Save PDF** workflow are accepted. Older PDFs created before the embedded metadata feature was introduced must be regenerated.
- Upload and edit the PDF from the same module that created it. The original form fields and repeating line items are restored for editing; unrelated PDFs are rejected.
- The PDF metadata travels with the file, so it remains verifiable after Factory Reset or when opened in another browser. The PDF processing library is loaded from jsDelivr, so an internet connection is required for the first use.

### ERP-native editable PDF workflow

Use each module's **Print / Save PDF** button to generate an ERP-tagged PDF. The PDF contains a private document marker and the editable module form snapshot in its metadata. The **Edit ERP PDF** tool accepts only PDFs carrying that marker; unrelated PDFs are rejected. Import restores the source module's editable form data (including repeating document line items), so corrections are made in the original ERP fields and a fresh PDF is generated. PDFs made by older releases before this metadata workflow was introduced are not verifiable and must be regenerated using the updated site's Print / Save PDF button.

---

## 🤝 Contributing & Security

- Found a bug or have a feature idea? Check [CONTRIBUTING.md](CONTRIBUTING.md) and open an issue.
- Security or privacy concern? Please review [SECURITY.md](SECURITY.md) before disclosing publicly.

---

## 👤 Developer & Contact

<div align="center">

**Shaiekh Fielsouf Ansari**
Creator & Owner

[![GitHub](https://img.shields.io/badge/GitHub-feelsoof123-181717?style=flat-square&logo=github)](https://github.com/feelsoof123)

| Contact | Detail |
|---|---|
| 📞 Phone 1 | `0333-1255512` |
| 📞 Phone 2 / WhatsApp | `0311-1855512` |
| 💚 JazzCash | `0300-0210419` |

</div>

---

<div align="center">

*© 2026 Shaiekh Fielsouf Ansari (feelsoof123). All Rights Reserved.*

**🌐 [Live Demo](https://feelsoof123.github.io/Erp-Suite-/) · 👤 [GitHub Profile](https://github.com/feelsoof123) · 📜 [License](LICENSE) · 🔒 [Security](SECURITY.md)**

</div>
