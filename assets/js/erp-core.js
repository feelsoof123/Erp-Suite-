const $ = id => document.getElementById(id);

const ERP_IN_PAGES = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
const ERP_ROOT_PREFIX = ERP_IN_PAGES ? "../" : "./";

function erpPageUrl(href) {
  if (!href) return ERP_IN_PAGES ? "../index.html" : "index.html";
  const raw = String(href).trim();
  if (/^(https?:|data:|mailto:|tel:|#|\/)/i.test(raw)) return raw;
  const match = raw.match(/^([^?#]*)(.*)$/);
  const pathPart = (match ? match[1] : raw).replace(/^\.?\//, "");
  const suffix = match ? match[2] : "";
  if (!pathPart) return raw;
  if (pathPart === "index.html" || pathPart === "404.html") {
    return (ERP_IN_PAGES ? "../" : "") + pathPart + suffix;
  }
  const cleanPage = pathPart.startsWith("pages/") ? pathPart.slice(6) : pathPart;
  if (cleanPage.endsWith(".html") && !cleanPage.includes("/")) {
    return (ERP_IN_PAGES ? "" : "pages/") + cleanPage + suffix;
  }
  return ERP_ROOT_PREFIX + pathPart + suffix;
}

const APP_CONFIG = {
  name: "Enterprise Business Document ERP Suite",
  version: "2.3.0-pwa-idb",
  schemaVersion: 1,
  storageKey: "business_document_suite_v2",
  countersKey: "biz_counters_v2",
  dbName: "ErpSuiteDB",
  storeName: "kv",
  recycleKey: "erp_recycle_bin_v1"
};

let recycleBin = [];
let deferredInstallPrompt = null;
let erpAppInstalled = false;
// Capture Chrome/Edge's install event immediately. It may fire before the
// navigation shell (and its Install button) has been created.
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const button = document.getElementById("erpInstallBtn");
  if (button) {
    button.disabled = false;
    button.title = "Install ERP Suite";
    button.textContent = "📲 Install App";
  }
});
window.addEventListener("appinstalled", () => {
  erpAppInstalled = true;
  deferredInstallPrompt = null;
  const button = document.getElementById("erpInstallBtn");
  if (button) {
    button.textContent = "✓ App Installed";
    button.disabled = true;
    button.title = "ERP Suite is installed";
  }
});

// Active page module is set via window.ACTIVE_MODULE (e.g., "quotation", "invoice", etc.)
const currentModule = window.ACTIVE_MODULE || "quotation";
let activeDirectoryType = "customer";

// SHARED ASSETS & COMPANY PROFILE STATE
let logoData = "";
let watermarkData = "";
let stampData = "";
let signatureData = "";
let companyState = {
  name: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  ntn: "",
  brandColor: "#174a83",
  logoData: "",
  logoSize: 70,
  stampData: "",
  signatureData: "",
  watermarkData: "",
  watermarkOn: true,
  watermarkMode: "image",
  watermarkText: "",
  watermarkTextColor: "#999999",
  watermarkTextSize: 55,
  watermarkOpacity: 7,
  stampOn: true,
  signatureOn: true,
  barcodeEnabled: false
};

// MASTER DIRECTORIES
let customers = [];
let suppliers = [];

// MANAGEMENT MODULES STATE (SHARED IN SAME BACKUP & LOCALSTORAGE)
const PRODUCTION_STAGES = ["Queued", "Material Prep", "In Production", "Quality Check", "Completed"];
function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}
function createDefaultManagementData() {
  const today = getTodayIso();
  return {
    inventory: [
      { id: "inv_1", sku: "SKU-001", name: "Standard Commercial Product A", category: "General", unit: "Pcs", qty: 45, reorderLevel: 10, costPrice: 1200, sellPrice: 1800, warehouse: "Main Warehouse" },
      { id: "inv_2", sku: "SKU-002", name: "Heavy Duty Packaging Carton", category: "Supplies", unit: "Carton", qty: 6, reorderLevel: 10, costPrice: 350, sellPrice: 500, warehouse: "Store Room" }
    ],
    inventoryLogs: [],
    docHistory: [],
    accounts: [
      { id: "acc_1", date: today, type: "receipt", partyType: "customer", partyName: "Valued Customer", method: "Bank Transfer", refNo: "INV-001", amount: 25000, notes: "Sample advance payment receipt" }
    ],
    crmLeads: [
      { id: "crm_1", name: "Al-Noor Enterprises", phone: "0300-1234567", email: "", city: "Lahore", dealTitle: "Annual Supply Quotation", value: 120000, stage: "Quotation Sent", followUpDate: today, notes: "Initial inquiry received; quotation shared." }
    ],
    productionJobs: [
      {
        id: "job_1",
        jobNumber: "JC-001",
        startDate: today,
        targetDate: "",
        refNo: "QT-001",
        clientName: "Valued Customer",
        clientPhone: "",
        productName: "Custom Commercial Order Batch",
        orderQty: 10,
        orderUnit: "Pcs",
        priority: "Normal",
        stage: "In Production",
        supervisor: "Production Supervisor",
        notes: "1. Verify raw material quality before cutting.\n2. Inspect finished dimensions against approved drawing.",
        bom: [
          { material: "Primary Raw Material", qty: 10, unit: "Units", cost: 850 },
          { material: "Finishing & Packaging Material", qty: 10, unit: "Pcs", cost: 150 }
        ]
      }
    ],
    activeProductionId: "job_1",
    hrEmployees: [
      { id: "emp_1", empId: "EMP-001", name: "Muhammad Ali", designation: "Accountant", dept: "Accounts", doj: today, bankAc: "", basic: 45000, hra: 5000, conveyance: 3000, medical: 2000, special: 0, otRate: 350, leaveQuota: 2, status: "Active" },
      { id: "emp_2", empId: "EMP-002", name: "Usman Tariq", designation: "Sales Executive", dept: "Sales", doj: today, bankAc: "", basic: 38000, hra: 4000, conveyance: 3000, medical: 1500, special: 2000, otRate: 300, leaveQuota: 2, status: "Active" },
      { id: "emp_3", empId: "EMP-003", name: "Bilal Ahmed", designation: "Technician", dept: "Production", doj: today, bankAc: "", basic: 35000, hra: 3000, conveyance: 2500, medical: 1500, special: 0, otRate: 280, leaveQuota: 2, status: "Active" }
    ],
    hrLeaves: [],
    purchaseHistory: [],
    activityLog: []
  };
}
let managementData = createDefaultManagementData();

// PER-MODULE DEFAULT DATA
const moduleData = {
  quotation: {
    number: "",
    date: "",
    validUntil: "",
    clientName: "Valued Customer",
    attachments: [],
    clientPhone: "",
    clientAddress: "",
    items: [{ description: "High Quality Business Solution / Service", unit: "Pcs", unitQty: 1, itemQty: 1, calcMode: "manual", rate: 15000 }],
    discount: 0,
    tax: 0,
    terms: "1. Prices are valid for 15 days from quote date.\n2. 50% advance payment upon confirmation.\n3. Delivery within agreed timeline."
  },
  invoice: {
    number: "",
    date: "",
    dueDate: "",
    refNo: "",
    poNumber: "",
    status: "UNPAID",
    amountPaid: 0,
    clientName: "Valued Customer",
    clientPhone: "",
    clientAddress: "",
    bankDetails: "Bank: Meezan Bank Ltd\nAccount Title: Your Business Name\nIBAN / A/C: PK00MEZN00001234567890",
    items: [{ description: "Commercial Products / Delivery Services", unit: "Pcs", unitQty: 1, itemQty: 1, calcMode: "manual", rate: 25000 }],
    discount: 0,
    tax: 0,
    terms: "1. Payment is due within 15 days of invoice date.\n2. Please mention invoice number in wire transfer.\n3. Thank you for your business!"
  },
  fbr: {
    number: "",
    date: "",
    dueDate: "",
    fiscalNumber: "110045-261126-0001",
    posId: "110045",
    sellerNtn: "1234567-8",
    sellerStrn: "32-77-8761-001-11",
    invoiceType: "Sales Tax Invoice",
    paymentMode: "Cash / Bank Transfer",
    clientName: "Valued Customer",
    clientPhone: "",
    buyerNtn: "",
    clientAddress: "",
    posFee: 1,
    items: [{ description: "Taxable Commercial Goods / Services", unit: "Pcs", unitQty: 1, itemQty: 1, calcMode: "manual", rate: 25000 }],
    discount: 0,
    tax: 18,
    furtherTax: 0,
    terms: "1. Formatted for FBR POS / Digital Sales Tax Invoicing.\n2. Sales Tax & Further Tax calculated as per applicable rate.\n3. Scan the QR code to verify fiscal invoice metadata."
  },
  purchaseOrder: {
    number: "",
    date: "",
    deliveryDate: "",
    paymentTerms: "Net 30 Days",
    supplierName: "Vendor / Supplier Partner",
    supplierPhone: "",
    supplierAddress: "",
    shipTo: "Company Main Warehouse / Office Address",
    items: [{ description: "Raw Material / Office Supplies / Equipment", unit: "Units", unitQty: 1, itemQty: 5, calcMode: "manual", rate: 4500 }],
    discount: 0,
    tax: 0,
    terms: "1. Goods must be delivered in pristine condition.\n2. Packing slip & PO reference required with delivery.\n3. Defective items will be returned immediately."
  },
  deliveryChallan: {
    number: "",
    date: "",
    refNo: "INV-001",
    clientName: "Consignee / Customer Name",
    clientPhone: "",
    clientAddress: "Delivery Destination / Site Address",
    vehicleNo: "LES-24-9840",
    driverInfo: "Muhammad Aslam (0300-1122334)",
    biltyNo: "TCS / Leopard # 984512",
    showPrices: false,
    items: [{ description: "Dispatched Commercial Consignment", unit: "Carton", unitQty: 1, itemQty: 10, calcMode: "manual", rate: 2500 }],
    terms: "1. Goods received in sound condition and exact quantity.\n2. Any discrepancy must be reported within 24 hours of receipt."
  },
  proformaInvoice: {
    number: "",
    date: "",
    expiryDate: "",
    tradeTerms: "Ex-Works / 100% Advance",
    origin: "Pakistan",
    clientName: "International / Corporate Buyer",
    clientPhone: "",
    clientAddress: "",
    bankDetails: "Bank: Standard Chartered / Meezan Bank\nSWIFT: SCBLPKKA\nIBAN: PK36SCBL0000001234567801\nBeneficiary: Your Business Name",
    items: [{ description: "Export / Wholesale Consignment", unit: "Lot", unitQty: 1, itemQty: 1, calcMode: "manual", rate: 50000 }],
    discount: 0,
    tax: 0,
    terms: "1. This proforma invoice is valid for 20 days.\n2. Production will commence upon confirmation of wire transfer.\n3. Freight & customs duties as per trade terms."
  },
  // ===== SALARY SLIP MODULE =====
  salary: {
    number: "",
    month: "",
    payDate: "",
    empName: "Muhammad Ali",
    empId: "EMP-001",
    designation: "Staff",
    dept: "General",
    doj: "",
    bankAc: "",
    basic: 30000,
    hra: 0,
    conveyance: 0,
    medical: 0,
    special: 0,
    overtime: 0,
    taxDeduct: 0,
    eobi: 0,
    pessi: 0,
    advance: 0,
    otherDeduct: 0,
    payMethod: "Bank Transfer",
    items: [],
    discount: 0,
    tax: 0,
    terms: "This salary slip is a confidential document. Please retain for your records."
  },
  // ===== EXPENSE VOUCHER MODULE =====
  expense: {
    number: "",
    date: "",
    refNo: "",
    status: "APPROVED",
    empName: "Muhammad Usman",
    empId: "EMP-004",
    dept: "Admin",
    costCenter: "Head Office",
    payMethod: "Cash",
    paidTo: "",
    approvedBy: "",
    items: [{ description: "Office Stationery & Supplies", unit: "Lot", unitQty: 1, itemQty: 1, calcMode: "manual", rate: 2500 }],
    discount: 0,
    tax: 0,
    terms: "Expenses incurred for official business purposes. All receipts attached."
  },
  // ===== CASH RECEIPT / RASEED MODULE =====
  receipt: {
    number: "",
    date: "",
    mode: "Cash",
    ref: "",
    from: "Walk-in Customer / Party",
    phone: "",
    address: "",
    amount: 10000,
    balance: 0,
    purpose: "Payment received against goods / services.",
    receivedBy: "Cashier",
    items: [],
    discount: 0,
    tax: 0,
    terms: "Thank you for your business. Please keep this receipt for your records."
  },
  // ===== CHEQUE PRINTING MODULE =====
  cheque: {
    number: "",
    date: "",
    bank: "HBL (Habib Bank Limited)",
    payee: "Al-Noor Traders",
    amount: 50000,
    acPayee: true,
    blankMode: false,
    accountNo: "",
    items: [],
    discount: 0,
    tax: 0,
    terms: "Payment against supplier invoice / order."
  },
  // ===== ATTENDANCE SHEET MODULE =====
  attendance: {
    number: "",
    month: "",
    dept: "All Staff",
    workDays: 26,
    supervisor: "HR Manager",
    staff: [
      { name: "Muhammad Ali", designation: "Accountant", present: 25, absent: 1, leave: 0, late: 1, ot: 4 },
      { name: "Usman Tariq", designation: "Sales Executive", present: 24, absent: 0, leave: 2, late: 0, ot: 2 },
      { name: "Bilal Ahmed", designation: "Technician", present: 26, absent: 0, leave: 0, late: 2, ot: 8 }
    ],
    items: [],
    discount: 0,
    tax: 0,
    terms: "Monthly attendance verified for payroll processing."
  }
};

// Immutable clean templates used by Reset Active Document.
// Keep these separate from live moduleData so user edits never alter the defaults.
const DEFAULT_MODULE_DATA = JSON.parse(JSON.stringify(moduleData));

// QUOTATION ATTACHMENTS ENGINE
function getQuotationAttachments() {
  const q = moduleData.quotation;
  if (!q) return [];
  if (!Array.isArray(q.attachments)) q.attachments = [];
  return q.attachments;
}

function renderQuotationAttachmentsEditor() {
  const host = $("quoteAttachmentsList");
  if (!host) return;
  const list = getQuotationAttachments();
  if (!list.length) {
    host.innerHTML = "<p style='font-size:11.5px;color:#64748b;margin:8px 0 0;'>No attachments added yet. Attach images (PNG/JPG/WEBP) or reference files to include with this quotation.</p>";
    return;
  }
  host.innerHTML = list.map((att, idx) => {
    const isImg = att.dataUrl && att.dataUrl.startsWith("data:image/");
    const sizeKb = att.size ? (att.size / 1024).toFixed(1) + " KB" : "";
    return `
      <div class="item-editor" style="margin-top:8px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📎 ${safeText(att.name || "Attachment " + (idx + 1))}</div>
            <div style="font-size:10.5px;color:#64748b;">${safeText(att.type || "File")} ${sizeKb ? "• " + sizeKb : ""}</div>
          </div>
          <button type="button" class="btn-danger" data-remove-att="${idx}" style="margin-top:0;padding:5px 10px;font-size:11px;">Remove</button>
        </div>
        ${isImg ? `<div style="margin-top:8px;"><img src="${att.dataUrl}" alt="${safeText(att.name)}" style="max-width:100%;max-height:95px;border-radius:4px;border:1px solid #cbd5e1;object-fit:contain;background:#fff;"></div>` : `<div style="margin-top:6px;font-size:11px;color:#475569;">Non-image file attached (listed in quotation annexure).</div>`}
        <label style="margin-top:6px;">Caption / Note (Optional)</label>
        <input type="text" data-att-caption="${idx}" value="${safeText(att.caption || "")}" placeholder="e.g. Layout / Spec sheet / Reference">
      </div>
    `;
  }).join("");
}

function ensureAttachmentPagePrintStyles() {
  if ($("quoteAttachmentPageStyle")) return;
  const st = document.createElement("style");
  st.id = "quoteAttachmentPageStyle";
  st.textContent = `
    .attachment-sheet {
      width: 100%;
      max-width: 820px;
      min-height: 1060px;
      margin: 22px auto 0;
      padding: 34px 40px;
      background: #ffffff;
      box-shadow: 0 4px 22px rgba(0,0,0,0.08);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    @media (max-width: 991px) {
      .attachment-sheet { min-width: 760px; }
    }
    @media print {
      .paper-viewport {
        display: block !important;
      }
      /* ✅ FIX: Sirf tab print-page show ho jab attachment-sheet:not(:empty) ho.
         display:flex !important hata diya — ab DOM se remove hone ke baad
         koi blank 2nd page nahi aayegi. */
      .attachment-sheet:not(:empty) {
        display: flex !important;
        visibility: visible !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        min-height: calc(297mm - 24mm) !important;
        margin: 0 auto !important;
        padding: 0 !important;
        border: none !important;
        box-shadow: none !important;
        break-before: page !important;
        page-break-before: always !important;
      }
      .attachment-sheet:empty {
        display: none !important;
        height: 0 !important;
        min-height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        page-break-before: avoid !important;
        break-before: avoid !important;
      }
    }
  `;
  document.head.appendChild(st);
}

function renderQuotationAttachmentsPreview() {
  ensureAttachmentPagePrintStyles();
  const q = moduleData.quotation;
  const list = (currentModule === "quotation" && q && Array.isArray(q.attachments)) ? q.attachments : [];
  const vp = $("paperViewport");
  if (vp) {
    vp.style.flexDirection = "column";
    vp.style.alignItems = "center";
  }

  let sheet = $("pQuoteAttachmentsPage");

  // ✅ FIX: Agar koi attachment nahi, to sheet DOM se poori tarah hata do.
  // display:none kafi nahi — print CSS mein !important se flex show ho jata tha,
  // jis se blank 2nd page print hoti thi.
  if (!list.length) {
    if (sheet) {
      sheet.innerHTML = "";
      sheet.remove();
    }
    return;
  }

  if (!sheet && vp) {
    sheet = document.createElement("div");
    sheet.id = "pQuoteAttachmentsPage";
    sheet.className = "attachment-sheet";
    vp.appendChild(sheet);
  }
  if (!sheet) return;

  sheet.style.display = "flex";
  const quoteNo = safeText((q && q.number) || "QT-001");
  const quoteDate = safeText((q && q.date) || "");
  const clientName = safeText((q && q.clientName) || "Valued Customer");
  const rawCompanyName = ($("companyName") && $("companyName").value) || "";
  const companyName = safeText(rawCompanyName.trim() ? rawCompanyName.replace(/\r\n/g, "\n").replace(/\n+$/g, "") : "YOUR COMPANY NAME");

  const cards = list.map((att, idx) => {
    const isImg = att.dataUrl && att.dataUrl.startsWith("data:image/");
    return `
      <div class="erp-att-card" style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#f8fafc;break-inside:avoid;page-break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <div style="font-size:12px;font-weight:700;color:#0f172a;">📎 ${idx + 1}. ${safeText(att.name || "Attachment")}</div>
          <span style="font-size:10px;color:#64748b;background:#e2e8f0;padding:2px 8px;border-radius:999px;">Annexure ${idx + 1}</span>
        </div>
        ${att.caption ? `<div style="font-size:11.5px;color:#334155;margin-bottom:8px;">${safeText(att.caption)}</div>` : ""}
        ${isImg
          ? `<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:8px;text-align:center;"><img src="${att.dataUrl}" alt="${safeText(att.name)}" style="max-width:100%;max-height:360px;object-fit:contain;"></div>`
          : `<div style="font-size:11px;color:#475569;padding:12px;background:#ffffff;border:1px dashed #cbd5e1;border-radius:6px;">Attached Reference Document: <strong>${safeText(att.name)}</strong> (${safeText(att.type || "Document")})</div>`
        }
      </div>
    `;
  }).join("");

  sheet.innerHTML = `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2.5px solid var(--primary);padding-bottom:12px;margin-bottom:16px;gap:12px;">
        <div>
          <div style="font-size:18px;font-weight:800;color:var(--primary);white-space:pre-wrap;line-height:1.2;">${companyName}</div>
          <div style="font-size:11.5px;color:#64748b;margin-top:2px;">Prepared For: <strong>${clientName}</strong></div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <span style="background:var(--primary);color:#fff;font-size:12px;font-weight:800;letter-spacing:1.4px;padding:4px 12px;border-radius:4px;display:inline-block;">QUOTATION ANNEXURE</span>
          <div style="font-size:11px;color:#475569;margin-top:5px;">Ref Quote #: <strong>${quoteNo}</strong> ${quoteDate ? `| Date: <strong>${quoteDate}</strong>` : ""}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:14px;">
        ${cards}
      </div>
    </div>
    <div class="erp-att-footer" style="border-top:1px dashed #cbd5e1;padding-top:10px;margin-top:auto;display:flex;justify-content:space-between;font-size:10px;color:#64748b;break-inside:avoid;page-break-inside:avoid;">
      <span>Attachment Page — Reference for Quotation ${quoteNo}</span>
      <span>Page 2 (Annexure)</span>
    </div>
  `;
}

function ensureQuotationAttachmentUI() {
  if (currentModule !== "quotation" || !$("panel-financials")) return;
  if ($("panel-quote-attachments")) return;
  const sec = document.createElement("section");
  sec.className = "panel";
  sec.id = "panel-quote-attachments";
  sec.innerHTML = `
    <h3>
      <span>Quotation Attachments</span>
      <span style="font-size:10.5px;color:#64748b;font-weight:600;">Included in Preview & Print</span>
    </h3>
    <label>Attach Files (Images / Drawings / Specs)</label>
    <input type="file" id="quoteAttachmentFiles" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt">
    <div id="quoteAttachmentsList"></div>
  `;
  $("panel-financials").parentNode.insertBefore(sec, $("panel-financials").nextSibling);

  const fileInput = $("quoteAttachmentFiles");
  fileInput.addEventListener("change", e => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const list = getQuotationAttachments();
    files.forEach(file => {
      if (file.size > 1500 * 1024) {
        alert(`"${file.name}" is larger than 1.5 MB and was skipped.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        list.push({
          id: Date.now().toString() + "_" + Math.random().toString(36).slice(2, 7),
          name: file.name,
          type: file.type || "File",
          size: file.size,
          caption: "",
          dataUrl: reader.result
        });
        renderQuotationAttachmentsEditor();
        renderQuotationAttachmentsPreview();
        saveData();
      };
      reader.readAsDataURL(file);
    });
    fileInput.value = "";
  });

  const listHost = $("quoteAttachmentsList");
  listHost.addEventListener("input", e => {
    const idx = e.target.dataset.attCaption;
    if (idx === undefined) return;
    const list = getQuotationAttachments();
    if (list[Number(idx)]) {
      list[Number(idx)].caption = e.target.value;
      renderQuotationAttachmentsPreview();
      saveData();
    }
  });

  listHost.addEventListener("click", e => {
    const idx = e.target.dataset.removeAtt;
    if (idx === undefined) return;
    const list = getQuotationAttachments();
    list.splice(Number(idx), 1);
    renderQuotationAttachmentsEditor();
    renderQuotationAttachmentsPreview();
    saveData();
  });

  renderQuotationAttachmentsEditor();
}

function money(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function safeText(value) {
  return String(value || "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",
    '"':"&quot;","'":"&#39;"
  })[c]);
}

function getSequenceNumber(prefix) {
  let counters = {};
  try {
    counters = JSON.parse(localStorage.getItem(APP_CONFIG.countersKey) || "{}");
  } catch(e) { counters = {}; }
  let val = (Number(counters[prefix]) || 0) + 1;
  counters[prefix] = val;
  localStorage.setItem(APP_CONFIG.countersKey, JSON.stringify(counters));
  return prefix + "-" + String(val).padStart(3, "0");
}

function initCounters() {
  if (!moduleData.quotation.number) moduleData.quotation.number = getSequenceNumber("QT");
  if (!moduleData.invoice.number) moduleData.invoice.number = getSequenceNumber("INV");
  if (!moduleData.fbr.number) moduleData.fbr.number = getSequenceNumber("FBR");
  if (!moduleData.purchaseOrder.number) moduleData.purchaseOrder.number = getSequenceNumber("PO");
  if (!moduleData.deliveryChallan.number) moduleData.deliveryChallan.number = getSequenceNumber("DC");
  if (!moduleData.proformaInvoice.number) moduleData.proformaInvoice.number = getSequenceNumber("PI");
  if (moduleData.salary && !moduleData.salary.number) moduleData.salary.number = getSequenceNumber("SAL");
  if (moduleData.expense && !moduleData.expense.number) moduleData.expense.number = getSequenceNumber("EXP");
  if (moduleData.receipt && !moduleData.receipt.number) moduleData.receipt.number = getSequenceNumber("REC");
  if (moduleData.cheque && !moduleData.cheque.number) moduleData.cheque.number = getSequenceNumber("CHQ");
  if (moduleData.attendance && !moduleData.attendance.number) moduleData.attendance.number = getSequenceNumber("ATT");
}

function numberToWordsPKR(num) {
  const raw = Number(num) || 0;
  const n = Math.floor(raw);
  const paise = Math.round((raw - n) * 100);
  if (n <= 0 && paise <= 0) return "Zero Rupees Only";
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  function twoDigits(v) {
    if (v < 20) return ones[v];
    return tens[Math.floor(v / 10)] + (v % 10 ? " " + ones[v % 10] : "");
  }
  function threeDigits(v) {
    if (v === 0) return "";
    if (v < 100) return twoDigits(v);
    return ones[Math.floor(v / 100)] + " Hundred" + (v % 100 ? " " + twoDigits(v % 100) : "");
  }
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(threeDigits(crore) + " Crore");
  if (lakh) parts.push(twoDigits(lakh) + " Lac");
  if (thousand) parts.push(twoDigits(thousand) + " Thousand");
  if (rest || n === 0) parts.push(threeDigits(rest) || "Zero");
  let out = parts.join(" ") + " Rupees";
  if (paise > 0) out += " and " + twoDigits(paise) + " Paise";
  return out + " Only";
}

function renderAttendanceEditors() {
  const m = moduleData.attendance;
  const wrap = $("attStaffEditors");
  if (!m || !wrap) return;
  if (!Array.isArray(m.staff)) m.staff = [];
  if ($("attStaffCount")) $("attStaffCount").textContent = `(${m.staff.length} Staff)`;
  wrap.innerHTML = m.staff.map((s, i) => `
    <div class="item-editor" style="padding:10px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12px;color:var(--primary);">Staff #${i + 1}</strong>
        <button type="button" class="btn-danger" data-att-remove="${i}" style="padding:2px 8px;font-size:11px;width:auto;margin:0;">✕ Remove</button>
      </div>
      <div style="display:flex;gap:8px;">
        <div style="flex:1;"><label>Name</label><input type="text" data-att-i="${i}" data-att-key="name" value="${safeText(s.name || "")}"></div>
        <div style="flex:1;"><label>Designation</label><input type="text" data-att-i="${i}" data-att-key="designation" value="${safeText(s.designation || "")}"></div>
      </div>
      <div style="display:flex;gap:6px;margin-top:4px;">
        <div style="flex:1;"><label>Present</label><input type="number" min="0" max="31" data-att-i="${i}" data-att-key="present" value="${Number(s.present) || 0}"></div>
        <div style="flex:1;"><label>Absent</label><input type="number" min="0" max="31" data-att-i="${i}" data-att-key="absent" value="${Number(s.absent) || 0}"></div>
        <div style="flex:1;"><label>Leave</label><input type="number" min="0" max="31" data-att-i="${i}" data-att-key="leave" value="${Number(s.leave) || 0}"></div>
        <div style="flex:1;"><label>Late</label><input type="number" min="0" max="31" data-att-i="${i}" data-att-key="late" value="${Number(s.late) || 0}"></div>
        <div style="flex:1;"><label>OT (Hrs)</label><input type="number" min="0" step="any" data-att-i="${i}" data-att-key="ot" value="${Number(s.ot) || 0}"></div>
      </div>
    </div>
  `).join("");
}

// SYNC FORM INPUTS WITH ACTIVE MODULE
function syncModuleInputsToState() {
  if (currentModule === "production") {
    syncProductionInputsFromState();
    return;
  }
  const m = moduleData[currentModule];
  if (!m) return;

  if (currentModule === "quotation") {
    if ($("quoteNumber")) $("quoteNumber").value = m.number || "";
    if ($("quoteDate")) $("quoteDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("validUntil")) $("validUntil").value = m.validUntil || "";
    if ($("quoteCustomerName")) $("quoteCustomerName").value = m.clientName || "";
    if ($("quoteCustomerPhone")) $("quoteCustomerPhone").value = m.clientPhone || "";
    if ($("quoteCustomerAddress")) $("quoteCustomerAddress").value = m.clientAddress || "";
  } else if (currentModule === "invoice") {
    if ($("invoiceNumber")) $("invoiceNumber").value = m.number || "";
    if ($("invoiceDate")) $("invoiceDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("invoiceDueDate")) $("invoiceDueDate").value = m.dueDate || "";
    if ($("invoiceRefNo")) $("invoiceRefNo").value = m.refNo || "";
    if ($("invoicePoNumber")) $("invoicePoNumber").value = m.poNumber || "";
    if ($("invoicePaymentStatus")) $("invoicePaymentStatus").value = m.status || "UNPAID";
    if ($("invoiceAmountPaid")) $("invoiceAmountPaid").value = m.amountPaid || 0;
    if ($("invoiceCustomerName")) $("invoiceCustomerName").value = m.clientName || "";
    if ($("invoiceCustomerPhone")) $("invoiceCustomerPhone").value = m.clientPhone || "";
    if ($("invoiceCustomerAddress")) $("invoiceCustomerAddress").value = m.clientAddress || "";
    if ($("invoiceBankDetails")) $("invoiceBankDetails").value = m.bankDetails || "";
  } else if (currentModule === "fbr") {
    if ($("fbrNumber")) $("fbrNumber").value = m.number || "";
    if ($("fbrDate")) $("fbrDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("fbrDueDate")) $("fbrDueDate").value = m.dueDate || "";
    if ($("fbrFiscalNumber")) $("fbrFiscalNumber").value = m.fiscalNumber || "";
    if ($("fbrPosId")) $("fbrPosId").value = m.posId || "";
    if ($("fbrSellerNtn")) $("fbrSellerNtn").value = m.sellerNtn || "";
    if ($("fbrSellerStrn")) $("fbrSellerStrn").value = m.sellerStrn || "";
    if ($("fbrInvoiceType")) $("fbrInvoiceType").value = m.invoiceType || "Sales Tax Invoice";
    if ($("fbrPaymentMode")) $("fbrPaymentMode").value = m.paymentMode || "Cash / Bank Transfer";
    if ($("fbrCustomerName")) $("fbrCustomerName").value = m.clientName || "";
    if ($("fbrCustomerPhone")) $("fbrCustomerPhone").value = m.clientPhone || "";
    if ($("fbrBuyerNtn")) $("fbrBuyerNtn").value = m.buyerNtn || "";
    if ($("fbrCustomerAddress")) $("fbrCustomerAddress").value = m.clientAddress || "";
    if ($("fbrFurtherTax")) $("fbrFurtherTax").value = m.furtherTax || 0;
    if ($("fbrPosFee")) $("fbrPosFee").value = m.posFee ?? 1;
  } else if (currentModule === "purchaseOrder") {
    if ($("poNumber")) $("poNumber").value = m.number || "";
    if ($("poDate")) $("poDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("poDeliveryDate")) $("poDeliveryDate").value = m.deliveryDate || "";
    if ($("poPaymentTerms")) $("poPaymentTerms").value = m.paymentTerms || "";
    if ($("poSupplierName")) $("poSupplierName").value = m.supplierName || "";
    if ($("poSupplierPhone")) $("poSupplierPhone").value = m.supplierPhone || "";
    if ($("poSupplierAddress")) $("poSupplierAddress").value = m.supplierAddress || "";
    if ($("poShipTo")) $("poShipTo").value = m.shipTo || "";
  } else if (currentModule === "deliveryChallan") {
    if ($("challanNumber")) $("challanNumber").value = m.number || "";
    if ($("challanDate")) $("challanDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("challanRefNo")) $("challanRefNo").value = m.refNo || "";
    if ($("challanCustomerName")) $("challanCustomerName").value = m.clientName || "";
    if ($("challanCustomerPhone")) $("challanCustomerPhone").value = m.clientPhone || "";
    if ($("challanCustomerAddress")) $("challanCustomerAddress").value = m.clientAddress || "";
    if ($("challanVehicleNo")) $("challanVehicleNo").value = m.vehicleNo || "";
    if ($("challanDriverInfo")) $("challanDriverInfo").value = m.driverInfo || "";
    if ($("challanBiltyNo")) $("challanBiltyNo").value = m.biltyNo || "";
    if ($("challanShowPrices")) $("challanShowPrices").checked = Boolean(m.showPrices);
  } else if (currentModule === "proformaInvoice") {
    if ($("proformaNumber")) $("proformaNumber").value = m.number || "";
    if ($("proformaDate")) $("proformaDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("proformaExpiryDate")) $("proformaExpiryDate").value = m.expiryDate || "";
    if ($("proformaTradeTerms")) $("proformaTradeTerms").value = m.tradeTerms || "";
    if ($("proformaOrigin")) $("proformaOrigin").value = m.origin || "Pakistan";
    if ($("proformaCustomerName")) $("proformaCustomerName").value = m.clientName || "";
    if ($("proformaCustomerPhone")) $("proformaCustomerPhone").value = m.clientPhone || "";
    if ($("proformaCustomerAddress")) $("proformaCustomerAddress").value = m.clientAddress || "";
    if ($("proformaBankDetails")) $("proformaBankDetails").value = m.bankDetails || "";
  } else if (currentModule === "salary") {
    if ($("salarySlipNumber")) $("salarySlipNumber").value = m.number || "";
    if ($("salaryMonth")) $("salaryMonth").value = m.month || "";
    if ($("salaryPayDate")) $("salaryPayDate").value = m.payDate || new Date().toISOString().slice(0, 10);
    if ($("salaryEmpName")) $("salaryEmpName").value = m.empName || "";
    if ($("salaryEmpId")) $("salaryEmpId").value = m.empId || "";
    if ($("salaryDesignation")) $("salaryDesignation").value = m.designation || "";
    if ($("salaryDept")) $("salaryDept").value = m.dept || "";
    if ($("salaryDoj")) $("salaryDoj").value = m.doj || "";
    if ($("salaryBankAc")) $("salaryBankAc").value = m.bankAc || "";
    if ($("salaryBasic")) $("salaryBasic").value = m.basic ?? 30000;
    if ($("salaryHra")) $("salaryHra").value = m.hra || 0;
    if ($("salaryConveyance")) $("salaryConveyance").value = m.conveyance || 0;
    if ($("salaryMedical")) $("salaryMedical").value = m.medical || 0;
    if ($("salarySpecial")) $("salarySpecial").value = m.special || 0;
    if ($("salaryOvertime")) $("salaryOvertime").value = m.overtime || 0;
    if ($("salaryTaxD")) $("salaryTaxD").value = m.taxDeduct || 0;
    if ($("salaryEobi")) $("salaryEobi").value = m.eobi || 0;
    if ($("salaryPessi")) $("salaryPessi").value = m.pessi || 0;
    if ($("salaryAdvance")) $("salaryAdvance").value = m.advance || 0;
    if ($("salaryOtherDeduct")) $("salaryOtherDeduct").value = m.otherDeduct || 0;
    if ($("salaryPayMethod")) $("salaryPayMethod").value = m.payMethod || "Bank Transfer";
    if ($("salaryNotes")) $("salaryNotes").value = m.terms || "";
  } else if (currentModule === "expense") {
    if ($("expVoucherNumber")) $("expVoucherNumber").value = m.number || "";
    if ($("expDate")) $("expDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("expRefNo")) $("expRefNo").value = m.refNo || "";
    if ($("expStatus")) $("expStatus").value = m.status || "APPROVED";
    if ($("expEmpName")) $("expEmpName").value = m.empName || "";
    if ($("expEmpId")) $("expEmpId").value = m.empId || "";
    if ($("expDept")) $("expDept").value = m.dept || "";
    if ($("expCostCenter")) $("expCostCenter").value = m.costCenter || "";
    if ($("expPayMethod")) $("expPayMethod").value = m.payMethod || "Cash";
    if ($("expPaidTo")) $("expPaidTo").value = m.paidTo || "";
    if ($("expApprovedBy")) $("expApprovedBy").value = m.approvedBy || "";
  } else if (currentModule === "receipt") {
    if ($("recNumber")) $("recNumber").value = m.number || "";
    if ($("recDate")) $("recDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("recMode")) $("recMode").value = m.mode || "Cash";
    if ($("recRef")) $("recRef").value = m.ref || "";
    if ($("recFrom")) $("recFrom").value = m.from || "";
    if ($("recPhone")) $("recPhone").value = m.phone || "";
    if ($("recAddress")) $("recAddress").value = m.address || "";
    if ($("recAmount")) $("recAmount").value = m.amount ?? 10000;
    if ($("recBalance")) $("recBalance").value = m.balance || 0;
    if ($("recPurpose")) $("recPurpose").value = m.purpose || "";
    if ($("recReceivedBy")) $("recReceivedBy").value = m.receivedBy || "";
    if ($("recNotes")) $("recNotes").value = m.terms || "";
  } else if (currentModule === "cheque") {
    if ($("chqNumber")) $("chqNumber").value = m.number || "";
    if ($("chqDate")) $("chqDate").value = m.date || new Date().toISOString().slice(0, 10);
    if ($("chqBank")) $("chqBank").value = m.bank || "HBL (Habib Bank Limited)";
    if ($("chqPayee")) $("chqPayee").value = m.payee || "";
    if ($("chqAmount")) $("chqAmount").value = m.amount ?? 50000;
    if ($("chqAcPayee")) $("chqAcPayee").checked = m.acPayee !== false;
    if ($("chqBlankMode")) $("chqBlankMode").checked = !!m.blankMode;
    if ($("chqAccountNo")) $("chqAccountNo").value = m.accountNo || "";
    if ($("chqMemo")) $("chqMemo").value = m.terms || "";
  } else if (currentModule === "attendance") {
    if ($("attNumber")) $("attNumber").value = m.number || "";
    if ($("attMonth")) $("attMonth").value = m.month || new Date().toISOString().slice(0, 7);
    if ($("attDept")) $("attDept").value = m.dept || "";
    if ($("attWorkDays")) $("attWorkDays").value = m.workDays ?? 26;
    if ($("attSupervisor")) $("attSupervisor").value = m.supervisor || "";
    if ($("attNotes")) $("attNotes").value = m.terms || "";
    renderAttendanceEditors();
  }

  if ($("discount")) $("discount").value = m.discount || 0;
  if ($("tax")) $("tax").value = m.tax || 0;
  if ($("terms")) $("terms").value = m.terms || "";
}

function syncStateFromInputs() {
  if (currentModule === "production") {
    syncProductionStateFromInputs();
    return;
  }
  const m = moduleData[currentModule];
  if (!m) return;

  if (currentModule === "quotation") {
    m.number = $("quoteNumber").value;
    m.date = $("quoteDate").value;
    m.validUntil = $("validUntil").value;
    m.clientName = $("quoteCustomerName").value;
    m.clientPhone = $("quoteCustomerPhone").value;
    m.clientAddress = $("quoteCustomerAddress").value;
  } else if (currentModule === "invoice") {
    m.number = $("invoiceNumber").value;
    m.date = $("invoiceDate").value;
    m.dueDate = $("invoiceDueDate").value;
    m.refNo = $("invoiceRefNo").value;
    m.poNumber = $("invoicePoNumber") ? $("invoicePoNumber").value : (m.poNumber || "");
    m.status = $("invoicePaymentStatus").value;
    m.amountPaid = Number($("invoiceAmountPaid").value) || 0;
    m.clientName = $("invoiceCustomerName").value;
    m.clientPhone = $("invoiceCustomerPhone").value;
    m.clientAddress = $("invoiceCustomerAddress").value;
    m.bankDetails = $("invoiceBankDetails").value;
  } else if (currentModule === "fbr") {
    m.number = $("fbrNumber").value;
    m.date = $("fbrDate").value;
    m.dueDate = $("fbrDueDate").value;
    m.fiscalNumber = $("fbrFiscalNumber").value;
    m.posId = $("fbrPosId").value;
    m.sellerNtn = $("fbrSellerNtn").value;
    m.sellerStrn = $("fbrSellerStrn").value;
    m.invoiceType = $("fbrInvoiceType").value;
    m.paymentMode = $("fbrPaymentMode").value;
    m.clientName = $("fbrCustomerName").value;
    m.clientPhone = $("fbrCustomerPhone").value;
    m.buyerNtn = $("fbrBuyerNtn").value;
    m.clientAddress = $("fbrCustomerAddress").value;
    m.furtherTax = Math.max(0, Number($("fbrFurtherTax").value) || 0);
    m.posFee = Math.max(0, Number($("fbrPosFee").value) || 0);
  } else if (currentModule === "purchaseOrder") {
    m.number = $("poNumber").value;
    m.date = $("poDate").value;
    m.deliveryDate = $("poDeliveryDate").value;
    m.paymentTerms = $("poPaymentTerms").value;
    m.supplierName = $("poSupplierName").value;
    m.supplierPhone = $("poSupplierPhone").value;
    m.supplierAddress = $("poSupplierAddress").value;
    m.shipTo = $("poShipTo").value;
  } else if (currentModule === "deliveryChallan") {
    m.number = $("challanNumber").value;
    m.date = $("challanDate").value;
    m.refNo = $("challanRefNo").value;
    m.clientName = $("challanCustomerName").value;
    m.clientPhone = $("challanCustomerPhone").value;
    m.clientAddress = $("challanCustomerAddress").value;
    m.vehicleNo = $("challanVehicleNo").value;
    m.driverInfo = $("challanDriverInfo").value;
    m.biltyNo = $("challanBiltyNo").value;
    m.showPrices = $("challanShowPrices").checked;
  } else if (currentModule === "proformaInvoice") {
    m.number = $("proformaNumber").value;
    m.date = $("proformaDate").value;
    m.expiryDate = $("proformaExpiryDate").value;
    m.tradeTerms = $("proformaTradeTerms").value;
    m.origin = $("proformaOrigin").value;
    m.clientName = $("proformaCustomerName").value;
    m.clientPhone = $("proformaCustomerPhone").value;
    m.clientAddress = $("proformaCustomerAddress").value;
    m.bankDetails = $("proformaBankDetails").value;
  } else if (currentModule === "salary") {
    m.number = $("salarySlipNumber") ? $("salarySlipNumber").value : (m.number || "");
    m.month = $("salaryMonth") ? $("salaryMonth").value : (m.month || "");
    m.payDate = $("salaryPayDate") ? $("salaryPayDate").value : (m.payDate || "");
    m.empName = $("salaryEmpName") ? $("salaryEmpName").value : (m.empName || "");
    m.empId = $("salaryEmpId") ? $("salaryEmpId").value : (m.empId || "");
    m.designation = $("salaryDesignation") ? $("salaryDesignation").value : (m.designation || "");
    m.dept = $("salaryDept") ? $("salaryDept").value : (m.dept || "");
    m.doj = $("salaryDoj") ? $("salaryDoj").value : (m.doj || "");
    m.bankAc = $("salaryBankAc") ? $("salaryBankAc").value : (m.bankAc || "");
    m.basic = Math.max(0, Number($("salaryBasic") ? $("salaryBasic").value : 0) || 0);
    m.hra = Math.max(0, Number($("salaryHra") ? $("salaryHra").value : 0) || 0);
    m.conveyance = Math.max(0, Number($("salaryConveyance") ? $("salaryConveyance").value : 0) || 0);
    m.medical = Math.max(0, Number($("salaryMedical") ? $("salaryMedical").value : 0) || 0);
    m.special = Math.max(0, Number($("salarySpecial") ? $("salarySpecial").value : 0) || 0);
    m.overtime = Math.max(0, Number($("salaryOvertime") ? $("salaryOvertime").value : 0) || 0);
    m.taxDeduct = Math.max(0, Number($("salaryTaxD") ? $("salaryTaxD").value : 0) || 0);
    m.eobi = Math.max(0, Number($("salaryEobi") ? $("salaryEobi").value : 0) || 0);
    m.pessi = Math.max(0, Number($("salaryPessi") ? $("salaryPessi").value : 0) || 0);
    m.advance = Math.max(0, Number($("salaryAdvance") ? $("salaryAdvance").value : 0) || 0);
    m.otherDeduct = Math.max(0, Number($("salaryOtherDeduct") ? $("salaryOtherDeduct").value : 0) || 0);
    m.payMethod = $("salaryPayMethod") ? $("salaryPayMethod").value : (m.payMethod || "Bank Transfer");
    m.terms = $("salaryNotes") ? $("salaryNotes").value : (m.terms || "");
  } else if (currentModule === "expense") {
    m.number = $("expVoucherNumber") ? $("expVoucherNumber").value : (m.number || "");
    m.date = $("expDate") ? $("expDate").value : (m.date || "");
    m.refNo = $("expRefNo") ? $("expRefNo").value : (m.refNo || "");
    m.status = $("expStatus") ? $("expStatus").value : (m.status || "APPROVED");
    m.empName = $("expEmpName") ? $("expEmpName").value : (m.empName || "");
    m.empId = $("expEmpId") ? $("expEmpId").value : (m.empId || "");
    m.dept = $("expDept") ? $("expDept").value : (m.dept || "");
    m.costCenter = $("expCostCenter") ? $("expCostCenter").value : (m.costCenter || "");
    m.payMethod = $("expPayMethod") ? $("expPayMethod").value : (m.payMethod || "Cash");
    m.paidTo = $("expPaidTo") ? $("expPaidTo").value : (m.paidTo || "");
    m.approvedBy = $("expApprovedBy") ? $("expApprovedBy").value : (m.approvedBy || "");
  } else if (currentModule === "receipt") {
    m.number = $("recNumber") ? $("recNumber").value : (m.number || "");
    m.date = $("recDate") ? $("recDate").value : (m.date || "");
    m.mode = $("recMode") ? $("recMode").value : (m.mode || "Cash");
    m.ref = $("recRef") ? $("recRef").value : (m.ref || "");
    m.from = $("recFrom") ? $("recFrom").value : (m.from || "");
    m.phone = $("recPhone") ? $("recPhone").value : (m.phone || "");
    m.address = $("recAddress") ? $("recAddress").value : (m.address || "");
    m.amount = Math.max(0, Number($("recAmount") ? $("recAmount").value : 0) || 0);
    m.balance = Math.max(0, Number($("recBalance") ? $("recBalance").value : 0) || 0);
    m.purpose = $("recPurpose") ? $("recPurpose").value : (m.purpose || "");
    m.receivedBy = $("recReceivedBy") ? $("recReceivedBy").value : (m.receivedBy || "");
    m.terms = $("recNotes") ? $("recNotes").value : (m.terms || "");
  } else if (currentModule === "cheque") {
    m.number = $("chqNumber") ? $("chqNumber").value : (m.number || "");
    m.date = $("chqDate") ? $("chqDate").value : (m.date || "");
    m.bank = $("chqBank") ? $("chqBank").value : (m.bank || "HBL (Habib Bank Limited)");
    m.payee = $("chqPayee") ? $("chqPayee").value : (m.payee || "");
    m.amount = Math.max(0, Number($("chqAmount") ? $("chqAmount").value : 0) || 0);
    m.acPayee = $("chqAcPayee") ? $("chqAcPayee").checked : true;
    m.blankMode = $("chqBlankMode") ? $("chqBlankMode").checked : false;
    m.accountNo = $("chqAccountNo") ? $("chqAccountNo").value : (m.accountNo || "");
    m.terms = $("chqMemo") ? $("chqMemo").value : (m.terms || "");
  } else if (currentModule === "attendance") {
    m.number = $("attNumber") ? $("attNumber").value : (m.number || "");
    m.month = $("attMonth") ? $("attMonth").value : (m.month || "");
    m.dept = $("attDept") ? $("attDept").value : (m.dept || "");
    m.workDays = Math.max(1, Number($("attWorkDays") ? $("attWorkDays").value : 26) || 26);
    m.supervisor = $("attSupervisor") ? $("attSupervisor").value : (m.supervisor || "");
    m.terms = $("attNotes") ? $("attNotes").value : (m.terms || "");
  }

  if ($("discount")) m.discount = Number($("discount").value) || 0;
  if ($("tax")) m.tax = Number($("tax").value) || 0;
  if ($("terms")) m.terms = $("terms").value;
}

// LINE ITEMS ENGINE
const UNIT_OPTIONS = ["Sq. Ft.", "Sq. M.", "Rft", "Cft", "Nos", "Pcs", "Set", "Pair", "Kg", "Ton", "Ltr", "Carton", "Box", "Bag", "Lot", "Lump Sum", "Units"];

function fmtQty(n) {
  return Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
}

function normalizeItem(item) {
  if (item.itemQty === undefined) item.itemQty = Number(item.qty ?? 1);
  if (item.unitQty === undefined) item.unitQty = 1;
  if (!item.unit) item.unit = "Nos";
  if (!item.calcMode) item.calcMode = "manual";
  delete item.qty;
  return item;
}

function normalizeAllItems() {
  Object.values(moduleData).forEach(m => {
    if (m && Array.isArray(m.items)) m.items.forEach(normalizeItem);
  });
}

function unitOptionsHtml(selected, customMode) {
  const isCustom = customMode || !UNIT_OPTIONS.includes(selected);
  const options = UNIT_OPTIONS.map(u =>
    `<option value="${safeText(u)}" ${!isCustom && u === selected ? "selected" : ""}>${safeText(u)}</option>`
  ).join("");
  return options + `<option value="__custom__" ${isCustom ? "selected" : ""}>Custom</option>`;
}

function renderItems() {
  const m = moduleData[currentModule];
  if (!m || !Array.isArray(m.items) || !$("itemEditors")) return;

  $("itemCountBadge").textContent = `(${m.items.length} ${m.items.length === 1 ? 'Item' : 'Items'})`;

  $("itemEditors").innerHTML = m.items.map((item, i) => {
    normalizeItem(item);
    const customUnitMode = item.customUnitMode || !UNIT_OPTIONS.includes(item.unit);
    const areaMode = item.calcMode === "area";
    const c = getItemCalculation(item);
    return `
    <div class="item-editor">
      <label>Item ${i+1} Description</label>
      <textarea data-i="${i}" data-key="description" rows="2">${safeText(item.description)}</textarea>
      <label>Unit Qty Calculation</label>
      <select data-i="${i}" data-key="calcMode">
        <option value="manual" ${!areaMode ? "selected" : ""}>Manual Unit Qty</option>
        <option value="area" ${areaMode ? "selected" : ""}>Calculate Area (Width × Height)</option>
      </select>
      ${areaMode ? `
        <div style="display:flex;gap:8px;">
          <div style="flex:1;"><label>Width</label><input type="number" min="0" step="any" data-i="${i}" data-key="width" value="${Number(item.width) || 0}"></div>
          <div style="flex:1;"><label>Height</label><input type="number" min="0" step="any" data-i="${i}" data-key="height" value="${Number(item.height) || 0}"></div>
          <div style="flex:1;"><label>Dimension Unit</label>
            <select data-i="${i}" data-key="dimensionUnit">
              <option value="in" ${(item.dimensionUnit || "in") === "in" ? "selected" : ""}>Inches</option>
              <option value="ft" ${item.dimensionUnit === "ft" ? "selected" : ""}>Feet</option>
              <option value="mm" ${item.dimensionUnit === "mm" ? "selected" : ""}>Millimetres</option>
            </select>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <div style="flex:1;"><label>Unit Qty (Sq. Ft.)</label><input data-role="unitQtyView" value="${c.unitQty.toFixed(2)} Sq. Ft." readonly></div>
          <div style="flex:1;"><label>Item Qty (Pieces)</label><input type="number" min="0" step="any" data-i="${i}" data-key="itemQty" value="${item.itemQty}"></div>
        </div>
      ` : `
        <div style="display:flex;gap:8px;">
          <div style="flex:1;min-width:0;">
            <label>Unit</label>
            <div style="display:flex;gap:5px;">
              <select style="flex:1;min-width:0;" data-i="${i}" data-key="unit">
                ${unitOptionsHtml(item.unit, customUnitMode)}
              </select>
              ${customUnitMode ? `
                <input style="flex:1;min-width:0;" data-i="${i}" data-key="customUnit"
                value="${safeText(item.unit)}" placeholder="Enter unit">
              ` : ""}
            </div>
          </div>
          <div style="flex:1;"><label>Unit Qty</label><input type="number" min="0" step="any" data-i="${i}" data-key="unitQty" value="${item.unitQty}"></div>
          <div style="flex:1;"><label>Item Qty</label><input type="number" min="0" step="any" data-i="${i}" data-key="itemQty" value="${item.itemQty}"></div>
        </div>
      `}
      <label>Total Qty (Unit Qty × Item Qty)</label>
      <input data-role="totalQtyView" value="${fmtQty(c.qty)} ${safeText(c.unit)}" readonly>
      <label>Rate (Rs.) per ${safeText(c.unit)}</label>
      <input type="number" min="0" step="any" data-i="${i}" data-key="rate" value="${item.rate}">
      <button type="button" class="removeItem btn-danger" data-remove="${i}">Remove Item</button>
    </div>`;
  }).join("");
}

function getItemCalculation(item) {
  const itemQty = Math.max(0, Number(item.itemQty ?? item.qty ?? 1) || 0);
  let unitQty, unit;
  if (item.calcMode === "area") {
    const width = Math.max(0, Number(item.width) || 0);
    const height = Math.max(0, Number(item.height) || 0);
    const dimensionUnit = item.dimensionUnit || "in";
    const toFeet = dimensionUnit === "ft" ? 1 : (dimensionUnit === "mm" ? 1 / 304.8 : 1 / 12);
    unitQty = width * toFeet * height * toFeet;
    unit = "Sq. Ft.";
  } else {
    unitQty = Math.max(0, Number(item.unitQty ?? 1) || 0);
    unit = item.unit || "Nos";
  }
  return { unitQty, itemQty, qty: unitQty * itemQty, unit };
}

function refreshItemViews(editor, item) {
  if (!editor) return;
  const c = getItemCalculation(item);
  const u = editor.querySelector('[data-role="unitQtyView"]');
  if (u) u.value = c.unitQty.toFixed(2) + " " + c.unit;
  const t = editor.querySelector('[data-role="totalQtyView"]');
  if (t) t.value = fmtQty(c.qty) + " " + c.unit;
}

// UPDATE DOCUMENT PREVIEW CANVAS
function updatePreview() {
  if (!$("paper")) return;
  syncStateFromInputs();
  if (typeof checkDuplicateDocNumber === "function") checkDuplicateDocNumber();
  const m = moduleData[currentModule];
  const primaryColor = $("brandColor").value || "#174a83";
  document.documentElement.style.setProperty("--primary", primaryColor);

  const paper = $("paper");
  // ✅ FIX: Production module ka moduleData nahi hota (m = undefined hota hai),
  // isliye m.items.length crash karta tha — logo/stamp/watermark apply nahi hote the.
  // Optional chaining se safe kar diya.
  if ((m?.items?.length ?? 0) >= 6) {
    paper.classList.add("auto-compact");
  } else {
    paper.classList.remove("auto-compact");
  }

  const rawCompanyName = $("companyName").value || "";
  $("pCompanyName").textContent = rawCompanyName.trim()
    ? rawCompanyName.replace(/\r\n/g, "\n").replace(/\n+$/g, "")
    : "YOUR COMPANY NAME";
  const logoH = Math.max(30, Math.min(160, Number(companyState.logoSize) || 70));
  document.documentElement.style.setProperty("--erp-logo-height", logoH + "px");
  let ntnEl = $("pCompanyNtn");
  if (!ntnEl && $("pCompanyName") && $("pCompanyName").parentNode) {
    ntnEl = document.createElement("div");
    ntnEl.id = "pCompanyNtn";
    ntnEl.style.cssText = "font-size:11px;font-weight:700;color:#475569;margin-top:2px;";
    $("pCompanyName").parentNode.insertBefore(ntnEl, $("pCompanyName").nextSibling);
  }
  if (ntnEl) {
    const ntnVal = (companyState.ntn || "").trim();
    ntnEl.textContent = ntnVal ? `NTN / Tax ID: ${ntnVal}` : "";
    ntnEl.style.display = ntnVal ? "block" : "none";
  }
  $("previewLogo").src = logoData || "";
  $("previewLogo").onerror = () => { $("previewLogo").style.display = "none"; };
  $("previewLogo").onload = () => { $("previewLogo").style.display = "block"; };
  $("previewLogo").style.display = logoData ? "block" : "none";

  const addr = $("companyAddress").value.trim();
  const phone = $("companyPhone").value.trim();
  const email = $("companyEmail").value.trim();
  const website = $("companyWebsite").value.trim();

  $("pAddress").textContent = addr;
  $("fAddrWrap").style.display = addr ? "inline-flex" : "none";
  $("pContact").textContent = phone;
  $("fPhoneWrap").style.display = phone ? "inline-flex" : "none";
  $("pEmail").textContent = email;
  $("fEmailWrap").style.display = email ? "inline-flex" : "none";
  $("pWebsite").textContent = website;
  $("fWebsiteWrap").style.display = website ? "inline-flex" : "none";

  // Watermark
  const watermarkMode = $("watermarkMode").value;
  const watermarkEnabled = $("watermarkOn").checked;
  const watermarkOpacity = Number($("watermarkOpacity").value) / 100;
  $("watermarkImage").src = watermarkData || "";
  $("watermarkImage").onerror = () => { $("watermarkImage").style.display = "none"; };
  $("watermarkImage").style.display = (watermarkMode === "image" && watermarkData) ? "block" : "none";
  $("watermarkTextPreview").textContent = $("watermarkText").value;
  $("watermarkTextPreview").style.display = (watermarkMode === "text" && $("watermarkText").value.trim()) ? "block" : "none";
  $("watermarkTextPreview").style.color = $("watermarkTextColor").value;
  $("watermarkTextPreview").style.fontSize = (Number($("watermarkTextSize").value) || 55) + "px";
  $("watermarkImage").style.opacity = watermarkOpacity;
  $("watermarkTextPreview").style.opacity = watermarkOpacity;
  const hasWatermark = watermarkMode === "image" ? Boolean(watermarkData) : Boolean($("watermarkText").value.trim());
  $("watermark").style.display = (watermarkEnabled && hasWatermark) ? "flex" : "none";
  $("watermarkImageSettings").style.display = watermarkMode === "image" ? "block" : "none";
  $("watermarkTextSettings").style.display = watermarkMode === "text" ? "block" : "none";

  // Stamp & Signature
  const showStamp = Boolean(stampData && $("stampOn").checked);
  $("pStamp").src = stampData || "";
  $("pStamp").onerror = () => { $("stampBlock").style.visibility = "hidden"; };
  $("stampBlock").style.visibility = showStamp ? "visible" : "hidden";

  const showSig = Boolean(signatureData && $("signatureOn").checked);
  $("pSignature").src = signatureData || "";
  $("pSignature").onerror = () => { $("signatureBlock").style.visibility = "hidden"; };
  $("signatureBlock").style.visibility = showSig ? "visible" : "hidden";

  if (currentModule === "production") {
    renderProductionPreview();
    return;
  }

  let badgeText = "QUOTATION";
  let metaHtml = "";
  let statusHtml = "";
  let clientHeader = "Quotation Prepared For";
  let clientName = m.clientName || "Valued Customer";
  let clientPhone = m.clientPhone ? "Contact: " + safeText(m.clientPhone) : "";
  let clientAddress = m.clientAddress ? "Address: " + safeText(m.clientAddress) : "";
  let bottomType = "Computer Generated Official Quotation";
  let stampLabel = "Company Stamp";
  let signatureLabel = "Authorized Signature";
  let extraInfoHtml = "";

  if (currentModule === "quotation") {
    badgeText = "QUOTATION";
    metaHtml = `
      <div><span>Quote #:</span> <strong>${safeText(m.number || "QT-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      <div><span>Valid Until:</span> <strong>${safeText(m.validUntil || "")}</strong></div>
    `;
    clientHeader = "Quotation Prepared For";
    bottomType = "Official Quotation Document";
  } else if (currentModule === "invoice") {
    badgeText = "TAX INVOICE";
    metaHtml = `
      <div><span>Invoice #:</span> <strong>${safeText(m.number || "INV-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      <div><span>Due Date:</span> <strong>${safeText(m.dueDate || "")}</strong></div>
      ${m.refNo ? `<div><span>Ref #:</span> <strong>${safeText(m.refNo)}</strong></div>` : ''}
      ${m.poNumber ? `<div><span>PO #:</span> <strong>${safeText(m.poNumber)}</strong></div>` : ''}
    `;
    let statusClass = m.status === "PAID" ? "status-paid" : (m.status === "PARTIAL" ? "status-partial" : "status-unpaid");
    statusHtml = `<span class="status-stamp-tag ${statusClass}">STATUS: ${safeText(m.status)}</span>`;
    clientHeader = "Invoice Billed To";
    bottomType = "Commercial Sales & Tax Invoice";
    if (m.bankDetails) {
      extraInfoHtml = `
        <div class="bank-info-box">
          <strong>Wire Transfer / Bank Payment Details:</strong>
          ${safeText(m.bankDetails).replace(/\n/g, '<br>')}
        </div>`;
    }
  } else if (currentModule === "fbr") {
    badgeText = m.invoiceType ? String(m.invoiceType).toUpperCase() : "FBR DIGITAL INVOICE";
    metaHtml = `
      <div><span>Invoice #:</span> <strong>${safeText(m.number || "FBR-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      ${m.dueDate ? `<div><span>Due Date:</span> <strong>${safeText(m.dueDate)}</strong></div>` : ''}
      ${m.posId ? `<div><span>POS ID:</span> <strong>${safeText(m.posId)}</strong></div>` : ''}
      ${m.sellerNtn ? `<div><span>Seller NTN:</span> <strong>${safeText(m.sellerNtn)}</strong></div>` : ''}
      ${m.sellerStrn ? `<div><span>STRN:</span> <strong>${safeText(m.sellerStrn)}</strong></div>` : ''}
    `;
    statusHtml = `<span class="status-stamp-tag status-paid">FBR USIN: ${safeText(m.fiscalNumber || "PENDING")}</span>`;
    clientHeader = "Buyer / Customer Details";
    if (m.buyerNtn) {
      clientPhone = (clientPhone ? clientPhone + " | " : "") + "NTN/CNIC: " + safeText(m.buyerNtn);
    }
    bottomType = "FBR POS / Digital Sales Tax Invoice";
  } else if (currentModule === "purchaseOrder") {
    badgeText = "PURCHASE ORDER";
    metaHtml = `
      <div><span>PO #:</span> <strong>${safeText(m.number || "PO-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      <div><span>Delivery:</span> <strong>${safeText(m.deliveryDate || "")}</strong></div>
      ${m.paymentTerms ? `<div><span>Terms:</span> <strong>${safeText(m.paymentTerms)}</strong></div>` : ''}
    `;
    clientHeader = "Vendor / Supplier Partner";
    clientName = m.supplierName || "Supplier Name";
    clientPhone = m.supplierPhone ? "Phone: " + safeText(m.supplierPhone) : "";
    clientAddress = m.supplierAddress ? "Address: " + safeText(m.supplierAddress) : "";
    if (m.shipTo) {
      clientAddress += `<br><span style="font-weight:700;color:var(--primary);">Ship To:</span> ${safeText(m.shipTo)}`;
    }
    bottomType = "Official Commercial Purchase Order";
    stampLabel = "Prepared By";
    signatureLabel = "Approved / Authorized By";
  } else if (currentModule === "deliveryChallan") {
    badgeText = "DELIVERY CHALLAN";
    metaHtml = `
      <div><span>Challan #:</span> <strong>${safeText(m.number || "DC-001")}</strong></div>
      <div><span>Dispatch Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      ${m.refNo ? `<div><span>Ref Inv/PO:</span> <strong>${safeText(m.refNo)}</strong></div>` : ''}
    `;
    clientHeader = "Consignee / Deliver To";
    bottomType = "Goods Delivery & Dispatch Note";
    stampLabel = "Dispatched By (Warehouse)";
    signatureLabel = "Received In Good Condition";

    let transportDetails = [];
    if (m.vehicleNo) transportDetails.push(`Vehicle: <b>${safeText(m.vehicleNo)}</b>`);
    if (m.driverInfo) transportDetails.push(`Driver: <b>${safeText(m.driverInfo)}</b>`);
    if (m.biltyNo) transportDetails.push(`Bilty/Tracking: <b>${safeText(m.biltyNo)}</b>`);
    if (transportDetails.length) {
      extraInfoHtml = `
        <div class="bank-info-box" style="background:#f0fdf4;border-color:#bbf7d0;color:#166534;">
          <strong>Logistics & Carrier Details:</strong>
          ${transportDetails.join(' | ')}
        </div>`;
    }
  } else if (currentModule === "proformaInvoice") {
    badgeText = "PROFORMA INVOICE";
    metaHtml = `
      <div><span>Proforma #:</span> <strong>${safeText(m.number || "PI-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      <div><span>Valid Until:</span> <strong>${safeText(m.expiryDate || "")}</strong></div>
      ${m.tradeTerms ? `<div><span>Terms:</span> <strong>${safeText(m.tradeTerms)}</strong></div>` : ''}
      ${m.origin ? `<div><span>Origin:</span> <strong>${safeText(m.origin)}</strong></div>` : ''}
    `;
    clientHeader = "Proforma Billed To";
    bottomType = "Preliminary Proforma Invoice";
    if (m.bankDetails) {
      extraInfoHtml = `
        <div class="bank-info-box">
          <strong>International Wire Transfer (SWIFT / IBAN):</strong>
          ${safeText(m.bankDetails).replace(/\n/g, '<br>')}
        </div>`;
    }
  } else if (currentModule === "salary") {
    // ===== SALARY SLIP RENDER =====
    const gross = (m.basic||0)+(m.hra||0)+(m.conveyance||0)+(m.medical||0)+(m.special||0)+(m.overtime||0);
    const totalDeduct = (m.taxDeduct||0)+(m.eobi||0)+(m.pessi||0)+(m.advance||0)+(m.otherDeduct||0);
    const netPay = Math.max(0, gross - totalDeduct);

    badgeText = "SALARY SLIP";
    metaHtml = `
      <div><span>Slip #:</span> <strong>${safeText(m.number || "SAL-001")}</strong></div>
      <div><span>Month:</span> <strong>${safeText(m.month || "")}</strong></div>
      <div><span>Pay Date:</span> <strong>${safeText(m.payDate || "")}</strong></div>
    `;
    clientHeader = "Employee Details";
    clientName = m.empName || "Employee Name";
    clientPhone = `ID: <b>${safeText(m.empId||"")}</b>${m.designation ? ` &nbsp;|&nbsp; Designation: <b>${safeText(m.designation)}</b>` : ""}`;
    clientAddress = `${m.dept ? `Dept: <b>${safeText(m.dept)}</b>` : ""}${m.doj ? ` &nbsp;|&nbsp; DOJ: <b>${safeText(m.doj)}</b>` : ""}`;
    bottomType = "Confidential — Employee Copy";
    stampLabel = "Company Stamp";
    signatureLabel = "Authorized by HR / Management";

    // Earnings & Deductions Table
    $("previewTitle").textContent = "Live Salary Slip Preview";
    $("pDocBadge").textContent = badgeText;
    $("pDocMetaList").innerHTML = metaHtml;
    $("pStatusContainer").innerHTML = "";
    $("pClientHeader").textContent = clientHeader;
    $("pCustomerName").textContent = clientName;
    $("pCustomerPhone").innerHTML = clientPhone;
    $("pCustomerAddress").innerHTML = clientAddress;
    $("pDocBottomType").textContent = bottomType;
    $("pStampLabel").textContent = stampLabel;
    $("pSignatureLabel").textContent = signatureLabel;
    $("pTermsTitle") && ($("pTermsTitle").textContent = "Remarks & Payment Info");
    $("pTerms").textContent = m.terms || "";
    renderQuotationAttachmentsPreview();

    $("previewTableHead").innerHTML = `
      <tr>
        <th style="width:50%;">Earnings</th>
        <th style="width:20%;text-align:right;">Amount (Rs.)</th>
        <th style="width:50%;border-left:2px solid #e2e8f0;">Deductions</th>
        <th style="text-align:right;">Amount (Rs.)</th>
      </tr>`;
    const earningRows = [
      ["Basic Salary", m.basic||0],
      ["House Rent Allowance (HRA)", m.hra||0],
      ["Conveyance / Transport", m.conveyance||0],
      ["Medical Allowance", m.medical||0],
      ["Performance / Special", m.special||0],
      ["Overtime", m.overtime||0],
    ].filter(r => r[1] > 0);
    const deductRows = [
      ["Income Tax / WHT", m.taxDeduct||0],
      ["EOBI", m.eobi||0],
      ["PESSI / Social Security", m.pessi||0],
      ["Advance Recovery", m.advance||0],
      ["Other Deduction", m.otherDeduct||0],
    ].filter(r => r[1] > 0);
    const maxRows = Math.max(earningRows.length, deductRows.length, 1);
    let tableRows = "";
    for (let i = 0; i < maxRows; i++) {
      const e = earningRows[i] || ["", ""];
      const d = deductRows[i] || ["", ""];
      tableRows += `<tr>
        <td>${safeText(e[0])}</td>
        <td style="text-align:right;font-weight:600;">${e[1] !== "" ? "Rs. "+money(e[1]) : ""}</td>
        <td style="border-left:2px solid #e2e8f0;color:#b91c1c;">${safeText(d[0])}</td>
        <td style="text-align:right;font-weight:600;color:#b91c1c;">${d[1] !== "" ? "Rs. "+money(d[1]) : ""}</td>
      </tr>`;
    }
    tableRows += `<tr style="background:#f1f5f9;font-weight:800;border-top:2px solid #cbd5e1;">
      <td>Total Gross Earnings</td>
      <td style="text-align:right;">Rs. ${money(gross)}</td>
      <td style="border-left:2px solid #e2e8f0;">Total Deductions</td>
      <td style="text-align:right;color:#b91c1c;">Rs. ${money(totalDeduct)}</td>
    </tr>`;
    $("previewItems").innerHTML = tableRows;
    $("pTotalsContainer").style.display = "block";
    $("pSubtotal").textContent = "Rs. " + money(gross);
    $("pDiscount").textContent = "Rs. " + money(totalDeduct);
    $("pTax") && ($("pTax").textContent = "");
    $("pGrandTotal").textContent = "Rs. " + money(netPay);
    $("pInvoiceBalanceRows").classList && $("pInvoiceBalanceRows").classList.remove("hidden");
    $("pAmountPaid").textContent = m.payMethod || "Bank Transfer";
    $("pBalanceDue").textContent = m.bankAc ? safeText(m.bankAc) : "—";

    // Net Pay highlight box
    $("pExtraInfoBox").innerHTML = `
      <div style="background:var(--primary);color:#fff;border-radius:6px;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;margin:10px 0;break-inside:avoid;page-break-inside:avoid;">
        <div>
          <div style="font-size:13px;font-weight:700;opacity:0.9;">💵 NET PAY THIS MONTH</div>
          ${m.payMethod ? `<div style="font-size:10.5px;opacity:0.7;margin-top:3px;">Payment via ${safeText(m.payMethod)}</div>` : ""}
        </div>
        <div style="font-size:22px;font-weight:900;letter-spacing:-0.5px;">Rs. ${money(netPay)}</div>
      </div>`;
    return;

  } else if (currentModule === "expense") {
    // ===== EXPENSE VOUCHER RENDER =====
    badgeText = "EXPENSE VOUCHER";
    const statusColors = { APPROVED: "status-paid", PENDING: "status-partial", REJECTED: "status-unpaid" };
    const statusLabels = { APPROVED: "✅ APPROVED", PENDING: "⏳ PENDING", REJECTED: "❌ REJECTED" };
    statusHtml = `<span class="status-stamp-tag ${statusColors[m.status] || "status-paid"}">${statusLabels[m.status] || m.status}</span>`;
    metaHtml = `
      <div><span>Voucher #:</span> <strong>${safeText(m.number || "EXP-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      ${m.refNo ? `<div><span>Ref #:</span> <strong>${safeText(m.refNo)}</strong></div>` : ""}
    `;
    clientHeader = "Submitted By";
    clientName = m.empName || "Employee Name";
    clientPhone = `ID: <b>${safeText(m.empId||"")}</b>${m.dept ? ` &nbsp;|&nbsp; Dept: <b>${safeText(m.dept)}</b>` : ""}`;
    clientAddress = m.costCenter ? `Cost Center: <b>${safeText(m.costCenter)}</b>` : "";
    bottomType = "Official Finance Record";
    stampLabel = "Submitted By";
    signatureLabel = "Approved By";

    if (m.approvedBy || m.payMethod || m.paidTo) {
      extraInfoHtml = `
        <div class="bank-info-box" style="background:#f0fdf4;border-color:#bbf7d0;color:#166534;">
          ${m.payMethod ? `<div><strong>Payment Method:</strong> ${safeText(m.payMethod)}</div>` : ""}
          ${m.paidTo ? `<div><strong>Paid To:</strong> ${safeText(m.paidTo)}</div>` : ""}
          ${m.approvedBy ? `<div><strong>Approved By:</strong> ${safeText(m.approvedBy)}</div>` : ""}
        </div>`;
    }
    $("pInvoiceBalanceRows") && $("pInvoiceBalanceRows").classList.remove("hidden");
    // set after main block below
  } else if (currentModule === "receipt") {
    // ===== CASH RECEIPT / RASEED RENDER =====
    const amt = Number(m.amount || 0);
    const bal = Number(m.balance || 0);
    $("previewTitle").textContent = "Live Cash Receipt Preview";
    $("pDocBadge").textContent = "CASH RECEIPT";
    $("pDocMetaList").innerHTML = `
      <div><span>Receipt #:</span> <strong>${safeText(m.number || "REC-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      ${m.ref ? `<div><span>Ref #:</span> <strong>${safeText(m.ref)}</strong></div>` : ""}
    `;
    $("pStatusContainer").innerHTML = `<span class="status-stamp-tag status-paid">✅ RECEIVED</span>`;
    $("pClientHeader").textContent = "Received With Thanks From";
    $("pCustomerName").textContent = m.from || "Customer Name";
    $("pCustomerPhone").innerHTML = m.phone ? `Phone: <b>${safeText(m.phone)}</b>` : "";
    $("pCustomerAddress").innerHTML = m.address ? safeText(m.address) : "";
    $("pDocBottomType").textContent = "Customer Payment Receipt";
    $("pStampLabel").textContent = "Payer Signature";
    $("pSignatureLabel").textContent = "Received By / Authorized Signature";
    $("pTermsTitle") && ($("pTermsTitle").textContent = "Remarks & Receipt Note");
    $("pTerms").textContent = m.terms || "";
    renderQuotationAttachmentsPreview();

    $("previewTableHead").innerHTML = `
      <tr>
        <th style="width:40%;">Particulars / On Account Of</th>
        <th style="width:20%;">Payment Mode</th>
        <th style="width:20%;">Reference #</th>
        <th style="width:20%;text-align:right;">Amount (Rs.)</th>
      </tr>`;
    $("previewItems").innerHTML = `
      <tr>
        <td>${safeText(m.purpose || "Payment received against goods / services.")}</td>
        <td>${safeText(m.mode || "Cash")}</td>
        <td>${safeText(m.ref || "—")}</td>
        <td style="text-align:right;font-weight:800;color:#059669;">Rs. ${money(amt)}</td>
      </tr>
      <tr style="background:#f8fafc;">
        <td colspan="4" style="font-size:12px;"><strong>Amount in Words:</strong> ${safeText(numberToWordsPKR(amt))}</td>
      </tr>`;

    $("pExtraInfoBox").innerHTML = `
      <div style="background:var(--primary);color:#fff;border-radius:6px;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;margin:10px 0;break-inside:avoid;page-break-inside:avoid;">
        <div>
          <div style="font-size:13px;font-weight:700;opacity:0.9;">💵 AMOUNT RECEIVED</div>
          <div style="font-size:10.5px;opacity:0.8;margin-top:3px;">${safeText(numberToWordsPKR(amt))}</div>
        </div>
        <div style="font-size:22px;font-weight:900;letter-spacing:-0.5px;">Rs. ${money(amt)}</div>
      </div>`;

    $("pSubtotal").textContent = "Rs. " + money(amt);
    $("pDiscount").textContent = "Rs. " + money(bal);
    $("pGrandTotal").textContent = "Rs. " + money(amt);
    $("pInvoiceBalanceRows") && $("pInvoiceBalanceRows").classList.remove("hidden");
    $("pAmountPaid").textContent = m.mode || "Cash";
    $("pBalanceDue").textContent = m.receivedBy || "Cashier";
    return;

  } else if (currentModule === "cheque") {
    // ===== CHEQUE PRINTING RENDER =====
    const amt = Number(m.amount || 0);
    const words = numberToWordsPKR(amt);
    const fmtDate = (m.date || new Date().toISOString().slice(0, 10)).split("-").reverse().join(" / ");
    $("previewTitle").textContent = "Live Cheque Printing Preview";
    $("pDocBadge").textContent = "CHEQUE VOUCHER";
    $("pDocMetaList").innerHTML = `
      <div><span>Cheque #:</span> <strong>${safeText(m.number || "CHQ-001")}</strong></div>
      <div><span>Date:</span> <strong>${safeText(m.date || "")}</strong></div>
      <div><span>Bank:</span> <strong>${safeText(m.bank || "")}</strong></div>
    `;
    $("pStatusContainer").innerHTML = m.acPayee ? `<span class="status-stamp-tag status-paid">A/C PAYEE ONLY</span>` : `<span class="status-stamp-tag status-partial">BEARER / OPEN</span>`;
    $("pClientHeader").textContent = "Cheque Counterfoil & Office Record";
    $("pCustomerName").textContent = m.payee || "Payee Name";
    $("pCustomerPhone").innerHTML = `Bank: <b>${safeText(m.bank || "")}</b>${m.accountNo ? ` &nbsp;|&nbsp; A/C: <b>${safeText(m.accountNo)}</b>` : ""}`;
    $("pCustomerAddress").innerHTML = `Amount in Words: <b>${safeText(words)}</b>`;
    $("pDocBottomType").textContent = "Bank Cheque Record";
    $("pStampLabel").textContent = "Prepared By";
    $("pSignatureLabel").textContent = "Authorized Signatory";
    $("pTermsTitle") && ($("pTermsTitle").textContent = "Cheque Memo / Purpose");
    $("pTerms").textContent = m.terms || "";
    renderQuotationAttachmentsPreview();

    if ($("chequeLeafContainer")) {
      $("chequeLeafContainer").innerHTML = `
        <div class="cheque-leaf ${m.blankMode ? "blank-print" : ""}">
          ${m.acPayee ? `<div class="chq-ac-payee">A/C PAYEE ONLY</div>` : ""}
          <div class="chq-top-row">
            <div class="chq-bank-title chq-guide">${safeText(m.bank || "PAKISTAN BANK")}</div>
            <div class="chq-date-box">${safeText(fmtDate)}</div>
          </div>
          <div class="chq-row">
            <span class="chq-label chq-guide">Pay</span>
            <div class="chq-value-line">${safeText(m.payee || "Payee Name")}</div>
          </div>
          <div class="chq-amount-row">
            <div class="chq-words-box">
              <span class="chq-label chq-guide" style="margin-right:6px;">Rupees</span>
              ${safeText(words)}
            </div>
            <div class="chq-figure-box">PKR ${money(amt)}/-</div>
          </div>
          <div class="chq-bottom-row">
            <div class="chq-micr chq-guide">⑈ ${safeText(m.number || "000001")} ⑈ &nbsp; ${safeText(m.accountNo || "0000-0000000-01")}</div>
            <div class="chq-sign-line chq-guide">Authorized Signature(s)</div>
          </div>
        </div>`;
    }
    $("pExtraInfoBox").innerHTML = "";
    $("pSubtotal").textContent = "Rs. " + money(amt);
    $("pDiscount").textContent = m.acPayee ? "A/C Payee" : "Bearer";
    $("pGrandTotal").textContent = "Rs. " + money(amt);
    return;

  } else if (currentModule === "attendance") {
    // ===== ATTENDANCE SHEET RENDER =====
    const staff = Array.isArray(m.staff) ? m.staff : [];
    const workDays = Math.max(1, Number(m.workDays || 26));
    let monthLabel = m.month || "";
    if (monthLabel && monthLabel.includes("-")) {
      const [yr, mo] = monthLabel.split("-");
      const mn = ["January","February","March","April","May","June","July","August","September","October","November","December"][Number(mo) - 1] || mo;
      monthLabel = `${mn} ${yr}`;
    }
    $("previewTitle").textContent = "Live Attendance Sheet Preview";
    $("pDocBadge").textContent = "ATTENDANCE SHEET";
    $("pDocMetaList").innerHTML = `
      <div><span>Sheet #:</span> <strong>${safeText(m.number || "ATT-001")}</strong></div>
      <div><span>Month:</span> <strong>${safeText(monthLabel || "Current Month")}</strong></div>
      <div><span>Working Days:</span> <strong>${workDays} Days</strong></div>
    `;
    $("pStatusContainer").innerHTML = `<span class="status-stamp-tag status-paid">HR REGISTER</span>`;
    $("pClientHeader").textContent = "Register Details";
    $("pCustomerName").textContent = m.dept || "All Staff";
    $("pCustomerPhone").innerHTML = m.supervisor ? `Supervisor / HR: <b>${safeText(m.supervisor)}</b>` : "";
    $("pCustomerAddress").innerHTML = `Total Staff Listed: <b>${staff.length}</b>`;
    $("pDocBottomType").textContent = "HR Attendance Register";
    $("pStampLabel").textContent = "Prepared By (Timekeeper / HR)";
    $("pSignatureLabel").textContent = "Approved By (Manager)";
    $("pTermsTitle") && ($("pTermsTitle").textContent = "HR Remarks");
    $("pTerms").textContent = m.terms || "";
    renderQuotationAttachmentsPreview();

    $("previewTableHead").innerHTML = `
      <tr>
        <th style="width:32px;text-align:center;">#</th>
        <th>Employee Name</th>
        <th>Designation</th>
        <th style="text-align:center;">Present</th>
        <th style="text-align:center;">Absent</th>
        <th style="text-align:center;">Leave</th>
        <th style="text-align:center;">Late</th>
        <th style="text-align:center;">OT (Hrs)</th>
        <th style="text-align:right;">Att. %</th>
      </tr>`;

    let totalPct = 0;
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalOt = 0;
    $("previewItems").innerHTML = staff.length ? staff.map((s, idx) => {
      const p = Number(s.present || 0);
      const a = Number(s.absent || 0);
      const l = Number(s.leave || 0);
      const lt = Number(s.late || 0);
      const ot = Number(s.ot || 0);
      const pct = Math.min(100, Math.round((p / workDays) * 100));
      totalPct += pct;
      totalPresent += p;
      totalAbsent += a;
      totalOt += ot;
      return `<tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-weight:700;">${safeText(s.name || "Staff")}</td>
        <td>${safeText(s.designation || "-")}</td>
        <td style="text-align:center;color:#059669;font-weight:700;">${p}</td>
        <td style="text-align:center;color:#dc2626;font-weight:700;">${a}</td>
        <td style="text-align:center;">${l}</td>
        <td style="text-align:center;">${lt}</td>
        <td style="text-align:center;">${ot}</td>
        <td style="text-align:right;font-weight:800;">${pct}%</td>
      </tr>`;
    }).join("") : `<tr><td colspan="9" style="text-align:center;color:#64748b;">No staff added yet.</td></tr>`;

    const avgPct = staff.length ? Math.round(totalPct / staff.length) : 0;
    $("pExtraInfoBox").innerHTML = `
      <div class="bank-info-box" style="background:#f8fafc;border-color:#cbd5e1;color:#0f172a;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div><strong>Total Present Days:</strong> ${totalPresent}</div>
        <div><strong>Total Absent Days:</strong> ${totalAbsent}</div>
        <div><strong>Total Overtime:</strong> ${totalOt} Hrs</div>
        <div><strong>Average Attendance:</strong> ${avgPct}%</div>
      </div>`;

    $("pSubtotal").textContent = String(staff.length);
    $("pDiscount").textContent = workDays + " Days";
    $("pGrandTotal").textContent = avgPct + "%";
    return;
  }

  $("previewTitle").textContent = "Live " + badgeText.toLowerCase().replace(/\b\w/g, c=>c.toUpperCase()) + " Preview";
  $("pDocBadge").textContent = badgeText;
  $("pDocMetaList").innerHTML = metaHtml;
  $("pStatusContainer").innerHTML = statusHtml;
  $("pClientHeader").textContent = clientHeader;
  $("pCustomerName").textContent = clientName;
  $("pCustomerPhone").innerHTML = clientPhone;
  $("pCustomerAddress").innerHTML = clientAddress;
  $("pDocBottomType").textContent = bottomType;
  $("pStampLabel").textContent = stampLabel;
  $("pSignatureLabel").textContent = signatureLabel;
  $("pExtraInfoBox").innerHTML = extraInfoHtml;
  $("pTerms").textContent = m.terms || "";
  renderQuotationAttachmentsPreview();

  // Table Columns
  let subtotal = 0;
  const isChallanNoPrices = (currentModule === "deliveryChallan" && !m.showPrices);

  if (isChallanNoPrices) {
    $("previewTableHead").innerHTML = `
      <tr>
        <th style="width: 32px; text-align: center;">#</th>
        <th>Item Description & Specifications</th>
        <th style="width: 62px; text-align: center;">Unit</th>
        <th style="width: 78px; text-align: center;">Unit Qty</th>
        <th style="width: 78px; text-align: center;">Item Qty</th>
        <th style="width: 90px; text-align: center;">Total Qty</th>
      </tr>`;
    $("previewItems").innerHTML = m.items.map((item, i) => {
      const c = getItemCalculation(item);
      return `
      <tr>
        <td style="text-align:center;font-weight:600;">${i+1}</td>
        <td style="white-space: pre-line;">${safeText(item.description)}</td>
        <td style="text-align:center;font-size:10px;color:#64748b;">${safeText(c.unit)}</td>
        <td style="text-align:center;">${fmtQty(c.unitQty)}</td>
        <td style="text-align:center;">${fmtQty(c.itemQty)}</td>
        <td style="text-align:center;font-weight:700;">${fmtQty(c.qty)}</td>
      </tr>`;
    }).join("");
    $("pTotalsContainer").style.display = "none";
  } else {
    $("previewTableHead").innerHTML = `
      <tr>
        <th style="width: 32px; text-align: center;">#</th>
        <th>Description</th>
        <th style="width: 62px; text-align: center;">Unit</th>
        <th style="width: 72px; text-align: center;">Unit Qty</th>
        <th style="width: 70px; text-align: center;">Item Qty</th>
        <th style="width: 88px; text-align: right;">Rate (Rs.)</th>
        <th style="width: 105px; text-align: right;">Amount (Rs.)</th>
      </tr>`;
    $("previewItems").innerHTML = m.items.map((item, i) => {
      const c = getItemCalculation(item);
      const rate = Math.max(0, Number(item.rate) || 0);
      const amount = c.qty * rate;
      subtotal += amount;
      return `
        <tr>
          <td style="text-align:center;font-weight:600;">${i+1}</td>
          <td style="white-space: pre-line;">${safeText(item.description)}</td>
          <td style="text-align:center;font-size:10px;color:#64748b;">${safeText(c.unit)}</td>
          <td style="text-align:center;">${fmtQty(c.unitQty)}</td>
          <td style="text-align:center;">${fmtQty(c.itemQty)}</td>
          <td style="text-align:right;">${money(rate)}</td>
          <td style="text-align:right;font-weight:600;">${money(amount)}</td>
        </tr>`;
    }).join("");
    $("pTotalsContainer").style.display = "block";
  }

  const discountPercent = Math.min(100, Math.max(0, Number(m.discount) || 0));
  const discount = subtotal * discountPercent / 100;
  const taxable = Math.max(0, subtotal - discount);
  const taxPercent = Math.max(0, Number(m.tax) || 0);
  const tax = taxable * taxPercent / 100;
  const furtherTaxPercent = currentModule === "fbr" ? Math.max(0, Number(m.furtherTax) || 0) : 0;
  const furtherTax = taxable * furtherTaxPercent / 100;
  const posFee = currentModule === "fbr" ? Math.max(0, Number(m.posFee) || 0) : 0;
  const grandTotal = taxable + tax + furtherTax + posFee;

  $("pSubtotal").textContent = "Rs. " + money(subtotal);
  $("pDiscount").textContent = "Rs. " + money(discount) + (discountPercent ? ` (${discountPercent}%)` : "");
  $("pTax").textContent = "Rs. " + money(tax) + (taxPercent ? ` (${taxPercent}%)` : "");
  $("pGrandTotal").textContent = "Rs. " + money(grandTotal);

  if (currentModule === "fbr") {
    if ($("pFbrFurtherTax")) $("pFbrFurtherTax").textContent = "Rs. " + money(furtherTax) + (furtherTaxPercent ? ` (${furtherTaxPercent}%)` : "");
    if ($("pFbrPosFee")) $("pFbrPosFee").textContent = "Rs. " + money(posFee);
    if ($("pFbrExtraTotals")) $("pFbrExtraTotals").classList.remove("hidden");

    const qrPayload = `FBR|USIN:${m.fiscalNumber || m.number || "FBR-001"}|POS:${m.posId || "-"}|NTN:${m.sellerNtn || "-"}|DT:${m.date || getTodayIso()}|TOT:${grandTotal.toFixed(2)}`;
    const qrSvg = generateQrSvg(qrPayload, 86);
    $("pExtraInfoBox").innerHTML = `
      <div class="fbr-qr-box">
        <div class="fbr-qr-svg">${qrSvg}</div>
        <div class="fbr-qr-meta">
          <strong style="color:var(--primary);display:block;margin-bottom:2px;">FBR Fiscal Verification QR</strong>
          <div><b>Fiscal #:</b> ${safeText(m.fiscalNumber || "PENDING")}</div>
          <div><b>POS ID:</b> ${safeText(m.posId || "-")} | <b>Mode:</b> ${safeText(m.paymentMode || "Cash")}</div>
          <div><b>Total Payable:</b> Rs. ${money(grandTotal)}</div>
        </div>
      </div>`;
  } else if ($("pFbrExtraTotals")) {
    $("pFbrExtraTotals").classList.add("hidden");
  }

  if (currentModule === "invoice") {
    $("pInvoiceBalanceRows").classList.remove("hidden");
    const amountPaid = Number(m.amountPaid) || 0;
    const balanceDue = Math.max(0, grandTotal - amountPaid);
    $("pAmountPaid").textContent = "Rs. " + money(amountPaid);
    $("pBalanceDue").textContent = "Rs. " + money(balanceDue);
  } else if (currentModule === "expense") {
    $("pInvoiceBalanceRows").classList.remove("hidden");
    $("pAmountPaid").textContent = safeText(m.payMethod || "Cash");
    $("pBalanceDue").textContent = safeText(m.paidTo || "—");
  } else {
    $("pInvoiceBalanceRows").classList.add("hidden");
  }
  if (typeof getErpLang === "function" && getErpLang() === "ur") {
    translateErpDom($("paper") || document.body);
  }
}

// CROSS-PAGE 1-CLICK CONVERSIONS & DOCUMENT HISTORY
function calcDocGrandTotal(m) {
  if (!m) return 0;
  if (Array.isArray(m.items) && m.items.length) {
    let sub = 0;
    m.items.forEach(it => {
      if (typeof getItemCalculation === "function") sub += getItemCalculation(it).total;
    });
    const disc = Number(m.discount || 0);
    const afterDisc = Math.max(0, sub - disc);
    const taxAmt = (afterDisc * Number(m.tax || 0)) / 100;
    return afterDisc + taxAmt;
  }
  return Number(m.amount || 0);
}

function logErpActivity(title, detail, href, level = "info") {
  if (!Array.isArray(managementData.activityLog)) managementData.activityLog = [];
  managementData.activityLog.unshift({
    id: "act_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
    title,
    detail,
    href: href || "index.html",
    level,
    time: new Date().toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" }),
    date: getTodayIso(),
    ts: Date.now()
  });
  if (managementData.activityLog.length > 60) managementData.activityLog.length = 60;
}

function buildCompactDocSnapshot(targetMod, m) {
  try {
    const clone = JSON.parse(JSON.stringify(m));
    if (Array.isArray(clone.attachments)) {
      clone.attachments = clone.attachments.map(att => {
        if (att && typeof att.dataUrl === "string" && att.dataUrl.length > 180000) {
          return Object.assign({}, att, { dataUrl: "", omittedLargeImage: true });
        }
        return att;
      });
    }
    return clone;
  } catch (e) {
    return null;
  }
}

function getDocArchiveMeta(targetMod, m) {
  const date = m.date || m.payDate || (m.month ? m.month + "-01" : getTodayIso());
  const party = m.clientName || m.supplierName || m.empName || m.from || m.payee || m.dept || "";
  const total = calcDocGrandTotal(m);
  const status = m.status || (targetMod === "salary" ? "PROCESSED" : targetMod === "receipt" ? "RECEIVED" : "SAVED");
  const itemsList = Array.isArray(m.items)
    ? m.items.map(it => String(it.description || "").trim()).filter(Boolean)
    : Array.isArray(m.staff)
      ? m.staff.map(s => String(s.name || "").trim()).filter(Boolean)
      : [];
  const itemsSummary = itemsList.join(", ").slice(0, 240);
  return { date, party, total, status, itemsCount: itemsList.length, itemsSummary };
}

function recordDocumentHistory(modName) {
  const targetMod = typeof modName === "string" ? modName : currentModule;
  const m = moduleData[targetMod];
  if (!m || !m.number) return;
  if (!Array.isArray(managementData.docHistory)) managementData.docHistory = [];
  const num = String(m.number).trim();
  if (!num) return;
  const meta = getDocArchiveMeta(targetMod, m);
  const snapshot = buildCompactDocSnapshot(targetMod, m);
  const existing = managementData.docHistory.find(d => d.module === targetMod && String(d.number || "").toLowerCase() === num.toLowerCase());
  const isNew = !existing;
  if (existing) {
    existing.date = meta.date;
    existing.party = meta.party;
    existing.total = meta.total;
    existing.status = meta.status;
    existing.itemsCount = meta.itemsCount;
    existing.itemsSummary = meta.itemsSummary;
    if (snapshot) existing.snapshot = snapshot;
    existing.updatedAt = Date.now();
  } else {
    managementData.docHistory.unshift({
      id: "doc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      module: targetMod,
      number: num,
      date: meta.date,
      party: meta.party,
      total: meta.total,
      status: meta.status,
      itemsCount: meta.itemsCount,
      itemsSummary: meta.itemsSummary,
      snapshot,
      updatedAt: Date.now()
    });
    if (managementData.docHistory.length > 300) managementData.docHistory.length = 300;
  }

  if (targetMod === "purchaseOrder" && Array.isArray(m.items)) {
    if (!Array.isArray(managementData.purchaseHistory)) managementData.purchaseHistory = [];
    m.items.forEach((item, idx) => {
      const desc = String(item.description || "").trim();
      if (!desc) return;
      const calc = getItemCalculation(item);
      const qty = Math.max(0, Number(calc.qty) || 0);
      const unitCost = Math.max(0, Number(item.rate) || 0);
      if (qty <= 0) return;
      const key = `${num.toLowerCase()}__${idx}__${desc.toLowerCase()}`;
      const existingPo = managementData.purchaseHistory.find(p => p.poKey === key);
      const row = {
        id: existingPo ? existingPo.id : ("pur_" + Date.now() + "_" + idx),
        poKey: key,
        date: meta.date,
        poNumber: num,
        supplierName: m.supplierName || "Supplier",
        itemName: desc,
        sku: "",
        qty,
        unit: item.unit || "Pcs",
        unitCost,
        totalCost: qty * unitCost,
        warehouse: m.shipTo || "Main Warehouse",
        notes: "From PO " + num
      };
      if (existingPo) Object.assign(existingPo, row);
      else managementData.purchaseHistory.unshift(row);
    });
    if (managementData.purchaseHistory.length > 300) managementData.purchaseHistory.length = 300;
  }

  if (isNew) {
    const href = (typeof ERP_MODULE_PAGES !== "undefined" && ERP_MODULE_PAGES[targetMod]) ? ERP_MODULE_PAGES[targetMod] : "index.html";
    logErpActivity(`Saved ${num}`, `${meta.party || targetMod} • Rs. ${money(meta.total)}`, href, "success");
  }
  writeStorageState();
}

function checkDuplicateDocNumber() {
  const m = moduleData[currentModule];
  const existingWarn = $("erpDupDocWarn");
  if (!m || !m.number) {
    if (existingWarn) existingWarn.remove();
    return;
  }
  const num = String(m.number).trim().toLowerCase();
  const party = String(m.clientName || m.supplierName || m.empName || m.from || m.payee || "").trim().toLowerCase();
  const date = m.date || m.payDate || "";
  const hist = Array.isArray(managementData.docHistory) ? managementData.docHistory : [];
  const dup = hist.find(d =>
    d.module === currentModule &&
    String(d.number || "").trim().toLowerCase() === num &&
    (String(d.party || "").trim().toLowerCase() !== party || (d.date && date && d.date !== date))
  );
  const tools = document.querySelector(".preview-tools");
  if (!dup) {
    if (existingWarn) existingWarn.remove();
    return;
  }
  if (!existingWarn && tools) {
    const warn = document.createElement("div");
    warn.id = "erpDupDocWarn";
    warn.className = "no-print";
    warn.style.cssText = "background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:8px 12px;border-radius:8px;margin-bottom:10px;font-size:12px;font-weight:700;";
    warn.textContent = `⚠️ Duplicate Document # "${m.number}" already exists in history (${dup.party || "Previous record"}, ${dup.date || ""}). Consider using the next sequence number.`;
    tools.insertAdjacentElement("afterend", warn);
  } else if (existingWarn) {
    existingWarn.textContent = `⚠️ Duplicate Document # "${m.number}" already exists in history (${dup.party || "Previous record"}, ${dup.date || ""}). Consider using the next sequence number.`;
  }
}

function convertQuotationToProforma() {
  syncStateFromInputs();
  recordDocumentHistory("quotation");
  const q = moduleData.quotation;
  const pi = moduleData.proformaInvoice;
  if (!pi.number) pi.number = getSequenceNumber("PI");
  pi.refNo = q.number || "QT-001";
  pi.date = getTodayIso();
  pi.clientName = q.clientName;
  pi.clientPhone = q.clientPhone;
  pi.clientAddress = q.clientAddress;
  pi.items = JSON.parse(JSON.stringify(q.items));
  pi.discount = q.discount;
  pi.tax = q.tax;
  saveData(true);
  window.location.href = erpPageUrl("proforma-invoice.html");
}

function convertQuotationToInvoice() {
  syncStateFromInputs();
  recordDocumentHistory("quotation");
  const q = moduleData.quotation;
  const inv = moduleData.invoice;
  if (!inv.number) inv.number = getSequenceNumber("INV");
  inv.refNo = q.number || "QT-001";
  inv.date = getTodayIso();
  inv.clientName = q.clientName;
  inv.clientPhone = q.clientPhone;
  inv.clientAddress = q.clientAddress;
  inv.items = JSON.parse(JSON.stringify(q.items));
  inv.discount = q.discount;
  inv.tax = q.tax;
  saveData(true);
  window.location.href = erpPageUrl("invoice.html");
}

function convertInvoiceToChallan() {
  syncStateFromInputs();
  recordDocumentHistory("invoice");
  const inv = moduleData.invoice;
  const dc = moduleData.deliveryChallan;
  if (!dc.number) dc.number = getSequenceNumber("DC");
  dc.refNo = inv.number || "INV-001";
  dc.date = getTodayIso();
  dc.clientName = inv.clientName;
  dc.clientPhone = inv.clientPhone;
  dc.clientAddress = inv.clientAddress;
  dc.items = JSON.parse(JSON.stringify(inv.items));
  saveData(true);
  window.location.href = erpPageUrl("delivery-challan.html");
}

function convertInvoiceToReceipt() {
  syncStateFromInputs();
  recordDocumentHistory("invoice");
  const inv = moduleData.invoice;
  const rec = moduleData.receipt;
  const grandTotal = calcDocGrandTotal(inv);
  const paid = Number(inv.amountPaid || 0);
  const payNow = paid > 0 ? paid : grandTotal;
  const bal = Math.max(0, grandTotal - payNow);

  rec.number = getSequenceNumber("REC");
  rec.date = getTodayIso();
  rec.ref = inv.number || "INV-001";
  rec.from = inv.clientName || "Customer";
  rec.phone = inv.clientPhone || "";
  rec.address = inv.clientAddress || "";
  rec.amount = payNow;
  rec.balance = bal;
  rec.purpose = `Payment received against Tax Invoice # ${inv.number || "INV-001"}`;
  saveData(true);
  window.location.href = erpPageUrl("cash-receipt.html");
}

function convertProformaToInvoice() {
  syncStateFromInputs();
  recordDocumentHistory("proformaInvoice");
  const pi = moduleData.proformaInvoice;
  const inv = moduleData.invoice;
  if (!inv.number) inv.number = getSequenceNumber("INV");
  inv.refNo = pi.number || "PI-001";
  inv.date = getTodayIso();
  inv.clientName = pi.clientName;
  inv.clientPhone = pi.clientPhone;
  inv.clientAddress = pi.clientAddress;
  inv.items = JSON.parse(JSON.stringify(pi.items));
  inv.discount = pi.discount;
  inv.tax = pi.tax;
  saveData(true);
  window.location.href = erpPageUrl("invoice.html");
}

// DIRECTORY (CUSTOMERS & SUPPLIERS)
function toggleDirectory(type) {
  activeDirectoryType = type;
  if (type === "customer") {
    $("tabCustomerBtn").style.background = "var(--primary)";
    $("tabSupplierBtn").style.background = "#64748b";
    $("contactTypeLabel").textContent = "Customer Name";
  } else {
    $("tabCustomerBtn").style.background = "#64748b";
    $("tabSupplierBtn").style.background = "var(--primary)";
    $("contactTypeLabel").textContent = "Supplier / Vendor Name";
  }
  clearContactForm();
  renderDirectory();
}

function saveContact() {
  const name = $("recordContactName").value.trim();
  if (!name) {
    alert("Please enter a name.");
    $("recordContactName").focus();
    return;
  }
  const editId = $("editingContactId").value;
  const list = activeDirectoryType === "customer" ? customers : suppliers;
  const contactObj = {
    id: editId || Date.now().toString(),
    name,
    phone: $("recordContactPhone").value.trim(),
    email: $("recordContactEmail").value.trim(),
    address: $("recordContactAddress").value.trim()
  };

  if (editId) {
    const idx = list.findIndex(c => c.id === editId);
    if (idx !== -1) list[idx] = contactObj;
  } else {
    list.push(contactObj);
  }

  saveData();
  renderDirectory();
  populateDropdowns();
  clearContactForm();
}

function clearContactForm() {
  if (!$("editingContactId")) return;
  $("editingContactId").value = "";
  $("recordContactName").value = "";
  $("recordContactPhone").value = "";
  $("recordContactEmail").value = "";
  $("recordContactAddress").value = "";
  $("saveContactBtn").textContent = "+ Save to Directory";
  $("cancelContactEdit").classList.add("hidden");
}

function editContact(id) {
  const list = activeDirectoryType === "customer" ? customers : suppliers;
  const c = list.find(x => x.id === id);
  if (!c) return;
  $("editingContactId").value = c.id;
  $("recordContactName").value = c.name || "";
  $("recordContactPhone").value = c.phone || "";
  $("recordContactEmail").value = c.email || "";
  $("recordContactAddress").value = c.address || "";
  $("saveContactBtn").textContent = "Update Contact";
  $("cancelContactEdit").classList.remove("hidden");
  $("recordContactName").focus();
}

function deleteContact(id) {
  const list = activeDirectoryType === "customer" ? customers : suppliers;
  const c = list.find(x => x.id === id);
  if (!c || !confirm("Delete " + c.name + "?")) return;
  if (activeDirectoryType === "customer") {
    customers = customers.filter(x => x.id !== id);
  } else {
    suppliers = suppliers.filter(x => x.id !== id);
  }
  saveData();
  renderDirectory();
  populateDropdowns();
  if ($("editingContactId").value === id) clearContactForm();
}

function renderDirectory() {
  if (!$("directoryList")) return;
  const search = $("directorySearch").value.toLowerCase().trim();
  const list = activeDirectoryType === "customer" ? customers : suppliers;
  const filtered = list.filter(c =>
    [c.name, c.phone, c.email, c.address].some(v => String(v || "").toLowerCase().includes(search))
  );

  $("directoryList").innerHTML = filtered.length
    ? filtered.map(c => `
        <div class="item-editor" style="margin-bottom:6px;">
          <div style="font-weight:700;color:#1e293b;">${safeText(c.name)}</div>
          <div style="font-size:11px;color:#64748b;">${safeText(c.phone || "")} ${c.email ? '| ' + safeText(c.email) : ''}</div>
          <div style="font-size:11px;color:#64748b;">${safeText(c.address || "")}</div>
          <div style="margin-top:6px;display:flex;gap:6px;">
            <button type="button" onclick="editContact('${safeText(c.id)}')">Edit</button>
            <button type="button" class="btn-danger" onclick="deleteContact('${safeText(c.id)}')">Delete</button>
          </div>
        </div>
      `).join("")
    : "<p style='font-size:12px;color:#94a3b8;'>No contacts found.</p>";
}

function populateDropdowns() {
  const custOptions = '<option value="">-- Choose Customer --</option>' +
    customers.map(c => `<option value="${safeText(c.id)}">${safeText(c.name)}</option>`).join("");
  const suppOptions = '<option value="">-- Select Supplier --</option>' +
    suppliers.map(c => `<option value="${safeText(c.id)}">${safeText(c.name)}</option>`).join("");

  ["quoteCustomerSelect", "invoiceCustomerSelect", "fbrCustomerSelect", "challanCustomerSelect", "proformaCustomerSelect", "prodCustomerSelect"].forEach(id => {
    if ($(id)) $(id).innerHTML = custOptions;
  });
  if ($("poSupplierSelect")) $("poSupplierSelect").innerHTML = suppOptions;
}

function applySelectedCustomer(id) {
  if (!id) return;
  const c = customers.find(x => x.id === id);
  if (!c) return;

  if (currentModule === "quotation") {
    $("quoteCustomerName").value = c.name || "";
    $("quoteCustomerPhone").value = c.phone || "";
    $("quoteCustomerAddress").value = c.address || "";
  } else if (currentModule === "invoice") {
    $("invoiceCustomerName").value = c.name || "";
    $("invoiceCustomerPhone").value = c.phone || "";
    $("invoiceCustomerAddress").value = c.address || "";
  } else if (currentModule === "fbr") {
    $("fbrCustomerName").value = c.name || "";
    $("fbrCustomerPhone").value = c.phone || "";
    $("fbrCustomerAddress").value = c.address || "";
  } else if (currentModule === "deliveryChallan") {
    $("challanCustomerName").value = c.name || "";
    $("challanCustomerPhone").value = c.phone || "";
    $("challanCustomerAddress").value = c.address || "";
  } else if (currentModule === "proformaInvoice") {
    $("proformaCustomerName").value = c.name || "";
    $("proformaCustomerPhone").value = c.phone || "";
    $("proformaCustomerAddress").value = c.address || "";
  } else if (currentModule === "production") {
    if ($("prodClientName")) $("prodClientName").value = c.name || "";
    if ($("prodClientPhone")) $("prodClientPhone").value = c.phone || "";
  }
  updatePreview();
  saveData();
}

function applySelectedSupplier(id) {
  if (!id) return;
  const s = suppliers.find(x => x.id === id);
  if (!s) return;
  $("poSupplierName").value = s.name || "";
  $("poSupplierPhone").value = s.phone || "";
  $("poSupplierAddress").value = s.address || "";
  updatePreview();
  saveData();
}

// MOBILE VIEWPORT & ZOOM
function setMobileView(view) {
  const layout = $("mainLayout");
  if (!layout) return;
  const btnEdit = $("btnViewEditor");
  const btnPrev = $("btnViewPreview");
  if (view === "editor") {
    layout.classList.add("view-editor");
    layout.classList.remove("view-preview");
    if (btnEdit) btnEdit.classList.add("active");
    if (btnPrev) btnPrev.classList.remove("active");
  } else {
    layout.classList.remove("view-editor");
    layout.classList.add("view-preview");
    if (btnEdit) btnEdit.classList.remove("active");
    if (btnPrev) btnPrev.classList.add("active");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

let isFitWidth = false;
function togglePaperFit() {
  const vp = $("paperViewport");
  const paper = $("paper");
  const btn = $("btnFitToggle");
  if (!vp || !paper) return;
  isFitWidth = !isFitWidth;
  if (isFitWidth) {
    const screenW = vp.clientWidth - 24;
    const scale = Math.min(1, Math.max(0.4, screenW / 820));
    paper.style.transform = `scale(${scale})`;
    paper.style.transformOrigin = "top center";
    paper.style.marginBottom = `-${Math.round((1 - scale) * paper.offsetHeight)}px`;
    if (btn) btn.textContent = "🔍 100% Size";
  } else {
    paper.style.transform = "none";
    paper.style.marginBottom = "0px";
    if (btn) btn.textContent = "📱 Fit to Screen";
  }
}

// PERSISTENCE (SHARED ACROSS ALL PAGES)
function syncCompanyStateFromDom() {
  if (!$("companyName")) return;
  const logoSizeVal = $("logoSizeRange") ? Number($("logoSizeRange").value) : (Number(companyState.logoSize) || 70);
  companyState = {
    name: $("companyName").value,
    address: $("companyAddress").value,
    phone: $("companyPhone").value,
    email: $("companyEmail").value,
    website: $("companyWebsite").value,
    ntn: companyState.ntn || "",
    brandColor: $("brandColor").value,
    logoData,
    logoSize: Math.max(30, Math.min(160, logoSizeVal || 70)),
    stampData,
    signatureData,
    watermarkData,
    watermarkOn: $("watermarkOn").checked,
    watermarkMode: $("watermarkMode").value,
    watermarkText: $("watermarkText").value,
    watermarkTextColor: $("watermarkTextColor").value,
    watermarkTextSize: $("watermarkTextSize").value,
    watermarkOpacity: $("watermarkOpacity").value,
    stampOn: $("stampOn").checked,
    signatureOn: $("signatureOn").checked,
    barcodeEnabled: Boolean(companyState.barcodeEnabled)
  };
}

function applyCompanyStateToDom() {
  if (companyState.brandColor) {
    document.documentElement.style.setProperty("--primary", companyState.brandColor);
  }
  const logoH = Math.max(30, Math.min(160, Number(companyState.logoSize) || 70));
  document.documentElement.style.setProperty("--erp-logo-height", logoH + "px");
  if (!$("companyName")) return;
  $("companyName").value = companyState.name || "";
  $("companyAddress").value = companyState.address || "";
  $("companyPhone").value = companyState.phone || "";
  $("companyEmail").value = companyState.email || "";
  $("companyWebsite").value = companyState.website || "";
  if (companyState.brandColor) $("brandColor").value = companyState.brandColor;
  if ($("logoSizeRange")) {
    $("logoSizeRange").value = logoH;
    if ($("logoSizeVal")) $("logoSizeVal").textContent = logoH + "px";
  }
  $("watermarkOn").checked = companyState.watermarkOn ?? true;
  $("watermarkMode").value = companyState.watermarkMode || "image";
  $("watermarkText").value = companyState.watermarkText || "";
  $("watermarkTextColor").value = companyState.watermarkTextColor || "#999999";
  $("watermarkTextSize").value = companyState.watermarkTextSize || 55;
  $("watermarkOpacity").value = companyState.watermarkOpacity || 7;
  $("stampOn").checked = companyState.stampOn ?? true;
  $("signatureOn").checked = companyState.signatureOn ?? true;
}

function openErpDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(APP_CONFIG.dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(APP_CONFIG.storeName)) {
        db.createObjectStore(APP_CONFIG.storeName);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openErpDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(APP_CONFIG.storeName, "readonly");
      const req = tx.objectStore(APP_CONFIG.storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch (e) { return undefined; }
}

async function idbSet(key, value) {
  try {
    const db = await openErpDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(APP_CONFIG.storeName, "readwrite");
      const req = tx.objectStore(APP_CONFIG.storeName).put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch (e) { return false; }
}

async function idbDelete(key) {
  try {
    const db = await openErpDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(APP_CONFIG.storeName, "readwrite");
      const req = tx.objectStore(APP_CONFIG.storeName).delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch (e) { return false; }
}

let erpSaveTimer = null;
const erpSyncChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("erp_suite_sync_v1") : null;
const ERP_TAB_ID = "tab_" + Math.random().toString(36).slice(2, 10);

function showErpToast(message, type = "info") {
  let box = $("erpToastContainer");
  if (!box) {
    box = document.createElement("div");
    box.id = "erpToastContainer";
    box.className = "no-print erp-toast-container";
    document.body.appendChild(box);
  }
  const toast = document.createElement("div");
  toast.className = `erp-toast erp-toast-${type}`;
  toast.textContent = message;
  box.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

function writeStorageState(immediate = false) {
  const commit = () => {
    erpSaveTimer = null;
    const dataToSave = {
      schemaVersion: APP_CONFIG.schemaVersion,
      company: companyState,
      customers,
      suppliers,
      moduleData,
      managementData,
      recycleBin,
      updatedAt: Date.now(),
      senderTab: ERP_TAB_ID
    };
    try {
      localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(dataToSave));
    } catch (e) { /* IndexedDB handles large payloads beyond 5MB */ }
    idbSet(APP_CONFIG.storageKey, dataToSave);
    if (erpSyncChannel) {
      try { erpSyncChannel.postMessage({ type: "state_updated", updatedAt: dataToSave.updatedAt, senderTab: ERP_TAB_ID }); } catch (e) {}
    }
  };
  if (immediate) {
    if (erpSaveTimer) clearTimeout(erpSaveTimer);
    commit();
    return;
  }
  if (erpSaveTimer) clearTimeout(erpSaveTimer);
  erpSaveTimer = setTimeout(commit, 220);
}

function refreshActiveModuleUi() {
  normalizeAllItems();
  if ($("companyName")) {
    populateDropdowns();
    renderDirectory();
    syncModuleInputsToState();
    renderItems();
    updatePreview();
  } else {
    renderExecutiveDashboard();
    if (currentModule === "inventory" && typeof window.renderInventory === "function") window.renderInventory();
    if (currentModule === "accounts" && typeof window.renderAccounts === "function") window.renderAccounts();
    if (currentModule === "crm" && typeof window.renderCrm === "function") window.renderCrm();
    if (currentModule === "reports" && typeof window.renderReportsPage === "function") window.renderReportsPage();
    if (currentModule === "archive" && typeof window.renderArchivePage === "function") window.renderArchivePage();
    if (currentModule === "hr" && typeof window.renderHrPage === "function") window.renderHrPage();
  }
  if (typeof updateShellBadges === "function") updateShellBadges();
}

let lastExternalSyncAt = 0;
function handleExternalSync(payload) {
  if (payload && payload.senderTab === ERP_TAB_ID) return;
  const now = Date.now();
  if (now - lastExternalSyncAt < 400) return; // BroadcastChannel + storage event dono aate hain — ek hi baar sync karo
  lastExternalSyncAt = now;
  loadData();
  refreshActiveModuleUi();
}

if (erpSyncChannel) {
  erpSyncChannel.onmessage = e => {
    if (e.data && e.data.type === "state_updated") handleExternalSync(e.data);
  };
}
window.addEventListener("storage", e => {
  if (e.key === APP_CONFIG.storageKey && e.newValue) {
    try {
      const parsed = JSON.parse(e.newValue);
      handleExternalSync(parsed);
    } catch (err) {}
  }
});
window.addEventListener("pagehide", () => { if (erpSaveTimer) writeStorageState(true); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && erpSaveTimer) writeStorageState(true);
});

function saveData(immediate = false) {
  try {
    if ($("companyName")) {
      syncStateFromInputs();
      syncCompanyStateFromDom();
    }
    writeStorageState(immediate);
    if ($("saveStatus")) $("saveStatus").textContent = "✓ Saved to IndexedDB & Browser Storage";
  } catch(e) {
    if ($("saveStatus")) $("saveStatus").textContent = "Storage limit reached. Please remove unused records or files.";
  }
}

function syncInvoiceStockOut() {
  if ($("companyName")) syncStateFromInputs();
  const inv = moduleData.invoice;
  if (!inv || !Array.isArray(inv.items) || !inv.items.length) {
    showErpToast("Invoice mein koi line item nahi hai.", "warn");
    return;
  }
  const inventory = managementData.inventory || (managementData.inventory = []);
  const logs = managementData.inventoryLogs || (managementData.inventoryLogs = []);
  const today = getTodayIso();
  let matched = 0;
  let skipped = [];

  inv.items.forEach(item => {
    const desc = String(item.description || "").trim();
    if (!desc) return;
    const calc = getItemCalculation(item);
    const outQty = Math.max(0, Number(calc.qty) || 0);
    if (outQty <= 0) return;

    const target = inventory.find(p =>
      (item.barcode && p.barcode && p.barcode.toLowerCase() === String(item.barcode).toLowerCase()) ||
      (item.sku && p.sku && p.sku.toLowerCase() === String(item.sku).toLowerCase()) ||
      (p.sku && p.sku.toLowerCase() === desc.toLowerCase()) ||
      (p.barcode && p.barcode.toLowerCase() === desc.toLowerCase()) ||
      (p.name && p.name.toLowerCase() === desc.toLowerCase())
    );
    if (!target) {
      skipped.push(desc);
      return;
    }
    const prevQty = Number(target.qty) || 0;
    const deduct = Math.min(prevQty, outQty);
    target.qty = Math.max(0, prevQty - outQty);
    logs.unshift({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      date: today,
      sku: target.sku,
      itemName: target.name,
      delta: -deduct,
      unit: target.unit || item.unit || "Pcs",
      reason: `Invoice ${inv.number || "INV"} (${inv.clientName || "Customer"})`
    });
    matched++;
  });

  if (matched > 0) {
    logErpActivity("Stock Out (Invoice)", `${inv.number || "Invoice"} • ${matched} item(s) deducted`, "inventory.html", "warn");
    saveData(true);
    updateShellBadges();
    showErpToast(`Stock deducted for ${matched} item(s)` + (skipped.length ? ` (${skipped.length} unmatched)` : ""), "success");
  } else {
    showErpToast("Inventory mein matching SKU/Item naam nahi mila. Pehle Inventory mein item add karein.", "warn");
  }
}

function syncPoStockIn() {
  if ($("companyName")) syncStateFromInputs();
  const po = moduleData.purchaseOrder;
  if (!po || !Array.isArray(po.items) || !po.items.length) {
    showErpToast("Purchase Order mein koi line item nahi hai.", "warn");
    return;
  }
  const inventory = managementData.inventory || (managementData.inventory = []);
  const logs = managementData.inventoryLogs || (managementData.inventoryLogs = []);
  const today = getTodayIso();
  let updated = 0;
  let created = 0;

  po.items.forEach(item => {
    const desc = String(item.description || "").trim();
    if (!desc) return;
    const calc = getItemCalculation(item);
    const inQty = Math.max(0, Number(calc.qty) || 0);
    if (inQty <= 0) return;

    let target = inventory.find(p =>
      (p.sku && p.sku.toLowerCase() === desc.toLowerCase()) ||
      (p.name && p.name.toLowerCase() === desc.toLowerCase())
    );
    if (!target) {
      target = {
        id: "inv_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        sku: getSequenceNumber("SKU"),
        name: desc,
        category: "Purchased",
        unit: item.unit || "Pcs",
        qty: 0,
        reorderLevel: 10,
        costPrice: Math.max(0, Number(item.rate) || 0),
        sellPrice: Math.round(Math.max(0, Number(item.rate) || 0) * 1.25),
        warehouse: "Main Warehouse"
      };
      inventory.push(target);
      created++;
    } else {
      updated++;
    }
    target.qty = (Number(target.qty) || 0) + inQty;
    const unitCost = Math.max(0, Number(item.rate) || Number(target.costPrice) || 0);
    if (unitCost > 0) target.costPrice = unitCost;
    if (!Array.isArray(managementData.purchaseHistory)) managementData.purchaseHistory = [];
    managementData.purchaseHistory.unshift({
      id: "pur_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      date: today,
      poNumber: po.number || "PO",
      supplierName: po.supplierName || "Supplier",
      itemName: target.name,
      sku: target.sku || "",
      qty: inQty,
      unit: target.unit || item.unit || "Pcs",
      unitCost,
      totalCost: inQty * unitCost,
      warehouse: target.warehouse || "Main Warehouse",
      notes: "Stocked in from PO"
    });
    if (managementData.purchaseHistory.length > 300) managementData.purchaseHistory.length = 300;
    logs.unshift({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      date: today,
      sku: target.sku,
      itemName: target.name,
      delta: inQty,
      unit: target.unit || "Pcs",
      reason: `PO ${po.number || "PO"} (${po.supplierName || "Supplier"})`
    });
  });

  if (updated + created > 0) {
    logErpActivity("Stock In (PO)", `${po.number || "PO"} • ${updated + created} item(s) received`, "inventory.html", "success");
    saveData(true);
    updateShellBadges();
    showErpToast(`Stock updated: ${updated} existing, ${created} new item(s) added.`, "success");
  } else {
    showErpToast("Valid quantity wale items nahi mile.", "warn");
  }
}

function mergeManagementData(incoming) {
  if (!incoming || typeof incoming !== "object") return;
  if (Array.isArray(incoming.inventory)) managementData.inventory = incoming.inventory;
  if (Array.isArray(incoming.inventoryLogs)) managementData.inventoryLogs = incoming.inventoryLogs;
  if (Array.isArray(incoming.docHistory)) managementData.docHistory = incoming.docHistory;
  if (Array.isArray(incoming.accounts)) managementData.accounts = incoming.accounts;
  if (Array.isArray(incoming.crmLeads)) managementData.crmLeads = incoming.crmLeads;
  if (Array.isArray(incoming.productionJobs)) managementData.productionJobs = incoming.productionJobs;
  if (typeof incoming.activeProductionId === "string") managementData.activeProductionId = incoming.activeProductionId;
  if (Array.isArray(incoming.hrEmployees)) managementData.hrEmployees = incoming.hrEmployees;
  if (Array.isArray(incoming.hrLeaves)) managementData.hrLeaves = incoming.hrLeaves;
  if (Array.isArray(incoming.purchaseHistory)) managementData.purchaseHistory = incoming.purchaseHistory;
  if (Array.isArray(incoming.activityLog)) managementData.activityLog = incoming.activityLog;
}

function migrateErpDataSchema(parsed) {
  if (!parsed || typeof parsed !== "object") return parsed;
  const fromVersion = Number(parsed.schemaVersion || 0);
  if (fromVersion < 1) {
    if (parsed.moduleData && typeof parsed.moduleData === "object") {
      Object.keys(parsed.moduleData).forEach(mod => {
        const m = parsed.moduleData[mod];
        if (!m || typeof m !== "object") return;
        if (m.tax === undefined || m.tax === null || Number.isNaN(Number(m.tax))) m.tax = 0;
        if (m.discount === undefined || m.discount === null || Number.isNaN(Number(m.discount))) m.discount = 0;
        if (!Array.isArray(m.items)) m.items = [];
        if (!m.status) m.status = "DRAFT";
      });
    }
    if (parsed.managementData && typeof parsed.managementData === "object") {
      const md = parsed.managementData;
      ["inventory", "inventoryLogs", "docHistory", "accounts", "crmLeads", "productionJobs", "hrEmployees", "hrLeaves", "activityLog", "purchaseHistory"].forEach(k => {
        if (!Array.isArray(md[k])) md[k] = [];
      });
      md.inventory.forEach(it => {
        if (!it || typeof it !== "object") return;
        it.qty = Number(it.qty || 0);
        it.reorderLevel = Number(it.reorderLevel ?? 10);
        it.costPrice = Number(it.costPrice || 0);
        it.sellPrice = Number(it.sellPrice || 0);
        if (it.isDeleted === undefined) it.isDeleted = false;
      });
      md.docHistory.forEach(d => {
        if (!d || typeof d !== "object") return;
        d.total = Number(d.total || 0);
        if (!d.status) d.status = "SAVED";
        if (d.isDeleted === undefined) d.isDeleted = false;
      });
    }
    parsed.schemaVersion = APP_CONFIG.schemaVersion;
  }
  return parsed;
}

function applyParsedState(parsed) {
  if (!parsed || typeof parsed !== "object") return;
  migrateErpDataSchema(parsed);
  if (parsed.company && typeof parsed.company === "object") {
    companyState = Object.assign({}, companyState, parsed.company);
    logoData = companyState.logoData || "";
    stampData = companyState.stampData || "";
    signatureData = companyState.signatureData || "";
    watermarkData = companyState.watermarkData || "";
    applyCompanyStateToDom();
  }
  if (Array.isArray(parsed.customers)) customers = parsed.customers;
  if (Array.isArray(parsed.suppliers)) suppliers = parsed.suppliers;
  if (parsed.moduleData) {
    Object.keys(parsed.moduleData).forEach(k => {
      if (moduleData[k] && parsed.moduleData[k]) {
        moduleData[k] = Object.assign({}, moduleData[k], parsed.moduleData[k]);
      } else {
        moduleData[k] = parsed.moduleData[k];
      }
    });
  }
  if (parsed.managementData) mergeManagementData(parsed.managementData);
  if (Array.isArray(parsed.recycleBin)) recycleBin = parsed.recycleBin;
  if (parsed.counters && typeof parsed.counters === "object") {
    try { localStorage.setItem(APP_CONFIG.countersKey, JSON.stringify(parsed.counters)); } catch (e) {}
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) return;
    applyParsedState(JSON.parse(raw));
  } catch(e) {
    console.warn("Could not load previous session data.");
  }
}

function handleImage(input, setter) {
  const file = input && input.files && input.files[0];
  if (!file) return;

  // Validate the selected file before reading it.
  if (!file.type || !file.type.startsWith("image/")) {
    alert("Please select a valid image file (PNG, JPG, WEBP, GIF, etc.).");
    input.value = "";
    return;
  }
  const maxImageSize = 5 * 1024 * 1024;
  if (file.size > maxImageSize) {
    alert("Image is too large. Please select an image under 5 MB.");
    input.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== "string" || !reader.result.startsWith("data:image/")) {
      alert("The selected image could not be read. Please try another image.");
      input.value = "";
      return;
    }
    try {
      setter(reader.result);
      updatePreview();
      saveData();
    } catch (error) {
      console.error("Image upload failed:", error);
      alert("Image could not be saved. Please try a smaller image.");
    } finally {
      // Allow selecting the same image again if needed.
      input.value = "";
    }
  };
  reader.onerror = () => {
    console.error("Could not read selected image:", reader.error);
    alert("Could not read this image. Please try another file.");
    input.value = "";
  };
  reader.onabort = () => {
    input.value = "";
  };
  reader.readAsDataURL(file);
}

// ABOUT / DEVELOPER CARD MODAL
function copyDevText(text, btn) {
  const done = () => {
    if (!btn) return;
    const orig = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = orig; }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(String(text)).then(done).catch(() => {});
    return;
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = String(text);
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    done();
  } catch (e) {}
}

function showAbout() {
  const modal = $("aboutModal");
  if (modal) {
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    return;
  }
  const about = $("aboutSection");
  if (!about) return;
  about.classList.remove("hidden");
  about.style.display = "";
  document.body.style.overflow = "hidden";
}

function hideAbout() {
  const modal = $("aboutModal");
  if (modal) {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
    return;
  }
  const about = $("aboutSection");
  const main = $("mainLayout") || $("dashboardMain");
  if (about) {
    about.classList.add("hidden");
    about.style.display = "";
  }
  if (main) {
    main.classList.remove("hidden");
    main.style.display = "";
  }
  document.body.style.overflow = "";
}

window.closeOtherSuiteCategory = function(openCategory) {
  if (!openCategory.open) return;
  document.querySelectorAll('.suite-accordion').forEach(function(category) {
    if (category !== openCategory) category.open = false;
  });
};

// RESET CONTROLS — delegated from document so they work on every page and
// regardless of whether the editor-only companyName element exists.
function showResetConfirmation({ title, message, requireText = false, confirmLabel = "Continue" }) {
  return new Promise(resolve => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-labelledby", "erpResetDialogTitle");
    dialog.style.cssText = "width:min(92vw,440px);border:0;border-radius:14px;padding:22px;box-shadow:0 18px 55px rgba(0,0,0,.28);color:#172033;font:14px/1.5 Arial,sans-serif;";
    const heading = document.createElement("h2");
    heading.id = "erpResetDialogTitle";
    heading.textContent = title;
    heading.style.cssText = "margin:0 0 10px;font-size:19px;";
    const body = document.createElement("p");
    body.textContent = message;
    body.style.cssText = "margin:0 0 16px;color:#475569;";
    dialog.append(heading, body);

    let input = null;
    if (requireText) {
      const label = document.createElement("label");
      label.textContent = 'Type RESET to confirm:';
      label.style.cssText = "display:block;font-weight:700;margin:0 0 6px;";
      input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = "RESET";
      input.style.cssText = "box-sizing:border-box;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:18px;";
      dialog.append(label, input);
    }

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;justify-content:flex-end;gap:9px;";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.style.cssText = "padding:9px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;";
    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.textContent = confirmLabel;
    confirm.style.cssText = "padding:9px 14px;border:0;border-radius:8px;background:#b91c1c;color:#fff;font-weight:700;cursor:pointer;";
    if (requireText) confirm.disabled = true;
    actions.append(cancel, confirm);
    dialog.append(actions);
    document.body.append(dialog);

    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      try { dialog.close(); } catch (_) {}
      dialog.remove();
      resolve(value);
    };
    cancel.addEventListener("click", () => finish(false));
    confirm.addEventListener("click", () => finish(!requireText || input.value.trim() === "RESET"));
    if (input) input.addEventListener("input", () => { confirm.disabled = input.value.trim() !== "RESET"; });
    dialog.addEventListener("cancel", event => { event.preventDefault(); finish(false); });
    dialog.addEventListener("click", event => { if (event.target === dialog) finish(false); });
    dialog.showModal();
    if (input) input.focus();
  });
}

function resetActiveDocument() {
  if (currentModule === "production") {
    const job = getActiveProductionJob();
    if (!job) throw new Error("No active Job Card was found.");
    job.bom = [{ material: "Primary Raw Material", qty: 1, unit: "Units", cost: 0 }];
    job.notes = "";
    syncProductionInputsFromState();
    renderBomEditors();
  } else {
    const defaults = DEFAULT_MODULE_DATA[currentModule];
    const target = moduleData[currentModule];
    if (!defaults || !target) throw new Error("This document module does not have reset defaults.");
    Object.keys(target).forEach(key => delete target[key]);
    Object.assign(target, JSON.parse(JSON.stringify(defaults)));
    syncModuleInputsToState();
    if (currentModule === "quotation" && typeof renderQuotationAttachmentsEditor === "function") renderQuotationAttachmentsEditor();
    if (typeof renderItems === "function") renderItems();
  }
  updatePreview();
  saveData();
}

async function factoryResetErpData() {
  // This ERP owns a dedicated IndexedDB database. Clear its object store,
  // but remove only this application's LocalStorage keys (not other GitHub Pages apps).
  const db = await openErpDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(APP_CONFIG.storeName, "readwrite");
      tx.objectStore(APP_CONFIG.storeName).clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not clear ERP IndexedDB storage."));
      tx.onabort = () => reject(tx.error || new Error("ERP IndexedDB reset was aborted."));
    });
  } finally {
    db.close();
  }

  [APP_CONFIG.storageKey, APP_CONFIG.countersKey, APP_CONFIG.recycleKey].forEach(key => localStorage.removeItem(key));

  // Clear in-memory state as well, so a blocked/failed reload cannot leave stale data visible.
  companyState = {
    name: "", address: "", phone: "", email: "", website: "", brandColor: "#174a83",
    logoData: "", stampData: "", signatureData: "", watermarkData: "", watermarkOn: true,
    watermarkMode: "image", watermarkText: "", watermarkTextColor: "#999999",
    watermarkTextSize: 55, watermarkOpacity: 7, stampOn: true, signatureOn: true
  };
  logoData = stampData = signatureData = watermarkData = "";
  customers = [];
  suppliers = [];
  recycleBin = [];
  Object.keys(moduleData).forEach(key => {
    Object.keys(moduleData[key]).forEach(field => delete moduleData[key][field]);
    Object.assign(moduleData[key], JSON.parse(JSON.stringify(DEFAULT_MODULE_DATA[key])));
  });
  managementData = createDefaultManagementData();
}

function bindResetControls() {
  if (document.documentElement.dataset.erpResetControlsBound === "true") return;
  document.documentElement.dataset.erpResetControlsBound = "true";

  document.addEventListener("click", async event => {
    const activeButton = event.target.closest("#resetCurrentDocBtn");
    const factoryButton = event.target.closest("#factoryResetBtn");
    if (!activeButton && !factoryButton) return;
    event.preventDefault();
    event.stopPropagation();
    const button = activeButton || factoryButton;
    if (button.disabled) return;

    if (activeButton) {
      const ok = await showResetConfirmation({
        title: "Reset Active Document?",
        message: currentModule === "production"
          ? "The active Job Card BOM and notes will return to their default values. Other Job Card details will remain unchanged."
          : `All fields and line items in the active ${currentModule} document will return to their original defaults. Other documents and company records will not be affected.`,
        confirmLabel: "Reset Document"
      });
      if (!ok) return;
      try {
        resetActiveDocument();
        button.blur();
        if (typeof showToast === "function") showToast("Active document reset successfully.");
        else if ($("saveStatus")) $("saveStatus").textContent = "✓ Active document reset";
      } catch (error) {
        console.error("Active document reset failed:", error);
        alert("Could not reset this document: " + (error.message || "Unknown error"));
      }
      return;
    }

    const ok = await showResetConfirmation({
      title: "Factory Reset ERP?",
      message: "This permanently clears ERP data saved by this app in this browser, including company profile, documents, customers, suppliers, inventory, accounts, CRM and production records. It does not delete files from GitHub Pages or affect other websites.",
      requireText: true,
      confirmLabel: "Erase All ERP Data"
    });
    if (!ok) return;

    button.disabled = true;
    const oldText = button.textContent;
    button.textContent = "Resetting…";
    try {
      await factoryResetErpData();
      // Replace the current page state with clean defaults after storage is cleared.
      window.location.reload();
    } catch (error) {
      console.error("Factory Reset failed:", error);
      button.disabled = false;
      button.textContent = oldText || "Factory Reset";
      alert("Factory Reset could not finish. Please close other ERP tabs and try again. Details: " + (error && error.message ? error.message : "Storage access error"));
    }
  });
}

// BIND EVENTS ON DOCUMENT PAGES
function bindEditorEvents() {
  if (!$("companyName")) return;

  if ($("logoFile")) $("logoFile").addEventListener("change", e => handleImage(e.target, v => logoData = v));
  if ($("stampFile")) $("stampFile").addEventListener("change", e => handleImage(e.target, v => stampData = v));
  if ($("signatureFile")) $("signatureFile").addEventListener("change", e => handleImage(e.target, v => signatureData = v));
  if ($("watermarkFile")) $("watermarkFile").addEventListener("change", e => handleImage(e.target, v => watermarkData = v));

  if ($("saveContactBtn")) $("saveContactBtn").addEventListener("click", saveContact);
  if ($("cancelContactEdit")) $("cancelContactEdit").addEventListener("click", clearContactForm);
  if ($("directorySearch")) $("directorySearch").addEventListener("input", renderDirectory);

  if ($("itemEditors")) {
    $("itemEditors").addEventListener("keydown", event => {
      if (event.target.dataset.key === "description" && event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
      }
    });

    $("itemEditors").addEventListener("input", event => {
      const i = event.target.dataset.i;
      const key = event.target.dataset.key;
      if (i === undefined || !key) return;
      const item = moduleData[currentModule].items[Number(i)];
      if (key === "customUnit") {
        item.unit = event.target.value;
        item.customUnitMode = true;
      } else if (["description", "unit", "calcMode", "dimensionUnit"].includes(key)) {
        item[key] = event.target.value;
      } else {
        item[key] = Math.max(0, Number(event.target.value) || 0);
      }
      refreshItemViews(event.target.closest(".item-editor"), item);
      updatePreview();
      saveData();
    });

    $("itemEditors").addEventListener("change", event => {
      const key = event.target.dataset.key;
      if (key === "unit") {
        const i = Number(event.target.dataset.i);
        const item = moduleData[currentModule].items[i];
        if (event.target.value === "__custom__") {
          item.customUnitMode = true;
          item.unit = "";
        } else {
          item.unit = event.target.value;
          item.customUnitMode = false;
        }
        renderItems();
        updatePreview();
        saveData();
      } else if (key === "calcMode") {
        renderItems();
        updatePreview();
        saveData();
      }
    });

    $("itemEditors").addEventListener("click", event => {
      const i = event.target.dataset.remove;
      if (i === undefined) return;
      moduleData[currentModule].items.splice(Number(i), 1);
      renderItems();
      updatePreview();
      saveData();
    });
  }

  if ($("addAttStaffBtn")) {
    $("addAttStaffBtn").addEventListener("click", () => {
      if (!moduleData.attendance) return;
      if (!Array.isArray(moduleData.attendance.staff)) moduleData.attendance.staff = [];
      moduleData.attendance.staff.push({ name: "New Staff", designation: "Staff", present: 26, absent: 0, leave: 0, late: 0, ot: 0 });
      renderAttendanceEditors();
      updatePreview();
      saveData();
    });
  }

  if ($("attStaffEditors")) {
    $("attStaffEditors").addEventListener("input", e => {
      const i = e.target.getAttribute("data-att-i");
      const k = e.target.getAttribute("data-att-key");
      if (i === null || !k || !moduleData.attendance) return;
      const row = moduleData.attendance.staff[Number(i)];
      if (!row) return;
      row[k] = (k === "name" || k === "designation") ? e.target.value : (Number(e.target.value) || 0);
      updatePreview();
      saveData();
    });
    $("attStaffEditors").addEventListener("click", e => {
      const rem = e.target.getAttribute("data-att-remove");
      if (rem === null || !moduleData.attendance) return;
      moduleData.attendance.staff.splice(Number(rem), 1);
      renderAttendanceEditors();
      updatePreview();
      saveData();
    });
  }

  if ($("addItem")) {
    $("addItem").addEventListener("click", () => {
      moduleData[currentModule].items.push({
        description: "New Product / Line Item",
        unit: "Nos",
        unitQty: 1,
        itemQty: 1,
        calcMode: "manual",
        width: 0,
        height: 0,
        dimensionUnit: "in",
        rate: 0
      });
      renderItems();
      updatePreview();
      saveData();
    });
  }

  document.querySelectorAll("input, textarea, select").forEach(el => {
    if (el.type === "file" || el.dataset.noAutosync === "true") return;
    el.addEventListener("input", () => { updatePreview(); saveData(); });
    el.addEventListener("change", () => { updatePreview(); saveData(); });
  });

}

// =====================================
// OFFLINE ISO 18004 QR CODE SVG GENERATOR (FBR MODULE)
// =====================================
function generateQrSvg(text, sizePx = 92) {
  const bytes = Array.from(new TextEncoder().encode(String(text || "")));
  const SPECS = [
    [1, 21, 16, 10, 1, 16, 0, 0, []],
    [2, 25, 28, 16, 1, 28, 0, 0, [6, 18]],
    [3, 29, 44, 26, 1, 44, 0, 0, [6, 22]],
    [4, 33, 64, 18, 2, 32, 0, 0, [6, 26]],
    [5, 37, 86, 24, 2, 43, 0, 0, [6, 30]],
    [6, 41, 108, 16, 4, 27, 0, 0, [6, 34]],
    [7, 45, 124, 18, 4, 31, 0, 0, [6, 22, 38]],
    [8, 49, 154, 22, 2, 38, 2, 39, [6, 24, 42]]
  ];
  let spec = SPECS.find(s => (bytes.length + 2) <= s[2]);
  if (!spec) {
    spec = SPECS[SPECS.length - 1];
    bytes.length = spec[2] - 2;
  }
  const [ver, N, totalData, ecLen, g1Cnt, g1Data, g2Cnt, g2Data, align] = spec;
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11D : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  function rsEncode(data, ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
      rem[ecCount - 1] = 0;
      for (let j = 0; j < ecCount; j++) rem[j] ^= gfMul(poly[j + 1], factor);
    }
    return rem;
  }
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, totalData * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataCodewords.push(v);
  }
  const pads = [0xEC, 0x11];
  let pi = 0;
  while (dataCodewords.length < totalData) dataCodewords.push(pads[pi++ % 2]);
  const dataBlocks = [], ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < g1Cnt; b++) {
    const blk = dataCodewords.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecLen));
  }
  for (let b = 0; b < g2Cnt; b++) {
    const blk = dataCodewords.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecLen));
  }
  const finalCodewords = [];
  const maxD = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxD; i++) for (const blk of dataBlocks) if (i < blk.length) finalCodewords.push(blk[i]);
  for (let i = 0; i < ecLen; i++) for (const blk of ecBlocks) finalCodewords.push(blk[i]);

  const grid = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
  const reserved = Array.from({ length: N }, () => new Uint8Array(N));
  const setMod = (r, c, val, isFunc = true) => {
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    grid[r][c] = val ? 1 : 0;
    if (isFunc) reserved[r][c] = 1;
  };
  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= N || c >= N) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setMod(r, c, inOuter && (onRing || inCenter) ? 1 : 0, true);
      }
    }
  };
  placeFinder(0, 0); placeFinder(0, N - 7); placeFinder(N - 7, 0);
  for (const r of align) for (const c of align) {
    if (reserved[r][c]) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      setMod(r + dr, c + dc, (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)) ? 1 : 0, true);
    }
  }
  for (let i = 8; i < N - 8; i++) {
    if (!reserved[6][i]) setMod(6, i, i % 2 === 0 ? 1 : 0, true);
    if (!reserved[i][6]) setMod(i, 6, i % 2 === 0 ? 1 : 0, true);
  }
  setMod(N - 8, 8, 1, true);
  for (let i = 0; i < 9; i++) { reserved[8][i] = 1; reserved[i][8] = 1; }
  for (let i = N - 8; i < N; i++) { reserved[8][i] = 1; reserved[i][8] = 1; }
  if (ver >= 7) {
    let rem = ver << 12;
    for (let i = 17; i >= 12; i--) if ((rem >> i) & 1) rem ^= (0x1F25 << (i - 12));
    const verBits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (verBits >> i) & 1, a = Math.floor(i / 3), b = (i % 3) + N - 11;
      setMod(a, b, bit, true); setMod(b, a, bit, true);
    }
  }
  const bitStream = [];
  for (const cw of finalCodewords) for (let i = 7; i >= 0; i--) bitStream.push((cw >> i) & 1);
  let bi = 0, up = true;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let step = 0; step < N; step++) {
      const r = up ? (N - 1 - step) : step;
      for (const col of [c, c - 1]) if (!reserved[r][col]) grid[r][col] = bi < bitStream.length ? bitStream[bi++] : 0;
    }
    up = !up;
  }
  const MASKS = [
    (r, c) => (r + c) % 2 === 0, (r, c) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];
  let best = null, bestScore = Infinity;
  for (let id = 0; id < 8; id++) {
    const m = grid.map(row => Int8Array.from(row));
    const fn = MASKS[id];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!reserved[r][c] && fn(r, c)) m[r][c] ^= 1;
    const fmtData = (0b00 << 3) | id;
    let rem = fmtData << 10;
    for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
    const fmt = ((fmtData << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) m[8][i] = (fmt >> (14 - i)) & 1;
    m[8][7] = (fmt >> 8) & 1; m[8][8] = (fmt >> 7) & 1; m[7][8] = (fmt >> 6) & 1;
    for (let i = 9; i < 15; i++) m[14 - i][8] = (fmt >> (14 - i)) & 1;
    for (let i = 0; i < 7; i++) m[N - 1 - i][8] = (fmt >> i) & 1;
    for (let i = 0; i < 8; i++) m[8][N - 8 + i] = (fmt >> (7 + i)) & 1;
    let p = 0;
    for (let r = 0; r < N; r++) {
      let runR = 1, runC = 1;
      for (let i = 1; i < N; i++) {
        if (m[r][i] === m[r][i - 1]) runR++; else { if (runR >= 5) p += runR - 2; runR = 1; }
        if (m[i][r] === m[i - 1][r]) runC++; else { if (runC >= 5) p += runC - 2; runC = 1; }
      }
      if (runR >= 5) p += runR - 2;
      if (runC >= 5) p += runC - 2;
    }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3;
    }
    let dark = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (m[r][c]) dark++;
    p += Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
    if (p < bestScore) { bestScore = p; best = m; }
  }
  const quiet = 3, viewN = N + quiet * 2;
  let path = "";
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (best[r][c]) path += `M${c + quiet},${r + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${viewN} ${viewN}" shape-rendering="crispEdges"><rect width="${viewN}" height="${viewN}" fill="#ffffff"/><path d="${path}" fill="#0f172a"/></svg>`;
}

// FBR DIGITAL INVOICE HELPERS
function generateFbrFiscalNo() {
  const m = moduleData.fbr;
  const pos = ($("fbrPosId") ? $("fbrPosId").value : m.posId || "110045").replace(/\D/g, "") || "110045";
  const dt = (($("fbrDate") ? $("fbrDate").value : m.date) || getTodayIso()).replace(/-/g, "").slice(2);
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  const code = `${pos}-${dt}-${rand}`;
  if ($("fbrFiscalNumber")) $("fbrFiscalNumber").value = code;
  m.fiscalNumber = code;
  updatePreview();
  saveData();
}

function importTaxInvoiceToFbr() {
  const inv = moduleData.invoice;
  const f = moduleData.fbr;
  f.clientName = inv.clientName || f.clientName;
  f.clientPhone = inv.clientPhone || f.clientPhone;
  f.clientAddress = inv.clientAddress || f.clientAddress;
  f.items = JSON.parse(JSON.stringify(inv.items || []));
  f.discount = inv.discount || 0;
  f.tax = inv.tax || 18;
  syncModuleInputsToState();
  renderItems();
  updatePreview();
  saveData();
}

// =====================================
// PRODUCTION & JOB CARD MODULE
// =====================================
function getActiveProductionJob() {
  if (!Array.isArray(managementData.productionJobs) || !managementData.productionJobs.length) {
    managementData.productionJobs = createDefaultManagementData().productionJobs;
  }
  let job = managementData.productionJobs.find(j => j.id === managementData.activeProductionId);
  if (!job) {
    job = managementData.productionJobs[0];
    managementData.activeProductionId = job.id;
  }
  if (!Array.isArray(job.bom)) job.bom = [];
  return job;
}

function renderProductionJobSelect() {
  const sel = $("prodSelectJob");
  if (!sel) return;
  const active = getActiveProductionJob();
  sel.innerHTML = managementData.productionJobs.map(j =>
    `<option value="${safeText(j.id)}" ${j.id === active.id ? "selected" : ""}>${safeText(j.jobNumber)} — ${safeText(j.productName || "Job")}</option>`
  ).join("");
}

function syncProductionInputsFromState() {
  const job = getActiveProductionJob();
  renderProductionJobSelect();
  if ($("prodJobNumber")) $("prodJobNumber").value = job.jobNumber || "";
  if ($("prodStartDate")) $("prodStartDate").value = job.startDate || getTodayIso();
  if ($("prodTargetDate")) $("prodTargetDate").value = job.targetDate || "";
  if ($("prodRefNo")) $("prodRefNo").value = job.refNo || "";
  if ($("prodClientName")) $("prodClientName").value = job.clientName || "";
  if ($("prodClientPhone")) $("prodClientPhone").value = job.clientPhone || "";
  if ($("prodProductName")) $("prodProductName").value = job.productName || "";
  if ($("prodOrderQty")) $("prodOrderQty").value = job.orderQty ?? 1;
  if ($("prodOrderUnit")) $("prodOrderUnit").value = job.orderUnit || "Pcs";
  if ($("prodPriority")) $("prodPriority").value = job.priority || "Normal";
  if ($("prodStage")) $("prodStage").value = job.stage || "Queued";
  if ($("prodSupervisor")) $("prodSupervisor").value = job.supervisor || "";
  if ($("prodNotes")) $("prodNotes").value = job.notes || "";
}

function syncProductionStateFromInputs() {
  const job = getActiveProductionJob();
  if ($("prodJobNumber")) job.jobNumber = $("prodJobNumber").value;
  if ($("prodStartDate")) job.startDate = $("prodStartDate").value;
  if ($("prodTargetDate")) job.targetDate = $("prodTargetDate").value;
  if ($("prodRefNo")) job.refNo = $("prodRefNo").value;
  if ($("prodClientName")) job.clientName = $("prodClientName").value;
  if ($("prodClientPhone")) job.clientPhone = $("prodClientPhone").value;
  if ($("prodProductName")) job.productName = $("prodProductName").value;
  if ($("prodOrderQty")) job.orderQty = Math.max(1, Number($("prodOrderQty").value) || 1);
  if ($("prodOrderUnit")) job.orderUnit = $("prodOrderUnit").value;
  if ($("prodPriority")) job.priority = $("prodPriority").value;
  if ($("prodStage")) job.stage = $("prodStage").value;
  if ($("prodSupervisor")) job.supervisor = $("prodSupervisor").value;
  if ($("prodNotes")) job.notes = $("prodNotes").value;
}

function renderBomEditors() {
  const host = $("bomEditors");
  if (!host) return;
  const job = getActiveProductionJob();
  if ($("bomCountBadge")) $("bomCountBadge").textContent = `(${job.bom.length} ${job.bom.length === 1 ? "Material" : "Materials"})`;
  host.innerHTML = job.bom.map((row, idx) => `
    <div class="item-editor">
      <label>Material #${idx + 1} Name / Spec</label>
      <input type="text" data-bom-i="${idx}" data-bom-k="material" value="${safeText(row.material)}" placeholder="Raw material or component">
      <div style="display:flex;gap:8px;">
        <div style="flex:1;"><label>Qty</label><input type="number" min="0" step="any" data-bom-i="${idx}" data-bom-k="qty" value="${Number(row.qty) || 0}"></div>
        <div style="flex:1;"><label>Unit</label><input type="text" data-bom-i="${idx}" data-bom-k="unit" value="${safeText(row.unit || "Units")}"></div>
        <div style="flex:1;"><label>Cost (Rs.)</label><input type="number" min="0" step="any" data-bom-i="${idx}" data-bom-k="cost" value="${Number(row.cost) || 0}"></div>
      </div>
      <button type="button" class="btn-danger" data-bom-remove="${idx}">Remove Material</button>
    </div>
  `).join("");
}

function renderProductionPreview() {
  const job = getActiveProductionJob();
  renderProductionJobSelect();
  $("previewTitle").textContent = "Live Production Job Card Preview";
  $("pDocBadge").textContent = "PRODUCTION JOB CARD";
  $("pDocMetaList").innerHTML = `
    <div><span>Job Card #:</span> <strong>${safeText(job.jobNumber || "JC-001")}</strong></div>
    <div><span>Start Date:</span> <strong>${safeText(job.startDate || "")}</strong></div>
    ${job.targetDate ? `<div><span>Target Date:</span> <strong>${safeText(job.targetDate)}</strong></div>` : ""}
    ${job.refNo ? `<div><span>Order / Ref #:</span> <strong>${safeText(job.refNo)}</strong></div>` : ""}
  `;
  const priClass = job.priority === "Urgent" ? "status-unpaid" : (job.priority === "High" ? "status-partial" : "status-paid");
  $("pStatusContainer").innerHTML = `<span class="status-stamp-tag ${priClass}">${safeText((job.priority || "Normal").toUpperCase())} • ${safeText((job.stage || "Queued").toUpperCase())}</span>`;
  $("pClientHeader").textContent = "Production Order & Job Details";
  $("pCustomerName").textContent = job.productName || "Production Item";
  $("pCustomerPhone").innerHTML = `Client: <b>${safeText(job.clientName || "Internal Stock")}</b> ${job.clientPhone ? `(${safeText(job.clientPhone)})` : ""} | Order Qty: <b>${fmtQty(job.orderQty)} ${safeText(job.orderUnit || "Pcs")}</b>`;
  $("pCustomerAddress").innerHTML = job.supervisor ? `Assigned Supervisor / Dept: <b>${safeText(job.supervisor)}</b>` : "";
  $("pDocBottomType").textContent = "Factory Production Job Card & BOM";
  $("pStampLabel").textContent = "Production Supervisor";
  $("pSignatureLabel").textContent = "Quality Control Approved";
  $("pTerms").textContent = job.notes || "";

  const stageIdx = Math.max(0, PRODUCTION_STAGES.indexOf(job.stage || "Queued"));
  const stageSteps = PRODUCTION_STAGES.map((st, i) => {
    const cls = i < stageIdx ? "done" : (i === stageIdx ? "current" : "");
    return `<div class="job-stage-step ${cls}">${safeText(st)}</div>`;
  }).join("");
  $("pExtraInfoBox").innerHTML = `<div style="margin-top:8px;"><strong style="font-size:10.5px;color:var(--primary);display:block;margin-bottom:5px;">Stage-Wise Manufacturing Progress</strong><div class="job-stage-bar">${stageSteps}</div></div>`;

  let totalCost = 0;
  $("previewTableHead").innerHTML = `
    <tr>
      <th style="width:32px;text-align:center;">#</th>
      <th>Bill of Materials (Raw Material / Component)</th>
      <th style="width:72px;text-align:center;">Qty</th>
      <th style="width:72px;text-align:center;">Unit</th>
      <th style="width:92px;text-align:right;">Unit Cost</th>
      <th style="width:105px;text-align:right;">Total Cost</th>
    </tr>`;
  $("previewItems").innerHTML = job.bom.length ? job.bom.map((row, i) => {
    const q = Math.max(0, Number(row.qty) || 0);
    const c = Math.max(0, Number(row.cost) || 0);
    const t = q * c;
    totalCost += t;
    return `
      <tr>
        <td style="text-align:center;font-weight:600;">${i + 1}</td>
        <td>${safeText(row.material)}</td>
        <td style="text-align:center;">${fmtQty(q)}</td>
        <td style="text-align:center;">${safeText(row.unit || "Units")}</td>
        <td style="text-align:right;">${money(c)}</td>
        <td style="text-align:right;font-weight:600;">${money(t)}</td>
      </tr>`;
  }).join("") : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;">No BOM materials added yet.</td></tr>`;

  const orderQty = Math.max(1, Number(job.orderQty) || 1);
  if ($("pTotalsContainer")) $("pTotalsContainer").style.display = "block";
  if ($("pSubtotal")) $("pSubtotal").textContent = "Rs. " + money(totalCost);
  if ($("pDiscount")) $("pDiscount").textContent = `${fmtQty(orderQty)} ${safeText(job.orderUnit || "Pcs")}`;
  if ($("pTax")) $("pTax").textContent = `${job.bom.length} Items`;
  if ($("pGrandTotal")) $("pGrandTotal").textContent = "Rs. " + money(totalCost / orderQty) + " / unit";
}

function newProductionJob() {
  const num = getSequenceNumber("JC");
  const id = "job_" + Date.now();
  managementData.productionJobs.unshift({
    id,
    jobNumber: num,
    startDate: getTodayIso(),
    targetDate: "",
    refNo: "",
    clientName: "Valued Customer",
    clientPhone: "",
    productName: "New Production Job",
    orderQty: 1,
    orderUnit: "Pcs",
    priority: "Normal",
    stage: "Queued",
    supervisor: "",
    notes: "1. Follow standard production checklist.",
    bom: [{ material: "Primary Raw Material", qty: 1, unit: "Units", cost: 0 }]
  });
  managementData.activeProductionId = id;
  syncProductionInputsFromState();
  renderBomEditors();
  updatePreview();
  saveData();
}

function deleteProductionJob() {
  if (managementData.productionJobs.length <= 1) {
    alert("At least one job card must remain.");
    return;
  }
  const active = getActiveProductionJob();
  if (!confirm(`Move Job Card ${active.jobNumber} to Recycle Bin?`)) return;
  moveToRecycleBin("production", `Job Card: ${active.jobNumber} (${active.productName || "Job"})`, active);
  managementData.productionJobs = managementData.productionJobs.filter(j => j.id !== active.id);
  managementData.activeProductionId = managementData.productionJobs[0].id;
  syncProductionInputsFromState();
  renderBomEditors();
  updatePreview();
  saveData();
}

function pullQuotationToProduction() {
  const q = moduleData.quotation;
  const job = getActiveProductionJob();
  job.refNo = q.number || job.refNo;
  job.clientName = q.clientName || job.clientName;
  job.clientPhone = q.clientPhone || job.clientPhone;
  if (Array.isArray(q.items) && q.items.length) {
    job.productName = q.items[0].description || job.productName;
    job.orderQty = Math.max(1, Number(q.items[0].itemQty) || 1);
    job.orderUnit = q.items[0].unit || "Pcs";
  }
  syncProductionInputsFromState();
  updatePreview();
  saveData();
}

function initProductionEvents() {
  if (currentModule !== "production") return;
  renderBomEditors();
  if ($("prodSelectJob")) {
    $("prodSelectJob").addEventListener("change", e => {
      managementData.activeProductionId = e.target.value;
      syncProductionInputsFromState();
      renderBomEditors();
      updatePreview();
      saveData();
    });
  }
  if ($("addBomBtn")) {
    $("addBomBtn").addEventListener("click", () => {
      const job = getActiveProductionJob();
      job.bom.push({ material: "New Material", qty: 1, unit: "Units", cost: 0 });
      renderBomEditors();
      updatePreview();
      saveData();
    });
  }
  if ($("bomEditors")) {
    $("bomEditors").addEventListener("input", e => {
      const idx = e.target.dataset.bomI;
      const key = e.target.dataset.bomK;
      if (idx === undefined || !key) return;
      const job = getActiveProductionJob();
      const row = job.bom[Number(idx)];
      if (!row) return;
      row[key] = (key === "qty" || key === "cost") ? Math.max(0, Number(e.target.value) || 0) : e.target.value;
      updatePreview();
      saveData();
    });
    $("bomEditors").addEventListener("click", e => {
      const idx = e.target.dataset.bomRemove;
      if (idx === undefined) return;
      const job = getActiveProductionJob();
      job.bom.splice(Number(idx), 1);
      renderBomEditors();
      updatePreview();
      saveData();
    });
  }
}

// =====================================
// INVENTORY & STOCK MODULE
// =====================================
function initInventoryPage() {
  if (currentModule !== "inventory" || !$("invTableBody")) return;
  let editingInvId = "";

  function clearInvForm() {
    editingInvId = "";
    $("invEditId").value = "";
    $("invSku").value = "";
    if ($("invBarcode")) $("invBarcode").value = "";
    $("invName").value = "";
    $("invCategory").value = "General";
    $("invUnit").value = "Pcs";
    $("invQty").value = 0;
    $("invReorder").value = 10;
    $("invCost").value = 0;
    $("invSell").value = 0;
    $("invWarehouse").value = "Main Warehouse";
    $("invSaveBtn").textContent = "+ Add Stock Item";
    $("invCancelBtn").classList.add("hidden");
  }

  function renderInventory() {
    const items = managementData.inventory || [];
    const logs = managementData.inventoryLogs || [];
    const query = ($("invSearch").value || "").toLowerCase().trim();
    const filter = $("invFilter").value || "all";

    let totalUnits = 0, totalVal = 0, lowCount = 0;
    items.forEach(it => {
      const q = Number(it.qty) || 0;
      const r = Number(it.reorderLevel) || 0;
      totalUnits += q;
      totalVal += q * (Number(it.costPrice) || 0);
      if (q <= r) lowCount++;
    });
    $("invKpiSkus").textContent = items.length;
    $("invKpiUnits").textContent = fmtQty(totalUnits);
    $("invKpiValue").textContent = "Rs. " + money(totalVal);
    $("invKpiLow").textContent = lowCount;

    const warehouses = [...new Set(items.map(it => String(it.warehouse || "").trim()).filter(Boolean))].sort();
    const whSel = $("invWarehouseFilter");
    if (whSel) {
      const currentWh = whSel.value || "all";
      whSel.innerHTML = '<option value="all">All Warehouses</option>' +
        warehouses.map(w => `<option value="${safeText(w)}" ${w === currentWh ? "selected" : ""}>${safeText(w)}</option>`).join("");
    }
    const whFilter = whSel ? whSel.value : "all";

    const filtered = items.filter(it => {
      const isLow = (Number(it.qty) || 0) <= (Number(it.reorderLevel) || 0);
      if (filter === "low" && !isLow) return false;
      if (whFilter !== "all" && String(it.warehouse || "") !== whFilter) return false;
      if (!query) return true;
      return [it.sku, it.barcode, it.name, it.category, it.warehouse].some(v => String(v || "").toLowerCase().includes(query));
    });

    $("invTableBody").innerHTML = filtered.length ? filtered.map(it => {
      const q = Number(it.qty) || 0;
      const r = Number(it.reorderLevel) || 0;
      const isLow = q <= r;
      const val = q * (Number(it.costPrice) || 0);
      const margin = (Number(it.sellPrice) || 0) - (Number(it.costPrice) || 0);
      return `
        <tr>
          <td><strong>${safeText(it.sku)}</strong>${companyState.barcodeEnabled && it.barcode ? `<div style="font-size:10px;color:#0284c7;font-family:monospace;">║▌ ${safeText(it.barcode)}</div>` : ""}</td>
          <td><div style="font-weight:700;">${safeText(it.name)}</div><div style="font-size:11px;color:#64748b;">${safeText(it.category || "General")} • ${safeText(it.warehouse || "Main")}</div></td>
          <td><strong>${fmtQty(q)}</strong> ${safeText(it.unit)} <div style="font-size:10.5px;color:#64748b;">Min: ${fmtQty(r)}</div></td>
          <td>Rs. ${money(it.costPrice)} / ${money(it.sellPrice)}</td>
          <td style="font-weight:700;color:${margin >= 0 ? "#059669" : "#dc2626"};">Rs. ${money(margin)}</td>
          <td><strong>Rs. ${money(val)}</strong></td>
          <td><span class="badge-pill ${isLow ? "badge-low" : "badge-ok"}">${isLow ? "Low Stock" : "In Stock"}</span></td>
          <td class="no-print-mgmt" style="white-space:nowrap;">
            ${companyState.barcodeEnabled ? `<button type="button" class="btn-xs" style="background:#0284c7;color:#fff;" data-inv-label="${safeText(it.id)}" title="Print Barcode Label">🏷️</button>` : ""}
            <button type="button" class="btn-xs btn-success" data-inv-in="${safeText(it.id)}">+In</button>
            <button type="button" class="btn-xs btn-secondary" data-inv-out="${safeText(it.id)}">-Out</button>
            <button type="button" class="btn-xs" data-inv-edit="${safeText(it.id)}">Edit</button>
            <button type="button" class="btn-xs btn-danger" data-inv-del="${safeText(it.id)}">Del</button>
          </td>
        </tr>`;
    }).join("") : `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:20px;">No inventory items found.</td></tr>`;

    $("invLogsBody").innerHTML = logs.length ? logs.slice(0, 20).map(l => `
      <tr>
        <td>${safeText(l.date)}</td>
        <td><strong>${safeText(l.sku)}</strong> — ${safeText(l.itemName)}</td>
        <td><span class="badge-pill ${l.delta >= 0 ? "badge-ok" : "badge-warn"}">${l.delta >= 0 ? "+" : ""}${fmtQty(l.delta)} ${safeText(l.unit)}</span></td>
        <td>${safeText(l.reason || "-")}</td>
      </tr>
    `).join("") : `<tr><td colspan="4" style="text-align:center;color:#94a3b8;">No stock movements logged yet.</td></tr>`;
  }

  $("invSaveBtn").addEventListener("click", () => {
    const name = $("invName").value.trim();
    if (!name) { alert("Please enter item name."); $("invName").focus(); return; }
    const sku = $("invSku").value.trim() || getSequenceNumber("SKU");
    const existingItem = editingInvId ? (managementData.inventory || []).find(x => x.id === editingInvId) : null;
    const rawBarcode = $("invBarcode") ? $("invBarcode").value.trim() : (existingItem?.barcode || "");
    const barcode = rawBarcode || (companyState.barcodeEnabled ? generateErpBarcode(sku) : "");
    const obj = {
      id: editingInvId || ("inv_" + Date.now()),
      sku,
      barcode,
      name,
      category: $("invCategory").value.trim() || "General",
      unit: $("invUnit").value.trim() || "Pcs",
      qty: Math.max(0, Number($("invQty").value) || 0),
      reorderLevel: Math.max(0, Number($("invReorder").value) || 0),
      costPrice: Math.max(0, Number($("invCost").value) || 0),
      sellPrice: Math.max(0, Number($("invSell").value) || 0),
      warehouse: $("invWarehouse").value.trim() || "Main Warehouse"
    };
    if (editingInvId) {
      const idx = managementData.inventory.findIndex(x => x.id === editingInvId);
      if (idx !== -1) managementData.inventory[idx] = obj;
    } else {
      managementData.inventory.unshift(obj);
    }
    saveData();
    clearInvForm();
    renderInventory();
  });

  $("invCancelBtn").addEventListener("click", clearInvForm);
  $("invSearch").addEventListener("input", renderInventory);
  $("invFilter").addEventListener("change", renderInventory);
  if ($("invWarehouseFilter")) $("invWarehouseFilter").addEventListener("change", renderInventory);

  $("invTableBody").addEventListener("click", e => {
    const inId = e.target.dataset.invIn;
    const outId = e.target.dataset.invOut;
    const editId = e.target.dataset.invEdit;
    const delId = e.target.dataset.invDel;
    const labelId = e.target.dataset.invLabel;

    if (labelId) {
      const item = managementData.inventory.find(x => x.id === labelId);
      if (item) printBarcodeLabels([item]);
      return;
    }

    if (inId || outId) {
      const id = inId || outId;
      const item = managementData.inventory.find(x => x.id === id);
      if (!item) return;
      const amtStr = prompt(`Enter quantity to ${inId ? "ADD (Stock In)" : "DEDUCT (Stock Out)"} for "${item.name}":`, "1");
      if (amtStr === null) return;
      const amt = Math.max(0, Number(amtStr) || 0);
      if (!amt) return;
      const reason = prompt("Reference / Reason (e.g. PO-001, Sale INV-001, Adjustment):", inId ? "Stock Purchase" : "Sales Dispatch") || "";
      const delta = inId ? amt : -amt;
      item.qty = Math.max(0, (Number(item.qty) || 0) + delta);
      managementData.inventoryLogs.unshift({
        date: new Date().toLocaleString("en-PK", { dateStyle: "short", timeStyle: "short" }),
        sku: item.sku,
        itemName: item.name,
        unit: item.unit,
        delta,
        reason
      });
      if (managementData.inventoryLogs.length > 100) managementData.inventoryLogs.length = 100;
      saveData();
      renderInventory();
    } else if (editId) {
      const item = managementData.inventory.find(x => x.id === editId);
      if (!item) return;
      editingInvId = item.id;
      $("invEditId").value = item.id;
      $("invSku").value = item.sku || "";
      if ($("invBarcode")) $("invBarcode").value = item.barcode || "";
      $("invName").value = item.name || "";
      $("invCategory").value = item.category || "General";
      $("invUnit").value = item.unit || "Pcs";
      $("invQty").value = item.qty || 0;
      $("invReorder").value = item.reorderLevel || 0;
      $("invCost").value = item.costPrice || 0;
      $("invSell").value = item.sellPrice || 0;
      $("invWarehouse").value = item.warehouse || "";
      $("invSaveBtn").textContent = "Update Stock Item";
      $("invCancelBtn").classList.remove("hidden");
      $("invName").focus();
    } else if (delId) {
      const item = managementData.inventory.find(x => x.id === delId);
      if (!item || !confirm(`Move ${item.name} to Recycle Bin?`)) return;
      moveToRecycleBin("inventory", `Inventory: ${item.name} (${item.sku || ""})`, item);
      managementData.inventory = managementData.inventory.filter(x => x.id !== delId);
      if (editingInvId === delId) clearInvForm();
      saveData();
      renderInventory();
    }
  });

  window.renderInventory = renderInventory;
  renderInventory();
}

// =====================================
// ACCOUNTS & PAYMENTS MODULE
// =====================================
function initAccountsPage() {
  if (currentModule !== "accounts" || !$("accTableBody")) return;
  if ($("accDate") && !$("accDate").value) $("accDate").value = getTodayIso();

  function populateAccParties() {
    const sel = $("accPartySelect");
    if (!sel) return;
    const pType = $("accPartyType").value;
    const list = pType === "supplier" ? suppliers : (pType === "customer" ? customers : []);
    sel.innerHTML = '<option value="">-- Optional: Pick Saved Contact --</option>' +
      list.map(c => `<option value="${safeText(c.name)}">${safeText(c.name)}</option>`).join("");
  }

  function calcDocGrandTotal(doc) {
    if (!doc || !Array.isArray(doc.items)) return 0;
    let sub = 0;
    doc.items.forEach(it => {
      const c = getItemCalculation(it);
      sub += c.qty * Math.max(0, Number(it.rate) || 0);
    });
    const disc = sub * Math.min(100, Math.max(0, Number(doc.discount) || 0)) / 100;
    const taxable = Math.max(0, sub - disc);
    const tax = taxable * Math.max(0, Number(doc.tax) || 0) / 100;
    return taxable + tax;
  }

  function renderAccounts() {
    const rows = managementData.accounts || [];
    const query = ($("accSearch").value || "").toLowerCase().trim();
    const filter = $("accFilter").value || "all";

    let totalReceipts = 0, totalOut = 0, totalReceivables = 0, totalPayables = 0;
    rows.forEach(r => {
      const amt = Number(r.amount) || 0;
      if (r.type === "receipt") totalReceipts += amt;
      else if (r.type === "payment") { totalOut += amt; }
      else if (r.type === "expense") { totalOut += amt; }
      else if (r.type === "receivable") totalReceivables += amt;
      else if (r.type === "payable") totalPayables += amt;
    });
    const netCash = totalReceipts - totalOut;

    $("accKpiReceipts").textContent = "Rs. " + money(totalReceipts);
    $("accKpiOut").textContent = "Rs. " + money(totalOut);
    $("accKpiReceivable").textContent = "Rs. " + money(totalReceivables);
    $("accKpiPayable").textContent = "Rs. " + money(totalPayables);
    $("accKpiNet").textContent = "Rs. " + money(netCash);

    const TYPE_LABELS = {
      receipt: ["Receipt (In)", "badge-ok"],
      payment: ["Supplier Payment (Out)", "badge-warn"],
      expense: ["Business Expense (Out)", "badge-low"],
      receivable: ["Customer Receivable", "badge-info"],
      payable: ["Supplier Payable", "badge-muted"]
    };

    const filtered = rows.filter(r => {
      if (filter !== "all" && r.type !== filter) return false;
      if (!query) return true;
      return [r.partyName, r.refNo, r.method, r.notes].some(v => String(v || "").toLowerCase().includes(query));
    });

    $("accTableBody").innerHTML = filtered.length ? filtered.map(r => {
      const [label, cls] = TYPE_LABELS[r.type] || ["Entry", "badge-muted"];
      return `
        <tr>
          <td>${safeText(r.date)}</td>
          <td><span class="badge-pill ${cls}">${label}</span></td>
          <td><strong>${safeText(r.partyName)}</strong><div style="font-size:11px;color:#64748b;">${safeText(r.notes || "")}</div></td>
          <td>${safeText(r.method || "-")}</td>
          <td>${safeText(r.refNo || "-")}</td>
          <td style="text-align:right;font-weight:700;">Rs. ${money(r.amount)}</td>
          <td class="no-print-mgmt"><button type="button" class="btn-xs btn-danger" data-acc-del="${safeText(r.id)}">Del</button></td>
        </tr>`;
    }).join("") : `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:20px;">No ledger entries found.</td></tr>`;
  }

  $("accPartyType").addEventListener("change", populateAccParties);
  $("accPartySelect").addEventListener("change", e => {
    if (e.target.value) $("accPartyName").value = e.target.value;
  });

  $("accSaveBtn").addEventListener("click", () => {
    const partyName = $("accPartyName").value.trim();
    const amount = Math.max(0, Number($("accAmount").value) || 0);
    if (!partyName || !amount) {
      alert("Please enter Party / Description and a valid Amount.");
      return;
    }
    managementData.accounts.unshift({
      id: "acc_" + Date.now(),
      date: $("accDate").value || getTodayIso(),
      type: $("accType").value,
      partyType: $("accPartyType").value,
      partyName,
      method: $("accMethod").value,
      refNo: $("accRef").value.trim(),
      amount,
      notes: $("accNotes").value.trim()
    });
    $("accAmount").value = "";
    $("accRef").value = "";
    $("accNotes").value = "";
    saveData();
    renderAccounts();
  });

  if ($("accPullInvoiceBtn")) {
    $("accPullInvoiceBtn").addEventListener("click", () => {
      const inv = moduleData.invoice;
      const total = calcDocGrandTotal(inv);
      $("accType").value = Number(inv.amountPaid) > 0 ? "receipt" : "receivable";
      $("accPartyType").value = "customer";
      populateAccParties();
      $("accPartyName").value = inv.clientName || "Customer";
      $("accRef").value = inv.number || "INV-001";
      $("accAmount").value = (Number(inv.amountPaid) > 0 ? Number(inv.amountPaid) : total).toFixed(2);
      $("accNotes").value = `Imported from Tax Invoice ${inv.number || ""}`;
    });
  }

  if ($("accPullPoBtn")) {
    $("accPullPoBtn").addEventListener("click", () => {
      const po = moduleData.purchaseOrder;
      const total = calcDocGrandTotal(po);
      $("accType").value = "payable";
      $("accPartyType").value = "supplier";
      populateAccParties();
      $("accPartyName").value = po.supplierName || "Supplier";
      $("accRef").value = po.number || "PO-001";
      $("accAmount").value = total.toFixed(2);
      $("accNotes").value = `Imported from Purchase Order ${po.number || ""}`;
    });
  }

  $("accSearch").addEventListener("input", renderAccounts);
  $("accFilter").addEventListener("change", renderAccounts);
  $("accTableBody").addEventListener("click", e => {
    const delId = e.target.dataset.accDel;
    const entry = managementData.accounts.find(x => x.id === delId);
    if (!delId || !entry || !confirm("Move this ledger entry to Recycle Bin?")) return;
    moveToRecycleBin("accounts", `Account (${entry.type}): ${entry.partyName || "Party"} — Rs. ${money(entry.amount)}`, entry);
    managementData.accounts = managementData.accounts.filter(x => x.id !== delId);
    saveData();
    renderAccounts();
  });

  populateAccParties();
  window.renderAccounts = renderAccounts;
  renderAccounts();
}

// =====================================
// CRM MODULE
// =====================================
function initCrmPage() {
  if (currentModule !== "crm" || !$("crmTableBody")) return;
  let editingLeadId = "";

  function clearLeadForm() {
    editingLeadId = "";
    $("crmName").value = "";
    $("crmPhone").value = "";
    $("crmEmail").value = "";
    $("crmCity").value = "";
    $("crmDealTitle").value = "";
    $("crmValue").value = 0;
    $("crmStage").value = "New Lead";
    $("crmFollowUp").value = getTodayIso();
    $("crmNotes").value = "";
    $("crmSaveBtn").textContent = "+ Add Lead / Deal";
    $("crmCancelBtn").classList.add("hidden");
  }

  function renderCrm() {
    const leads = managementData.crmLeads || [];
    const query = ($("crmSearch").value || "").toLowerCase().trim();
    const stageFilter = $("crmStageFilter").value || "all";

    let activeVal = 0, wonVal = 0, activeCount = 0;
    leads.forEach(l => {
      const v = Number(l.value) || 0;
      if (l.stage === "Won") wonVal += v;
      else if (l.stage !== "Lost") { activeVal += v; activeCount++; }
    });
    $("crmKpiTotal").textContent = leads.length;
    $("crmKpiActive").textContent = activeCount;
    $("crmKpiPipeline").textContent = "Rs. " + money(activeVal);
    $("crmKpiWon").textContent = "Rs. " + money(wonVal);

    const STAGE_CLASS = {
      "New Lead": "badge-info",
      "Contacted": "badge-muted",
      "Quotation Sent": "badge-warn",
      "Negotiation": "badge-warn",
      "Won": "badge-ok",
      "Lost": "badge-low"
    };

    const filtered = leads.filter(l => {
      if (stageFilter !== "all" && l.stage !== stageFilter) return false;
      if (!query) return true;
      return [l.name, l.phone, l.city, l.dealTitle, l.notes].some(v => String(v || "").toLowerCase().includes(query));
    });

    $("crmTableBody").innerHTML = filtered.length ? filtered.map(l => `
      <tr>
        <td>
          <strong>${safeText(l.name)}</strong>
          <div style="font-size:11px;color:#64748b;">${safeText(l.phone || "")} ${l.city ? "• " + safeText(l.city) : ""}</div>
        </td>
        <td>
          <div style="font-weight:600;">${safeText(l.dealTitle || "-")}</div>
          <div style="font-size:11px;color:#64748b;">${safeText(l.notes || "")}</div>
        </td>
        <td><strong>Rs. ${money(l.value)}</strong></td>
        <td>
          <select class="no-print-mgmt" data-crm-stage="${safeText(l.id)}" style="padding:4px 6px;font-size:11.5px;width:auto;">
            ${["New Lead", "Contacted", "Quotation Sent", "Negotiation", "Won", "Lost"].map(s =>
              `<option value="${s}" ${l.stage === s ? "selected" : ""}>${s}</option>`
            ).join("")}
          </select>
          <span class="badge-pill ${STAGE_CLASS[l.stage] || "badge-muted"}" style="margin-top:3px;">${safeText(l.stage)}</span>
        </td>
        <td>${safeText(l.followUpDate || "-")}</td>
        <td class="no-print-mgmt" style="white-space:nowrap;">
          <button type="button" class="btn-xs btn-success" data-crm-quote="${safeText(l.id)}" title="Open Quotation for this lead">⚡ Quote</button>
          <button type="button" class="btn-xs btn-secondary" data-crm-sync="${safeText(l.id)}" title="Save to Master Customer Directory">+Dir</button>
          <button type="button" class="btn-xs" data-crm-edit="${safeText(l.id)}">Edit</button>
          <button type="button" class="btn-xs btn-danger" data-crm-del="${safeText(l.id)}">Del</button>
        </td>
      </tr>
    `).join("") : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:20px;">No leads or deals found.</td></tr>`;
  }

  $("crmSaveBtn").addEventListener("click", () => {
    const name = $("crmName").value.trim();
    if (!name) { alert("Please enter client/lead name."); $("crmName").focus(); return; }
    const obj = {
      id: editingLeadId || ("crm_" + Date.now()),
      name,
      phone: $("crmPhone").value.trim(),
      email: $("crmEmail").value.trim(),
      city: $("crmCity").value.trim(),
      dealTitle: $("crmDealTitle").value.trim(),
      value: Math.max(0, Number($("crmValue").value) || 0),
      stage: $("crmStage").value,
      followUpDate: $("crmFollowUp").value,
      notes: $("crmNotes").value.trim()
    };
    if (editingLeadId) {
      const idx = managementData.crmLeads.findIndex(x => x.id === editingLeadId);
      if (idx !== -1) managementData.crmLeads[idx] = obj;
    } else {
      managementData.crmLeads.unshift(obj);
    }
    saveData();
    clearLeadForm();
    renderCrm();
  });

  $("crmCancelBtn").addEventListener("click", clearLeadForm);
  $("crmSearch").addEventListener("input", renderCrm);
  $("crmStageFilter").addEventListener("change", renderCrm);

  $("crmTableBody").addEventListener("change", e => {
    const id = e.target.dataset.crmStage;
    if (!id) return;
    const lead = managementData.crmLeads.find(x => x.id === id);
    if (!lead) return;
    lead.stage = e.target.value;
    saveData();
    renderCrm();
  });

  $("crmTableBody").addEventListener("click", e => {
    const quoteId = e.target.dataset.crmQuote;
    const syncId = e.target.dataset.crmSync;
    const editId = e.target.dataset.crmEdit;
    const delId = e.target.dataset.crmDel;

    if (quoteId) {
      const lead = managementData.crmLeads.find(x => x.id === quoteId);
      if (!lead) return;
      moduleData.quotation.clientName = lead.name;
      moduleData.quotation.clientPhone = lead.phone || "";
      moduleData.quotation.clientAddress = lead.city || "";
      if (lead.dealTitle) {
        moduleData.quotation.items = [{ description: lead.dealTitle, unit: "Lot", unitQty: 1, itemQty: 1, calcMode: "manual", rate: Number(lead.value) || 0 }];
      }
      saveData();
      window.location.href = erpPageUrl("quotation.html");
    } else if (syncId) {
      const lead = managementData.crmLeads.find(x => x.id === syncId);
      if (!lead) return;
      const exists = customers.some(c => c.name.toLowerCase() === lead.name.toLowerCase());
      if (exists) {
        alert(`"${lead.name}" is already in Customer Directory.`);
      } else {
        customers.push({ id: "cust_" + Date.now(), name: lead.name, phone: lead.phone || "", email: lead.email || "", address: lead.city || "" });
        saveData();
        alert(`"${lead.name}" added to Master Customer Directory!`);
      }
    } else if (editId) {
      const lead = managementData.crmLeads.find(x => x.id === editId);
      if (!lead) return;
      editingLeadId = lead.id;
      $("crmName").value = lead.name || "";
      $("crmPhone").value = lead.phone || "";
      $("crmEmail").value = lead.email || "";
      $("crmCity").value = lead.city || "";
      $("crmDealTitle").value = lead.dealTitle || "";
      $("crmValue").value = lead.value || 0;
      $("crmStage").value = lead.stage || "New Lead";
      $("crmFollowUp").value = lead.followUpDate || "";
      $("crmNotes").value = lead.notes || "";
      $("crmSaveBtn").textContent = "Update Lead";
      $("crmCancelBtn").classList.remove("hidden");
      $("crmName").focus();
    } else if (delId) {
      const lead = managementData.crmLeads.find(x => x.id === delId);
      if (!lead || !confirm(`Move lead "${lead.name}" to Recycle Bin?`)) return;
      moveToRecycleBin("crm", `CRM Lead: ${lead.name} (${lead.dealTitle || ""})`, lead);
      managementData.crmLeads = managementData.crmLeads.filter(x => x.id !== delId);
      if (editingLeadId === delId) clearLeadForm();
      saveData();
      renderCrm();
    }
  });

  clearLeadForm();
  window.renderCrm = renderCrm;
  renderCrm();
}

// =====================================
// PHASE 1: RECYCLE BIN, INDEXEDDB HYDRATION, PWA & ENTERPRISE SHELL
// =====================================
function moveToRecycleBin(sourceType, label, data) {
  if (!Array.isArray(recycleBin)) recycleBin = [];
  const cloned = data && typeof data === "object" ? JSON.parse(JSON.stringify(data)) : data;
  if (cloned && typeof cloned === "object") {
    cloned.isDeleted = true;
    cloned.deletedAt = new Date().toISOString();
  }
  recycleBin.unshift({
    id: "rb_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    sourceType,
    label,
    deletedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    data: cloned
  });
  if (recycleBin.length > 50) recycleBin.length = 50;
  logErpActivity("Soft Deleted (Recycle Bin)", label, "index.html", "warn");
  if (typeof updateShellBadges === "function") updateShellBadges();
}

function restoreFromRecycleBin(rbId) {
  const idx = recycleBin.findIndex(x => x.id === rbId);
  if (idx === -1) return;
  const entry = recycleBin[idx];
  if (entry.data && typeof entry.data === "object") {
    entry.data.isDeleted = false;
    delete entry.data.deletedAt;
  }
  if (entry.sourceType === "inventory") managementData.inventory.push(entry.data);
  else if (entry.sourceType === "accounts") managementData.accounts.push(entry.data);
  else if (entry.sourceType === "crm") managementData.crmLeads.push(entry.data);
  else if (entry.sourceType === "production") managementData.productionJobs.push(entry.data);
  else if (entry.sourceType === "docHistory") managementData.docHistory.unshift(entry.data);
  else if (entry.sourceType === "hrEmployees") managementData.hrEmployees.push(entry.data);
  else if (entry.sourceType === "hrLeaves") managementData.hrLeaves.push(entry.data);
  logErpActivity("Restored from Recycle Bin", entry.label || entry.sourceType, "index.html", "success");
  recycleBin.splice(idx, 1);
  writeStorageState();
  renderRecycleBinModal();
  if (typeof updateShellBadges === "function") updateShellBadges();
  if (currentModule === "inventory" && typeof renderInventory === "function") renderInventory();
  if (currentModule === "accounts" && typeof renderAccounts === "function") renderAccounts();
  if (currentModule === "crm" && typeof renderCrm === "function") renderCrm();
  if (currentModule === "production" && typeof renderProductionPreview === "function") {
    syncProductionInputsFromState();
    renderProductionPreview();
  }
}

function emptyRecycleBin() {
  if (!recycleBin.length || !confirm("Permanently clear all items in Recycle Bin?")) return;
  recycleBin = [];
  writeStorageState();
  renderRecycleBinModal();
  if (typeof updateShellBadges === "function") updateShellBadges();
}

function getSystemAlerts() {
  const alerts = [];
  const todayMs = Date.now();
  const lowItems = (managementData.inventory || []).filter(i => Number(i.qty || 0) <= Number(i.reorderLevel || 0));
  if (lowItems.length) {
    lowItems.slice(0, 6).forEach(item => {
      alerts.push({
        level: "danger",
        tag: "Reorder Soon",
        title: `Low Stock: ${item.name}`,
        detail: `Remaining: ${item.qty} ${item.unit || ""} (Min: ${item.reorderLevel})`,
        href: "inventory.html#reorder"
      });
    });
  }
  const unpaidArchived = (managementData.docHistory || []).filter(d => d.module === "invoice" && d.status && d.status !== "PAID");
  if (unpaidArchived.length) {
    unpaidArchived.slice(0, 4).forEach(inv => {
      const days = inv.date ? Math.floor((todayMs - new Date(inv.date).getTime()) / 86400000) : 0;
      alerts.push({
        level: days > 7 ? "danger" : "warn",
        tag: days > 7 ? `>${days}d Overdue` : (inv.status || "Unpaid"),
        title: `Invoice ${inv.number || ""} (${inv.status || "UNPAID"})`,
        detail: `${inv.party || "Customer"} • Rs. ${money(inv.total || 0)}`,
        href: `invoice.html?archiveId=${encodeURIComponent(inv.id)}`
      });
    });
  } else if (moduleData.invoice && moduleData.invoice.status && moduleData.invoice.status !== "PAID") {
    alerts.push({
      level: "warn",
      tag: moduleData.invoice.status,
      title: `Active Invoice ${moduleData.invoice.number || ""} is ${moduleData.invoice.status}`,
      detail: `Client: ${moduleData.invoice.clientName || "Customer"} • Rs. ${money(calcDocGrandTotal(moduleData.invoice))}`,
      href: "invoice.html"
    });
  }
  const pendingPos = (managementData.docHistory || []).filter(d => d.module === "purchaseOrder");
  if (pendingPos.length) {
    alerts.push({
      level: "info",
      tag: "Awaiting Review",
      title: `${pendingPos.length} Purchase Order${pendingPos.length > 1 ? "s" : ""} Recorded`,
      detail: `Latest: ${pendingPos[0].number || "PO"} (${pendingPos[0].party || "Supplier"})`,
      href: "purchase-order.html"
    });
  }
  const pendingLeaves = (managementData.hrLeaves || []).filter(l => l.status === "Pending");
  if (pendingLeaves.length) {
    alerts.push({
      level: "warn",
      tag: "HR Action",
      title: `${pendingLeaves.length} Pending Leave Request${pendingLeaves.length > 1 ? "s" : ""}`,
      detail: `${pendingLeaves[0].empName || "Staff"} • ${pendingLeaves[0].type || "Leave"}`,
      href: "hr.html"
    });
  }
  const attStaff = (moduleData.attendance && Array.isArray(moduleData.attendance.staff)) ? moduleData.attendance.staff : [];
  if (attStaff.length) {
    const workDays = Math.max(1, Number(moduleData.attendance.workDays || 26));
    const totalPresent = attStaff.reduce((s, r) => s + (Number(r.present) || 0), 0);
    const pct = Math.min(100, Math.round((totalPresent / (attStaff.length * workDays)) * 100));
    alerts.push({
      level: pct >= 85 ? "success" : "warn",
      tag: pct >= 85 ? "On Track" : "Review",
      title: `Attendance Rate: ${pct}%`,
      detail: `${attStaff.length} staff tracked in ${moduleData.attendance.month || "current sheet"}`,
      href: "attendance-sheet.html"
    });
  }
  return alerts;
}

function updateShellBadges() {
  const alertCount = getSystemAlerts().length;
  const rbCount = Array.isArray(recycleBin) ? recycleBin.length : 0;
  const alertEl = $("erpAlertCount");
  const rbEl = $("erpRecycleCount");
  if (alertEl) {
    alertEl.textContent = alertCount;
    alertEl.classList.toggle("hidden", alertCount === 0);
  }
  if (rbEl) {
    rbEl.textContent = rbCount;
    rbEl.classList.toggle("hidden", rbCount === 0);
  }
}

function renderRecycleBinModal() {
  const body = $("erpRecycleBody");
  if (!body) return;
  if (!recycleBin.length) {
    body.innerHTML = `<p style="color:#64748b;text-align:center;padding:20px 0;">Recycle Bin is empty.</p>`;
    return;
  }
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <span style="font-size:12px;color:#64748b;">${recycleBin.length} deleted item(s)</span>
      <button type="button" id="erpEmptyBinBtn" class="btn-danger" style="width:auto;margin:0;padding:5px 10px;font-size:12px;">Empty Bin</button>
    </div>
    ${recycleBin.map(item => `
      <div class="erp-search-item">
        <div>
          <strong style="font-size:13px;">${safeText(item.label)}</strong>
          <div style="font-size:11px;color:#64748b;">Deleted: ${safeText(item.deletedAt)}</div>
        </div>
        <button type="button" data-rb-restore="${safeText(item.id)}" style="width:auto;margin:0;padding:6px 12px;font-size:12px;">♻️ Restore</button>
      </div>
    `).join("")}`;
  const emptyBtn = $("erpEmptyBinBtn");
  if (emptyBtn) emptyBtn.onclick = emptyRecycleBin;
  body.querySelectorAll("[data-rb-restore]").forEach(btn => {
    btn.addEventListener("click", () => restoreFromRecycleBin(btn.getAttribute("data-rb-restore")));
  });
}

function renderAlertsModal() {
  const body = $("erpAlertsBody");
  if (!body) return;
  const alerts = getSystemAlerts();
  if (!alerts.length) {
    body.innerHTML = `<p style="color:#059669;text-align:center;padding:20px 0;font-weight:600;">✅ All clear! No pending alerts.</p>`;
    return;
  }
  body.innerHTML = alerts.map(a => `
    <div class="erp-search-item" style="align-items:flex-start;gap:12px;">
      <div>
        <strong style="font-size:13px;">${safeText(a.title)}</strong>
        <div style="font-size:12px;color:#475569;margin-top:2px;">${safeText(a.detail)}</div>
      </div>
      ${a.href ? `<a href="${erpPageUrl(a.href)}" style="background:#174a83;color:#fff;padding:5px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;white-space:nowrap;">Open →</a>` : ""}
      ${a.actionFn ? `<button type="button" onclick="${a.actionFn}" style="width:auto;margin:0;padding:5px 10px;font-size:11px;white-space:nowrap;">${safeText(a.actionText)}</button>` : ""}
    </div>
  `).join("");
}

function runGlobalSearch(q) {
  const box = $("erpSearchResults");
  if (!box) return;
  const term = String(q || "").trim().toLowerCase();
  const items = [];

  const docMap = [
    ["quotation", "Quotation", "quotation.html"],
    ["invoice", "Tax Invoice", "invoice.html"],
    ["proformaInvoice", "Proforma Invoice", "proforma-invoice.html"],
    ["purchaseOrder", "Purchase Order", "purchase-order.html"],
    ["deliveryChallan", "Delivery Challan", "delivery-challan.html"],
    ["fbr", "FBR Invoice", "fbr-invoice.html"],
    ["salary", "Salary Slip", "salary-slip.html"],
    ["expense", "Expense Voucher", "expense-voucher.html"],
    ["receipt", "Cash Receipt", "cash-receipt.html"],
    ["cheque", "Cheque Print", "cheque-print.html"],
    ["attendance", "Attendance Sheet", "attendance-sheet.html"]
  ];
  docMap.forEach(([key, title, href]) => {
    const d = moduleData[key];
    if (!d) return;
    const text = `${title} ${d.number || ""} ${d.clientName || d.supplierName || d.empName || d.from || d.payee || ""}`.toLowerCase();
    if (!term || text.includes(term)) {
      items.push({
        type: title,
        title: `${d.number || title} — ${d.clientName || d.supplierName || d.empName || d.from || d.payee || d.dept || "Active"}`,
        href
      });
    }
  });

  (managementData.inventory || []).forEach(p => {
    if (!term || `${p.name} ${p.sku} ${p.category} ${p.warehouse || ""}`.toLowerCase().includes(term)) {
      items.push({ type: "Inventory", title: `${p.name} (${p.sku}) — Qty: ${p.qty}`, href: "inventory.html" });
    }
  });
  (customers || []).forEach(c => {
    if (!term || `${c.name} ${c.phone || ""} ${c.address || ""}`.toLowerCase().includes(term)) {
      items.push({ type: "Customer", title: `${c.name} (${c.phone || "No phone"})`, href: "invoice.html" });
    }
  });
  (managementData.crmLeads || []).forEach(l => {
    if (!term || `${l.name} ${l.dealTitle || ""} ${l.stage || ""}`.toLowerCase().includes(term)) {
      items.push({ type: "CRM Lead", title: `${l.name} — ${l.dealTitle || l.stage}`, href: "crm.html" });
    }
  });
  (managementData.productionJobs || []).forEach(j => {
    if (!term || `${j.jobNumber} ${j.productName || ""} ${j.clientName || ""}`.toLowerCase().includes(term)) {
      items.push({ type: "Production", title: `${j.jobNumber} — ${j.productName}`, href: "production.html" });
    }
  });
  (managementData.docHistory || []).forEach(d => {
    const hay = `${d.number || ""} ${d.party || ""} ${d.module || ""} ${d.itemsSummary || ""} ${d.date || ""}`.toLowerCase();
    if (!term || hay.includes(term)) {
      const targetHref = ERP_MODULE_PAGES[d.module] ? `${ERP_MODULE_PAGES[d.module]}?archiveId=${encodeURIComponent(d.id)}` : "archive.html";
      items.push({ type: "Archive", title: `${d.number || d.module} — ${d.party || "Saved"} (${d.date || ""})`, href: targetHref });
    }
  });
  (managementData.hrEmployees || []).forEach(emp => {
    if (!term || `${emp.empId || ""} ${emp.name || ""} ${emp.designation || ""} ${emp.dept || ""}`.toLowerCase().includes(term)) {
      items.push({ type: "HR Staff", title: `${emp.name} (${emp.empId || "Staff"}) — ${emp.designation || emp.dept || ""}`, href: "hr.html" });
    }
  });

  box.innerHTML = items.slice(0, 24).map(it => `
    <a class="erp-search-item" href="${erpPageUrl(it.href)}">
      <div><strong style="font-size:13px;">${safeText(it.title)}</strong></div>
      <span style="font-size:11px;font-weight:700;color:#174a83;background:#eff6ff;padding:3px 8px;border-radius:999px;">${safeText(it.type)}</span>
    </a>
  `).join("") || `<p style="color:#64748b;text-align:center;padding:16px 0;">No matching records found.</p>`;
}

const ERP_THEME_KEY = "erp_theme_mode";
const ERP_LANG_KEY = "erp_lang_mode";

const ERP_UR_DICT = {
  // Navigation & Shell
  "Main Workspace": "مرکزی ورک اسپیس",
  "Business Documents": "کاروباری دستاویزات",
  "Operations & CRM": "آپریشنز اور سی آر ایم",
  "HR & Finance": "ایچ آر اور فنانس",
  "System": "سسٹم",
  "Dashboard": "ڈیش بورڈ",
  "Business Analytics": "کاروباری تجزیہ",
  "Document Archive": "دستاویزات کا آرکائیو",
  "Quotation": "کوٹیشن",
  "Tax Invoice": "ٹیکس انوائس",
  "Proforma Invoice": "پروفارما انوائس",
  "Purchase Order": "پرچیز آرڈر",
  "Delivery Challan": "ڈیلیوری چالان",
  "FBR Invoice": "ایف بی آر انوائس",
  "Inventory": "انوینٹری / اسٹاک",
  "Production": "پروڈکشن",
  "CRM": "کسٹمر مینجمنٹ",
  "Accounts": "اکاؤنٹس / کھاتہ",
  "HR Management": "ایچ آر مینجمنٹ",
  "Salary Slip": "تنخواہ کی پرچی",
  "Attendance": "حاضری رجسٹر",
  "Expenses": "اخراجات",
  "Cash Receipt": "کیش رسید",
  "Cheque Printing": "چیک پرنٹنگ",
  "Settings & Branding": "سیٹنگز اور برانڈنگ",
  "Edit ERP PDF": "ای آر پی پی ڈی ایف ایڈٹ",
  "Export Backup": "بیک اپ ایکسپورٹ",
  "Restore Backup": "بیک اپ بحال کریں",
  "Google Drive Sync": "گوگل ڈرائیو سنک",
  "Your Data is Safe!": "آپ کا ڈیٹا محفوظ ہے!",
  "● Auto-saved locally": "● مقامی طور پر محفوظ",
  "☰ Modules": "☰ ماڈیولز",
  "🔍 Search": "🔍 تلاش",
  "📲 Install App": "📲 ایپ انسٹال",
  "✓ App Installed": "✓ ایپ انسٹال ہے",
  "🟢 Online": "🟢 آن لائن",
  "🟠 Offline": "🟠 آف لائن",
  "🌙 Dark": "🌙 ڈارک",
  "☀️ Light": "☀️ لائٹ",

  // Dashboard & Reports
  "Enterprise Business Control Center": "انٹرپرائز بزنس کنٹرول سینٹر",
  "Grow your business with smart offline management tools.": "اسمارٹ آف لائن مینجمنٹ ٹولز کے ساتھ اپنے کاروبار کو بڑھائیں۔",
  "Load Sample Data": "سیمپل ڈیٹا لوڈ کریں",
  "Clear Demo Data": "ڈیمو ڈیٹا صاف کریں",
  "Total Invoices": "کل انوائسز",
  "Total Quotations": "کل کوٹیشنز",
  "Pending Receivables": "واجب الوصول رقم",
  "Inventory Value": "اسٹاک کی مالیت",
  "Stock Items": "اسٹاک آئٹمز",
  "Customers": "کسٹمرز",
  "Suppliers": "سپلائرز",
  "Employees": "ملازمین",
  "Open Module →": "ماڈیول کھولیں ←",
  "Business Analytics & Reports": "کاروباری تجزیہ اور رپورٹس",
  "Revenue": "آمدنی",
  "Net Profit": "خالص منافع",
  "Sales Summary": "فروخت کا خلاصہ",
  "Recent Documents": "حالیہ دستاویزات",

  // Company Profile & Settings
  "Company Profile": "کمپنی پروفائل",
  "Shared across all pages": "تمام صفحات پر مشترک",
  "Company Name": "کمپنی کا نام",
  "Company / Business Name": "کمپنی / کاروبار کا نام",
  "Company Address (Shows in Footer)": "کمپنی کا پتہ (فوٹر میں ظاہر ہوگا)",
  "Address": "پتہ",
  "Phone / UAN (Shows in Footer)": "فون / یو اے این (فوٹر میں ظاہر ہوگا)",
  "Phone": "فون",
  "Email (Shows in Footer)": "ای میل (فوٹر میں ظاہر ہوگا)",
  "Email": "ای میل",
  "Website (Shows in Footer)": "ویب سائٹ (فوٹر میں ظاہر ہوگی)",
  "Website": "ویب سائٹ",
  "NTN / Tax ID": "این ٹی این / ٹیکس نمبر",
  "Brand Color": "برانڈ کا رنگ",
  "Brand Theme Accent Color": "برانڈ تھیم کا رنگ",
  "Company Logo (Header Left)": "کمپنی لوگو (ہیڈر بائیں طرف)",
  "Logo Size (Header)": "لوگو کا سائز (ہیڈر)",
  "Save Settings": "سیٹنگز محفوظ کریں",
  "Cancel": "منسوخ کریں",
  "Clear": "صاف کریں",
  "Show Stamp": "مہر دکھائیں",
  "Show Signature": "دستخط دکھائیں",
  "Enable Document Watermark": "دستاویز واٹر مارک فعال کریں",
  "Image Watermark": "تصویری واٹر مارک",
  "Text Watermark": "تحریری واٹر مارک",

  // Document Editor & Preview / Print
  "Document Items": "دستاویز کے آئٹمز",
  "+ Add Line Item": "+ نیا آئٹم شامل کریں",
  "Tax Invoice Details": "ٹیکس انوائس کی تفصیلات",
  "Quotation Details": "کوٹیشن کی تفصیلات",
  "Invoice Number": "انوائس نمبر",
  "Invoice Date": "انوائس کی تاریخ",
  "Due Date": "آخری تاریخ",
  "Payment Status": "ادائیگی کی حیثیت",
  "Amount Paid (Rs.)": "ادا شدہ رقم (روپے)",
  "Select Saved Customer": "محفوظ کسٹمر منتخب کریں",
  "Billed To (Customer Name)": "بل بنام (کسٹمر کا نام)",
  "Customer Phone": "کسٹمر فون",
  "Billing Address": "بلنگ کا پتہ",
  "Bank Wire / Payment Details": "بینک / ادائیگی کی تفصیلات",
  "YOUR COMPANY NAME": "آپ کی کمپنی کا نام",
  "QUOTATION": "کوٹیشن",
  "TAX INVOICE": "ٹیکس انوائس",
  "PROFORMA INVOICE": "پروفارما انوائس",
  "PURCHASE ORDER": "پرچیز آرڈر",
  "DELIVERY CHALLAN": "ڈیلیوری چالان",
  "FBR TAX INVOICE": "ایف بی آر ٹیکس انوائس",
  "CASH RECEIPT": "کیش رسید",
  "EXPENSE VOUCHER": "اخراجات واؤچر",
  "SALARY SLIP": "تنخواہ کی پرچی",
  "Quotation Prepared For": "کوٹیشن برائے",
  "Billed To": "بل بنام",
  "Ship To": "ترسیل کا پتہ",
  "Description": "تفصیل",
  "Item / Description": "آئٹم / تفصیل",
  "Qty": "تعداد",
  "Unit": "یونٹ",
  "Rate": "نرخ",
  "Amount": "رقم",
  "Subtotal": "ذیلی کل",
  "Discount": "رعایت",
  "Tax": "ٹیکس",
  "Total": "کل رقم",
  "Grand Total": "مجموعی کل",
  "Amount Paid": "ادا شدہ رقم",
  "Balance Due": "بقایا رقم",
  "Notes": "نوٹس",
  "Terms & Conditions": "شرائط و ضوابط",
  "Company Stamp": "کمپنی مہر",
  "Authorized Signature": "مجاز دستخط",
  "UNPAID": "غیر ادا شدہ",
  "PARTIAL": "جزوی ادا شدہ",
  "PAID": "مکمل ادا شدہ"
};

function getErpLang() {
  try { return localStorage.getItem(ERP_LANG_KEY) === "ur" ? "ur" : "en"; } catch (_) { return "en"; }
}

function translateErpDom(root = document.body) {
  if (!root) return;
  const lang = getErpLang();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA" || tag === "OPTION") return NodeFilter.FILTER_REJECT;
      if (parent.closest && parent.closest("input, textarea")) return NodeFilter.FILTER_REJECT;
      const txt = node.nodeValue;
      if (!txt || !txt.trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) nodes.push(n);

  for (const node of nodes) {
    if (node._erpOrigText === undefined) {
      node._erpOrigText = node.nodeValue;
    }
    const orig = node._erpOrigText;
    const trimmed = orig.trim();
    if (lang === "ur") {
      const ur = ERP_UR_DICT[trimmed];
      if (ur) {
        const lead = orig.match(/^\s*/)[0];
        const trail = orig.match(/\s*$/)[0];
        node.nodeValue = lead + ur + trail;
      }
    } else {
      if (node.nodeValue !== orig) node.nodeValue = orig;
    }
  }
}

function applyErpLanguage(lang) {
  const mode = lang === "ur" ? "ur" : "en";
  document.documentElement.lang = mode;
  document.documentElement.dir = mode === "ur" ? "rtl" : "ltr";
  document.documentElement.setAttribute("data-erp-lang", mode);
  try { localStorage.setItem(ERP_LANG_KEY, mode); } catch (_) {}
  const btn = $("erpLangBtn");
  if (btn) {
    btn.innerHTML = mode === "ur" ? "🌐 English" : "🌐 اردو";
    btn.title = mode === "ur" ? "Switch to English (LTR)" : "اردو میں تبدیل کریں (RTL)";
  }
  translateErpDom(document.body);
}

function toggleErpLanguage() {
  const next = getErpLang() === "ur" ? "en" : "ur";
  applyErpLanguage(next);
  showErpToast(next === "ur" ? "زبان اردو (RTL) میں تبدیل ہو گئی" : "Language switched to English (LTR)", "info");
}

// Apply saved language direction immediately on script load
(() => {
  const l = getErpLang();
  document.documentElement.lang = l;
  document.documentElement.dir = l === "ur" ? "rtl" : "ltr";
  document.documentElement.setAttribute("data-erp-lang", l);
})();

function applyErpTheme(mode) {
  const theme = mode === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-erp-theme", theme);
  try { localStorage.setItem(ERP_THEME_KEY, theme); } catch (_) {}
  const btn = $("erpThemeBtn");
  if (btn) {
    btn.innerHTML = theme === "dark" ? "☀️ Light" : "🌙 Dark";
    btn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  }
}

function toggleErpTheme() {
  const current = document.documentElement.getAttribute("data-erp-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  applyErpTheme(next);
  showErpToast(next === "dark" ? "Dark Mode enabled" : "Light Mode enabled", "info");
}

// Apply saved theme immediately on script load to avoid flash
applyErpTheme((() => { try { return localStorage.getItem(ERP_THEME_KEY); } catch (_) { return "light"; } })());

function openErpSettingsModal() {
  const modal = $("erpSettingsModal");
  if (!modal) return;
  if ($("setCompName")) $("setCompName").value = companyState.name || "";
  if ($("setCompAddress")) $("setCompAddress").value = companyState.address || "";
  if ($("setCompPhone")) $("setCompPhone").value = companyState.phone || "";
  if ($("setCompEmail")) $("setCompEmail").value = companyState.email || "";
  if ($("setCompWebsite")) $("setCompWebsite").value = companyState.website || "";
  if ($("setCompNtn")) $("setCompNtn").value = companyState.ntn || "";
  if ($("setBrandColor")) $("setBrandColor").value = companyState.brandColor || "#174a83";

  const logoH = Math.max(30, Math.min(160, Number(companyState.logoSize) || 70));
  if ($("setCompLogoSize")) $("setCompLogoSize").value = logoH;
  if ($("setCompLogoSizeVal")) $("setCompLogoSizeVal").textContent = logoH + "px";

  const setImgPrev = (id, src) => {
    const el = $(id);
    if (!el) return;
    el.src = src || "";
    el.style.display = src ? "block" : "none";
  };
  setImgPrev("setCompLogoPreview", companyState.logoData || logoData || "");
  setImgPrev("setCompStampPreview", companyState.stampData || stampData || "");
  setImgPrev("setCompSigPreview", companyState.signatureData || signatureData || "");
  setImgPrev("setCompWatermarkPreview", companyState.watermarkData || watermarkData || "");

  if ($("setStampOn")) $("setStampOn").checked = companyState.stampOn ?? true;
  if ($("setSignatureOn")) $("setSignatureOn").checked = companyState.signatureOn ?? true;
  if ($("setWatermarkOn")) $("setWatermarkOn").checked = companyState.watermarkOn ?? true;
  if ($("setWatermarkMode")) $("setWatermarkMode").value = companyState.watermarkMode || "image";
  if ($("setWatermarkText")) $("setWatermarkText").value = companyState.watermarkText || "";
  if ($("setWatermarkTextColor")) $("setWatermarkTextColor").value = companyState.watermarkTextColor || "#999999";
  if ($("setWatermarkTextSize")) $("setWatermarkTextSize").value = companyState.watermarkTextSize || 55;
  if ($("setWatermarkOpacity")) $("setWatermarkOpacity").value = companyState.watermarkOpacity || 7;
  if ($("setWatermarkOpacityVal")) $("setWatermarkOpacityVal").textContent = (companyState.watermarkOpacity || 7) + "%";
  if ($("setBarcodeEnabled")) $("setBarcodeEnabled").checked = Boolean(companyState.barcodeEnabled);
  toggleSettingsWatermarkMode();

  modal.classList.add("open");
}

function toggleSettingsWatermarkMode() {
  const mode = $("setWatermarkMode") ? $("setWatermarkMode").value : "image";
  if ($("setWatermarkImgRow")) $("setWatermarkImgRow").style.display = mode === "image" ? "flex" : "none";
  if ($("setWatermarkTxtRow")) $("setWatermarkTxtRow").style.display = mode === "text" ? "block" : "none";
}

function saveErpSettingsFromModal() {
  const rawName = $("setCompName") ? $("setCompName").value : "";
  companyState.name = rawName.trim() ? rawName.replace(/\r\n/g, "\n").replace(/\n+$/g, "") : "";
  companyState.address = ($("setCompAddress") ? $("setCompAddress").value : "").trim();
  companyState.phone = ($("setCompPhone") ? $("setCompPhone").value : "").trim();
  companyState.email = ($("setCompEmail") ? $("setCompEmail").value : "").trim();
  companyState.website = ($("setCompWebsite") ? $("setCompWebsite").value : "").trim();
  companyState.ntn = ($("setCompNtn") ? $("setCompNtn").value : "").trim();
  companyState.brandColor = ($("setBrandColor") ? $("setBrandColor").value : "") || "#174a83";
  companyState.logoSize = Math.max(30, Math.min(160, Number($("setCompLogoSize")?.value) || 70));

  if ($("setStampOn")) companyState.stampOn = $("setStampOn").checked;
  if ($("setSignatureOn")) companyState.signatureOn = $("setSignatureOn").checked;
  if ($("setWatermarkOn")) companyState.watermarkOn = $("setWatermarkOn").checked;
  if ($("setWatermarkMode")) companyState.watermarkMode = $("setWatermarkMode").value;
  if ($("setWatermarkText")) companyState.watermarkText = $("setWatermarkText").value;
  if ($("setWatermarkTextColor")) companyState.watermarkTextColor = $("setWatermarkTextColor").value;
  if ($("setWatermarkTextSize")) companyState.watermarkTextSize = $("setWatermarkTextSize").value;
  if ($("setWatermarkOpacity")) companyState.watermarkOpacity = $("setWatermarkOpacity").value;
  if ($("setBarcodeEnabled")) companyState.barcodeEnabled = $("setBarcodeEnabled").checked;

  document.documentElement.style.setProperty("--primary", companyState.brandColor);
  document.documentElement.style.setProperty("--erp-logo-height", companyState.logoSize + "px");
  applyCompanyStateToDom();
  writeStorageState(true);
  refreshActiveModuleUi();
  if (typeof initOptionalBarcodeSystem === "function") initOptionalBarcodeSystem();
  if ($("erpSettingsModal")) $("erpSettingsModal").classList.remove("open");
  showErpToast("Company settings, branding & theme saved.", "success");
}

function injectEnterpriseShell() {
  if ($("erpSidebar")) return;
  const isHubPage = ["dashboard", "reports", "archive", "hr"].includes(currentModule);
  if (isHubPage) document.body.classList.add("erp-persistent-sidebar");

  const header = document.querySelector("header.app-header");
  if (header) {
    const brand = header.querySelector(".brand-title");
    if (brand) {
      const menuBtn = document.createElement("button");
      menuBtn.type = "button";
      menuBtn.className = "erp-shell-btn erp-menu-toggle";
      menuBtn.innerHTML = "☰ Modules";
      menuBtn.onclick = () => {
        $("erpSidebar").classList.add("open");
        $("erpSidebarBackdrop").classList.add("open");
      };
      brand.prepend(menuBtn);
    }

    const rightBar = header.children[1];
    if (rightBar) {
      const netPill = document.createElement("span");
      netPill.id = "erpNetPill";
      netPill.className = "erp-net-pill" + (navigator.onLine ? "" : " offline");
      netPill.textContent = navigator.onLine ? "🟢 Online" : "🟠 Offline";

      const demoPill = document.createElement("button");
      demoPill.type = "button";
      demoPill.id = "erpDemoPill";
      demoPill.className = "erp-demo-pill hidden";
      demoPill.textContent = "🧪 DEMO MODE";
      demoPill.title = "Sample Demo Data active hai — clear karne ke liye click karein";
      demoPill.onclick = clearErpDemoData;
      rightBar.prepend(demoPill);

      const searchBtn = document.createElement("button");
      searchBtn.type = "button";
      searchBtn.className = "erp-shell-btn";
      searchBtn.innerHTML = "🔍 Search";
      searchBtn.title = "Global Search (Ctrl+K)";
      searchBtn.onclick = () => {
        $("erpSearchModal").classList.add("open");
        $("erpSearchInput").focus();
        runGlobalSearch($("erpSearchInput").value);
      };

      const alertBtn = document.createElement("button");
      alertBtn.type = "button";
      alertBtn.className = "erp-shell-btn";
      alertBtn.innerHTML = `🔔 <span class="erp-badge-count hidden" id="erpAlertCount">0</span>`;
      alertBtn.title = "System Notifications";
      alertBtn.onclick = () => {
        renderAlertsModal();
        $("erpAlertsModal").classList.add("open");
      };

      const rbBtn = document.createElement("button");
      rbBtn.type = "button";
      rbBtn.className = "erp-shell-btn";
      rbBtn.innerHTML = `🗑️ <span class="erp-badge-count hidden" id="erpRecycleCount">0</span>`;
      rbBtn.title = "Recycle Bin";
      rbBtn.onclick = () => {
        renderRecycleBinModal();
        $("erpRecycleModal").classList.add("open");
      };

      const installBtn = document.createElement("button");
      installBtn.type = "button";
      installBtn.id = "erpInstallBtn";
      installBtn.className = "erp-shell-btn erp-install-btn";
      installBtn.innerHTML = erpAppInstalled ? "✓ App Installed" : "📲 Install App";
      installBtn.disabled = erpAppInstalled;
      installBtn.onclick = async () => {
        if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
          erpAppInstalled = true;
          installBtn.textContent = "✓ App Installed";
          installBtn.disabled = true;
          return;
        }
        if (!window.isSecureContext || !(location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
          alert("Install App chalane ke liye ERP Suite ko HTTPS website par kholen. ZIP file ko extract karke index.html par double-click karne se browser app install nahi kar sakta. GitHub Pages ya kisi HTTPS hosting par publish karein.");
          return;
        }
        if (!deferredInstallPrompt) {
          const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
          const isChromium = /Chrome|Edg|Brave/i.test(navigator.userAgent);
          const steps = isAppleMobile
            ? "Safari mein Share button dabayein, phir 'Add to Home Screen' chunein."
            : isChromium
              ? "Chrome/Edge ke address bar ke paas Install icon dekhein, ya menu (⋮) > 'Install ERP Suite' / 'Install app' chunein. Agar option nahi hai to page reload karein aur Service Worker/manifest errors check karein."
              : "Chrome ya Edge ke latest version mein HTTPS website kholen, phir browser menu mein 'Install app' chunein.";
          alert("Browser ne abhi native install prompt available nahi kiya.\n\n" + steps);
          return;
        }
        const promptEvent = deferredInstallPrompt;
        deferredInstallPrompt = null;
        try {
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice && choice.outcome === "accepted") {
            installBtn.textContent = "✓ App Installed";
            installBtn.disabled = true;
          } else {
            installBtn.textContent = "📲 Install App";
          }
        } catch (error) {
          console.error("ERP install prompt failed:", error);
          alert("Install prompt open nahi ho saka. Browser menu (⋮) > Install app try karein.");
        }
      };

      const langBtn = document.createElement("button");
      langBtn.type = "button";
      langBtn.id = "erpLangBtn";
      langBtn.className = "erp-shell-btn";
      const isUrNow = getErpLang() === "ur";
      langBtn.innerHTML = isUrNow ? "🌐 English" : "🌐 اردو";
      langBtn.title = isUrNow ? "Switch to English (LTR)" : "اردو میں تبدیل کریں (RTL)";
      langBtn.onclick = toggleErpLanguage;

      const themeBtn = document.createElement("button");
      themeBtn.type = "button";
      themeBtn.id = "erpThemeBtn";
      themeBtn.className = "erp-shell-btn";
      const isDarkNow = document.documentElement.getAttribute("data-erp-theme") === "dark";
      themeBtn.innerHTML = isDarkNow ? "☀️ Light" : "🌙 Dark";
      themeBtn.title = isDarkNow ? "Switch to Light Mode" : "Switch to Dark Mode";
      themeBtn.onclick = toggleErpTheme;

      rightBar.prepend(installBtn);
      rightBar.prepend(rbBtn);
      rightBar.prepend(alertBtn);
      rightBar.prepend(searchBtn);
      rightBar.prepend(themeBtn);
      rightBar.prepend(langBtn);
      rightBar.prepend(netPill);
    }
  }

  const navGroups = [
    {
      label: "Main Workspace",
      links: [
        ["index.html", "🏠", "Dashboard", "dashboard"],
        ["reports.html", "📈", "Business Analytics", "reports"],
        ["archive.html", "🗄️", "Document Archive", "archive"]
      ]
    },
    {
      label: "Business Documents",
      links: [
        ["quotation.html", "📄", "Quotation", "quotation"],
        ["invoice.html", "🧾", "Tax Invoice", "invoice"],
        ["proforma-invoice.html", "📋", "Proforma Invoice", "proformaInvoice"],
        ["purchase-order.html", "📦", "Purchase Order", "purchaseOrder"],
        ["delivery-challan.html", "🚚", "Delivery Challan", "deliveryChallan"],
        ["fbr-invoice.html", "🏛️", "FBR Invoice", "fbr"]
      ]
    },
    {
      label: "Operations & CRM",
      links: [
        ["inventory.html", "📊", "Inventory", "inventory"],
        ["production.html", "🏭", "Production", "production"],
        ["crm.html", "👥", "CRM", "crm"],
        ["accounts.html", "💰", "Accounts", "accounts"]
      ]
    },
    {
      label: "HR & Finance",
      links: [
        ["hr.html", "🧑‍💼", "HR Management", "hr"],
        ["salary-slip.html", "👨‍💼", "Salary Slip", "salary"],
        ["attendance-sheet.html", "📅", "Attendance", "attendance"],
        ["expense-voucher.html", "🧾", "Expenses", "expense"],
        ["cash-receipt.html", "💵", "Cash Receipt", "receipt"],
        ["cheque-print.html", "🏦", "Cheque Printing", "cheque"]
      ]
    }
  ];

  const backdrop = document.createElement("div");
  backdrop.id = "erpSidebarBackdrop";
  backdrop.className = "erp-sidebar-backdrop";
  backdrop.onclick = () => {
    $("erpSidebar").classList.remove("open");
    backdrop.classList.remove("open");
  };

  const sidebar = document.createElement("aside");
  sidebar.id = "erpSidebar";
  sidebar.className = "erp-sidebar" + (isHubPage ? " persistent" : "");
  sidebar.innerHTML = `
    <div class="erp-sidebar-head">
      <div class="erp-sb-brand">
        <div class="erp-sb-logo">📊</div>
        <div>
          <strong>ERP Suite</strong>
          <span>15-in-1 Business ERP <em class="erp-ver-pill">v2.4</em></span>
        </div>
      </div>
      <button type="button" class="erp-modal-close erp-sb-close-btn" id="erpCloseSidebarBtn">✕</button>
    </div>
    <div class="erp-sidebar-scroll">
      ${navGroups.map(g => `
        <div class="erp-sidebar-group">
          <div class="erp-sidebar-label">${g.label}</div>
          ${g.links.map(([href, icon, title, mod]) => `
            <a href="${erpPageUrl(href)}" class="${currentModule === mod ? "active" : ""}"><span>${icon}</span><span>${title}</span></a>
          `).join("")}
        </div>
      `).join("")}
      <div class="erp-sidebar-group">
        <div class="erp-sidebar-label">System</div>
        <button type="button" class="erp-sb-action" id="erpSidebarSettingsBtn"><span>⚙️</span><span>Settings & Branding</span></button>
        <button type="button" class="erp-sb-action" id="erpSidebarEditPdfBtn"><span>📄</span><span>Edit ERP PDF</span></button>
        <button type="button" class="erp-sb-action" id="erpSidebarBackupBtn"><span>💾</span><span>Export Backup</span></button>
        <label class="erp-sb-action" style="cursor:pointer;">
          <span>⬆️</span><span>Restore Backup</span>
          <input type="file" accept=".json,application/json" style="display:none;" onchange="importErpBackupJson(this)">
        </label>
        <button type="button" class="erp-sb-action" id="erpSidebarDriveBtn"><span>☁️</span><span>Google Drive Sync</span></button>
      </div>
    </div>
    <div class="erp-sidebar-footer">
      <div class="erp-safety-card">
        <span class="erp-safety-shield">🛡️</span>
        <div>
          <strong>Your Data is Safe!</strong>
          <small id="erpSidebarBackupMeta">● Auto-saved locally</small>
        </div>
      </div>
    </div>
  `;

  const modals = document.createElement("div");
  modals.innerHTML = `
    <div class="erp-modal-overlay" id="erpSearchModal">
      <div class="erp-modal-box">
        <div class="erp-modal-header">
          <h3>🔍 Global Search (Archive, Invoices, Customers, Stock, Staff)</h3>
          <button type="button" class="erp-modal-close" onclick="document.getElementById('erpSearchModal').classList.remove('open')">✕</button>
        </div>
        <div class="erp-modal-body">
          <input type="text" id="erpSearchInput" placeholder="Search invoice #, quotation, customer, SKU, item, employee..." style="margin-bottom:12px;">
          <div id="erpSearchResults"></div>
        </div>
      </div>
    </div>
    <div class="erp-modal-overlay" id="erpAlertsModal">
      <div class="erp-modal-box">
        <div class="erp-modal-header">
          <h3>🔔 Smart Alerts</h3>
          <button type="button" class="erp-modal-close" onclick="document.getElementById('erpAlertsModal').classList.remove('open')">✕</button>
        </div>
        <div class="erp-modal-body" id="erpAlertsBody"></div>
      </div>
    </div>
    <div class="erp-modal-overlay" id="erpRecycleModal">
      <div class="erp-modal-box">
        <div class="erp-modal-header">
          <h3>🗑️ Recycle Bin (Restore Deleted Records)</h3>
          <button type="button" class="erp-modal-close" onclick="document.getElementById('erpRecycleModal').classList.remove('open')">✕</button>
        </div>
        <div class="erp-modal-body" id="erpRecycleBody"></div>
      </div>
    </div>
    <div class="erp-modal-overlay" id="erpSettingsModal">
      <div class="erp-modal-box">
        <div class="erp-modal-header">
          <h3>⚙️ Company Settings &amp; ERP Theme</h3>
          <button type="button" class="erp-modal-close" onclick="document.getElementById('erpSettingsModal').classList.remove('open')">✕</button>
        </div>
        <div class="erp-modal-body" style="overflow-y:auto;">
          <label>Company / Business Name <small style="color:#64748b;font-weight:500;">(Enter / Ctrl+Shift+Enter se nayi line, Space se fasla adjust karein)</small></label>
          <textarea id="setCompName" rows="2" placeholder="e.g. Al-Noor&#10;Traders"></textarea>
          <label>Address</label>
          <textarea id="setCompAddress" rows="2" placeholder="Street, City, Pakistan"></textarea>
          <div style="display:flex;gap:10px;">
            <div style="flex:1;"><label>Phone</label><input type="text" id="setCompPhone" placeholder="+92 300 ..."></div>
            <div style="flex:1;"><label>Email</label><input type="text" id="setCompEmail" placeholder="info@company.com"></div>
          </div>
          <div style="display:flex;gap:10px;align-items:flex-end;">
            <div style="flex:1;"><label>Website</label><input type="text" id="setCompWebsite" placeholder="www.company.com"></div>
            <div style="flex:1;"><label>NTN / Tax ID</label><input type="text" id="setCompNtn" placeholder="e.g. 1234567-8"></div>
            <div style="width:110px;"><label>Brand Color</label><input type="color" id="setBrandColor" value="#174a83"></div>
          </div>

          <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;">
          <div style="font-size:12px;font-weight:800;color:var(--text-dark);text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Logo, Stamp, Signature &amp; Watermark</div>

          <div style="display:flex;gap:10px;align-items:center;margin-top:8px;">
            <div style="flex:1;">
              <label>Company Logo (Auto-used on all A4 Printouts)</label>
              <input type="file" id="setCompLogoInput" accept="image/*" style="padding:6px;">
            </div>
            <img id="setCompLogoPreview" alt="Logo" style="height:44px;max-width:90px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;display:none;">
            <button type="button" class="btn-secondary" id="setCompLogoClear" style="width:auto;margin:0;padding:6px 10px;font-size:11px;">Clear</button>
          </div>
          <div style="display:flex;gap:10px;align-items:center;margin-top:6px;">
            <label style="margin:0;min-width:110px;">Logo Size: <strong id="setCompLogoSizeVal">70px</strong></label>
            <input type="range" id="setCompLogoSize" min="30" max="150" value="70" style="flex:1;margin:0;">
          </div>

          <div style="display:flex;gap:10px;align-items:center;margin-top:10px;">
            <div style="flex:1;">
              <label style="display:flex;justify-content:space-between;align-items:center;">
                <span>Company Stamp (PNG/Transparent recommended)</span>
                <span style="font-weight:600;font-size:11px;"><input type="checkbox" id="setStampOn" style="width:auto;margin:0 4px 0 0;vertical-align:middle;">Show Stamp</span>
              </label>
              <input type="file" id="setCompStampInput" accept="image/*" style="padding:6px;">
            </div>
            <img id="setCompStampPreview" alt="Stamp" style="height:44px;max-width:90px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;display:none;">
            <button type="button" class="btn-secondary" id="setCompStampClear" style="width:auto;margin:0;padding:6px 10px;font-size:11px;">Clear</button>
          </div>

          <div style="display:flex;gap:10px;align-items:center;margin-top:10px;">
            <div style="flex:1;">
              <label style="display:flex;justify-content:space-between;align-items:center;">
                <span>Authorized Signature</span>
                <span style="font-weight:600;font-size:11px;"><input type="checkbox" id="setSignatureOn" style="width:auto;margin:0 4px 0 0;vertical-align:middle;">Show Signature</span>
              </label>
              <input type="file" id="setCompSigInput" accept="image/*" style="padding:6px;">
            </div>
            <img id="setCompSigPreview" alt="Signature" style="height:44px;max-width:90px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;display:none;">
            <button type="button" class="btn-secondary" id="setCompSigClear" style="width:auto;margin:0;padding:6px 10px;font-size:11px;">Clear</button>
          </div>

          <div class="erp-settings-subbox" style="margin-top:10px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <div style="display:flex;gap:10px;align-items:center;justify-content:space-between;">
              <label style="margin:0;font-weight:700;"><input type="checkbox" id="setWatermarkOn" style="width:auto;margin:0 6px 0 0;vertical-align:middle;">Enable Document Watermark</label>
              <select id="setWatermarkMode" style="width:auto;margin:0;padding:4px 8px;">
                <option value="image">Image Watermark</option>
                <option value="text">Text Watermark</option>
              </select>
            </div>
            <div id="setWatermarkImgRow" style="display:flex;gap:10px;align-items:center;margin-top:8px;">
              <input type="file" id="setCompWatermarkInput" accept="image/*" style="flex:1;padding:6px;">
              <img id="setCompWatermarkPreview" alt="Watermark" style="height:40px;max-width:80px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;padding:3px;display:none;">
              <button type="button" class="btn-secondary" id="setCompWatermarkClear" style="width:auto;margin:0;padding:6px 10px;font-size:11px;">Clear</button>
            </div>
            <div id="setWatermarkTxtRow" style="display:none;margin-top:8px;">
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="text" id="setWatermarkText" placeholder="e.g. CONFIDENTIAL / COMPANY NAME" style="flex:1;margin:0;">
                <input type="color" id="setWatermarkTextColor" value="#999999" style="width:48px;margin:0;padding:2px;" title="Watermark Color">
                <input type="number" id="setWatermarkTextSize" min="20" max="120" value="55" style="width:70px;margin:0;" title="Font Size (px)">
              </div>
            </div>
            <div style="display:flex;gap:10px;align-items:center;margin-top:8px;">
              <label style="margin:0;min-width:120px;">Opacity: <strong id="setWatermarkOpacityVal">7%</strong></label>
              <input type="range" id="setWatermarkOpacity" min="3" max="30" value="7" style="flex:1;margin:0;">
            </div>
          </div>

          <div class="erp-settings-subbox" style="margin-top:10px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <label style="margin:0;font-weight:700;display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="setBarcodeEnabled" style="width:auto;margin:0;">
              <span>Enable Optional Barcode System (Inventory Labels &amp; Invoice Scanner)</span>
            </label>
          </div>

          <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
            <button type="button" class="btn-secondary" style="width:auto;margin:0;" onclick="document.getElementById('erpSettingsModal').classList.remove('open')">Cancel</button>
            <button type="button" style="width:auto;margin:0;" id="erpSaveSettingsBtn">Save Settings</button>
          </div>
        </div>
      </div>
    </div>
    <div class="erp-modal-overlay" id="erpDriveModal">
      <div class="erp-modal-box">
        <div class="erp-modal-header">
          <h3>☁️ Free Google Drive Cloud Sync (App Data)</h3>
          <button type="button" class="erp-modal-close" onclick="document.getElementById('erpDriveModal').classList.remove('open')">✕</button>
        </div>
        <div class="erp-modal-body">
          <div id="erpDriveStatusBox" class="erp-drive-status">
            <div>
              <span>Status: <strong id="erpDriveConnLabel">Not Connected</strong></span>
              <div id="erpDriveStatusDetail" class="erp-drive-detail hidden"></div>
            </div>
            <small id="erpDriveLastSyncLabel">Last sync: Never</small>
          </div>
          <div class="erp-drive-help">
            <strong>100% Free &amp; Private (Bina Backend Ke):</strong> Aapka backup aapke apne Google Drive ke hidden <code>appDataFolder</code> mein save hota hai. Sirf ek baar apna Google OAuth Web Client ID darj karein (Google Cloud Console &rarr; Drive API enable &rarr; OAuth Client ID &rarr; Authorized JS Origins mein apni site URL add karein).
          </div>
          <label>Google OAuth Web Client ID</label>
          <input type="text" id="erpDriveClientId" placeholder="e.g. 1234567890-abcxyz.apps.googleusercontent.com">
          <label>Optional Encryption Passphrase (AES-256)</label>
          <input type="password" id="erpDrivePassphrase" placeholder="Optional: password dalein to backup encrypt hokar upload hoga">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
            <button type="button" id="erpDriveConnectBtn" style="flex:1;min-width:140px;" onclick="connectGoogleDrive()">🔗 Connect Google Drive</button>
            <button type="button" id="erpDriveUploadBtn" class="csv-export-btn" style="flex:1;min-width:140px;justify-content:center;" onclick="syncBackupToGoogleDrive()">☁️ Backup to Drive</button>
            <button type="button" id="erpDriveRestoreBtn" class="btn-secondary" style="flex:1;min-width:140px;margin:0;" onclick="restoreBackupFromGoogleDrive()">⬇️ Restore from Drive</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
            <button type="button" id="erpDriveDisconnectBtn" class="btn-xs btn-danger hidden" style="width:auto;margin:0;" onclick="disconnectGoogleDrive()">Disconnect</button>
            <button type="button" class="btn-secondary" style="width:auto;margin:0;margin-left:auto;" onclick="document.getElementById('erpDriveModal').classList.remove('open')">Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(sidebar);
  document.body.appendChild(modals);

  if (!$("erpDemoBanner")) {
    const demoBanner = document.createElement("div");
    demoBanner.id = "erpDemoBanner";
    demoBanner.className = "erp-demo-banner hidden";
    demoBanner.innerHTML = `
      <span>🧪 <strong>DEMO MODE ACTIVE:</strong> Ye sirf sample data hai. Apne real bills/accounts enter karne se pehle Demo Data clear karein (warna baad mein Clear Demo karne par sample ke sath aapka naya data bhi reset ho sakta hai).</span>
      <button type="button" class="erp-demo-clear-btn" onclick="clearErpDemoData()">🗑️ Clear Demo Data</button>
    `;
    if (header && header.parentNode) {
      header.insertAdjacentElement("afterend", demoBanner);
    } else {
      document.body.prepend(demoBanner);
    }
  }

  $("erpCloseSidebarBtn").onclick = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("open");
  };
  if ($("erpSidebarSettingsBtn")) {
    $("erpSidebarSettingsBtn").onclick = () => {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
      openErpSettingsModal();
    };
  }
  if ($("erpSidebarEditPdfBtn")) {
    $("erpSidebarEditPdfBtn").onclick = () => {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
      if (typeof openPdfCorrectionModal === "function") openPdfCorrectionModal();
    };
  }
  if ($("erpSidebarBackupBtn")) {
    $("erpSidebarBackupBtn").onclick = exportErpBackupJson;
  }
  if ($("erpSidebarDriveBtn")) {
    $("erpSidebarDriveBtn").onclick = () => {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
      openGoogleDriveSyncModal();
    };
  }
  if ($("erpSaveSettingsBtn")) {
    $("erpSaveSettingsBtn").onclick = saveErpSettingsFromModal;
  }
  function bindSettingsImageUpload(inputId, previewId, clearId, stateKey, labelText) {
    const inputEl = $(inputId);
    const previewEl = $(previewId);
    const clearEl = $(clearId);
    if (inputEl) {
      inputEl.addEventListener("change", function () {
        const file = this.files && this.files[0];
        if (!file) return;
        if (!file.type || !file.type.startsWith("image/")) {
          showErpToast("Please select a valid image file.", "warn");
          this.value = "";
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          showErpToast("Image must be under 5 MB.", "warn");
          this.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || "");
          if (!dataUrl.startsWith("data:image/")) return;
          if (stateKey === "logoData") logoData = dataUrl;
          if (stateKey === "stampData") stampData = dataUrl;
          if (stateKey === "signatureData") signatureData = dataUrl;
          if (stateKey === "watermarkData") watermarkData = dataUrl;
          companyState[stateKey] = dataUrl;
          if (previewEl) {
            previewEl.src = dataUrl;
            previewEl.style.display = "block";
          }
          writeStorageState(true);
          if ($("companyName")) updatePreview();
          showErpToast(labelText + " updated for all printouts!", "success");
        };
        reader.readAsDataURL(file);
        this.value = "";
      });
    }
    if (clearEl) {
      clearEl.addEventListener("click", () => {
        if (stateKey === "logoData") logoData = "";
        if (stateKey === "stampData") stampData = "";
        if (stateKey === "signatureData") signatureData = "";
        if (stateKey === "watermarkData") watermarkData = "";
        companyState[stateKey] = "";
        if (previewEl) {
          previewEl.src = "";
          previewEl.style.display = "none";
        }
        writeStorageState(true);
        if ($("companyName")) updatePreview();
        showErpToast(labelText + " removed.", "info");
      });
    }
  }

  bindSettingsImageUpload("setCompLogoInput", "setCompLogoPreview", "setCompLogoClear", "logoData", "Company logo");
  bindSettingsImageUpload("setCompStampInput", "setCompStampPreview", "setCompStampClear", "stampData", "Company stamp");
  bindSettingsImageUpload("setCompSigInput", "setCompSigPreview", "setCompSigClear", "signatureData", "Authorized signature");
  bindSettingsImageUpload("setCompWatermarkInput", "setCompWatermarkPreview", "setCompWatermarkClear", "watermarkData", "Document watermark");

  if ($("setCompLogoSize")) {
    $("setCompLogoSize").addEventListener("input", function () {
      const val = Math.max(30, Math.min(160, Number(this.value) || 70));
      if ($("setCompLogoSizeVal")) $("setCompLogoSizeVal").textContent = val + "px";
      companyState.logoSize = val;
      document.documentElement.style.setProperty("--erp-logo-height", val + "px");
      if ($("logoSizeRange")) $("logoSizeRange").value = val;
      if ($("logoSizeVal")) $("logoSizeVal").textContent = val + "px";
    });
  }
  if ($("setWatermarkMode")) {
    $("setWatermarkMode").addEventListener("change", toggleSettingsWatermarkMode);
  }
  if ($("setWatermarkOpacity")) {
    $("setWatermarkOpacity").addEventListener("input", function () {
      if ($("setWatermarkOpacityVal")) $("setWatermarkOpacityVal").textContent = this.value + "%";
    });
  }
  if ($("setCompName")) {
    $("setCompName").addEventListener("keydown", e => {
      if (e.key === "Enter" && e.ctrlKey && e.shiftKey) {
        e.preventDefault();
        const el = e.target;
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? el.value.length;
        el.value = el.value.slice(0, start) + "\n" + el.value.slice(end);
        el.selectionStart = el.selectionEnd = start + 1;
      }
    });
  }
  if (typeof updateSidebarBackupMeta === "function") updateSidebarBackupMeta();
  $("erpSearchInput").addEventListener("input", e => runGlobalSearch(e.target.value));
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("erpSearchModal").classList.add("open");
      $("erpSearchInput").focus();
      runGlobalSearch($("erpSearchInput").value);
    }
    if (e.key === "Escape") {
      ["erpSearchModal", "erpAlertsModal", "erpRecycleModal", "erpSettingsModal", "erpDriveModal"].forEach(id => $(id) && $(id).classList.remove("open"));
      hideAbout();
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
    }
  });

  window.addEventListener("online", () => {
    const p = $("erpNetPill");
    if (p) { p.className = "erp-net-pill"; p.textContent = "🟢 Online"; }
  });
  window.addEventListener("offline", () => {
    const p = $("erpNetPill");
    if (p) { p.className = "erp-net-pill offline"; p.textContent = "🟠 Offline"; }
  });

  updateShellBadges();
  if (typeof updateDemoModeButtons === "function") updateDemoModeButtons();

}

function showSwUpdatePrompt(waitingWorker) {
  if ($("erpSwUpdateBanner")) return;
  const bar = document.createElement("div");
  bar.id = "erpSwUpdateBanner";
  bar.className = "erp-sw-update-banner";
  bar.innerHTML = `
    <span>🔄 <strong>Naya App Update Available Hai!</strong> Latest bugfixes aur features ke liye reload karein.</span>
    <div style="display:flex;gap:8px;align-items:center;">
      <button type="button" class="erp-sw-reload-btn" id="erpSwReloadBtn">Update &amp; Reload</button>
      <button type="button" class="erp-sw-dismiss-btn" onclick="this.closest('#erpSwUpdateBanner').remove()">Later</button>
    </div>
  `;
  document.body.appendChild(bar);
  const reloadBtn = $("erpSwReloadBtn");
  if (reloadBtn) {
    reloadBtn.onclick = () => {
      reloadBtn.disabled = true;
      reloadBtn.textContent = "Updating...";
      if (waitingWorker) {
        waitingWorker.postMessage({ type: "SKIP_WAITING" });
      } else {
        location.reload();
      }
    };
  }
}

function registerPwaShell() {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    const hadController = !!navigator.serviceWorker.controller;
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || !navigator.onLine || refreshing) return;
      refreshing = true;
      location.reload();
    });

    const swUrl = ERP_ROOT_PREFIX + "sw.js";
    navigator.serviceWorker.register(swUrl, { scope: ERP_ROOT_PREFIX }).then(reg => {
      if (navigator.onLine && typeof reg.update === "function") {
        reg.update().catch(() => {});
      }
      if (reg.waiting && navigator.serviceWorker.controller) {
        showSwUpdatePrompt(reg.waiting);
      }
      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            showSwUpdatePrompt(newWorker);
          }
        });
      });
    }).catch(error => console.warn("PWA service worker registration failed:", error));
  }
}

const ERP_LAST_BACKUP_KEY = "erp_last_backup_date";
const ERP_BACKUP_SNOOZE_KEY = "erp_backup_reminder_snooze_until";
const ERP_GDRIVE_CLIENT_KEY = "erp_gdrive_client_id";
const ERP_GDRIVE_LAST_SYNC_KEY = "erp_gdrive_last_sync";
const ERP_GDRIVE_LAST_STATUS_KEY = "erp_gdrive_last_status";
const ERP_GDRIVE_BACKUP_FILENAME = "erp-suite-cloud-backup.json";

let erpDriveAccessToken = "";
let erpDriveTokenClient = null;
let erpDriveGisPromise = null;
let erpDriveSyncInProgress = false;

function computeErpFnvChecksum(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (ch + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
}

async function computeErpPayloadChecksum(corePayload) {
  const canonical = JSON.stringify(corePayload);
  if (window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const bytes = new TextEncoder().encode(canonical);
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
      return { checksumType: "SHA-256", checksum: hex };
    } catch (e) {}
  }
  return { checksumType: "FNV1A-64", checksum: computeErpFnvChecksum(canonical) };
}

async function buildErpBackupPayload() {
  const corePayload = {
    schema: "ERP_SUITE_BACKUP_V2",
    schemaVersion: APP_CONFIG.schemaVersion,
    appVersion: APP_CONFIG.version,
    exportedAt: new Date().toISOString(),
    company: companyState,
    customers,
    suppliers,
    moduleData,
    managementData,
    recycleBin,
    counters: (() => { try { return JSON.parse(localStorage.getItem(APP_CONFIG.countersKey) || "{}"); } catch (e) { return {}; } })()
  };
  const { checksumType, checksum } = await computeErpPayloadChecksum(corePayload);
  return Object.assign({}, corePayload, { checksumType, checksum });
}

function validateErpBackupStructure(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Invalid JSON structure: backup root must be an object." };
  }
  const allowedSchemas = ["ERP_SUITE_BACKUP_V1", "ERP_SUITE_BACKUP_V2"];
  if (parsed.schema && !allowedSchemas.includes(parsed.schema)) {
    return { ok: false, error: `Unsupported backup schema (${parsed.schema}).` };
  }
  if (!parsed.moduleData && !parsed.managementData && !parsed.company) {
    return { ok: false, error: "Ye ERP Suite backup file nahi hai (required sections missing)." };
  }
  if (parsed.company !== undefined && (typeof parsed.company !== "object" || parsed.company === null || Array.isArray(parsed.company))) {
    return { ok: false, error: "Backup corrupt hai: 'company' section invalid hai." };
  }
  if (parsed.customers !== undefined && !Array.isArray(parsed.customers)) {
    return { ok: false, error: "Backup corrupt hai: 'customers' list invalid hai." };
  }
  if (parsed.suppliers !== undefined && !Array.isArray(parsed.suppliers)) {
    return { ok: false, error: "Backup corrupt hai: 'suppliers' list invalid hai." };
  }
  if (parsed.moduleData !== undefined && (typeof parsed.moduleData !== "object" || parsed.moduleData === null || Array.isArray(parsed.moduleData))) {
    return { ok: false, error: "Backup corrupt hai: 'moduleData' invalid hai." };
  }
  if (parsed.managementData !== undefined && (typeof parsed.managementData !== "object" || parsed.managementData === null || Array.isArray(parsed.managementData))) {
    return { ok: false, error: "Backup corrupt hai: 'managementData' invalid hai." };
  }
  if (parsed.recycleBin !== undefined && !Array.isArray(parsed.recycleBin)) {
    return { ok: false, error: "Backup corrupt hai: 'recycleBin' invalid hai." };
  }
  return { ok: true };
}

async function verifyErpBackupChecksum(parsed) {
  if (!parsed.checksum) {
    return { ok: true, legacy: true };
  }
  const corePayload = {
    schema: parsed.schema,
    ...(parsed.schemaVersion !== undefined ? { schemaVersion: parsed.schemaVersion } : {}),
    appVersion: parsed.appVersion,
    exportedAt: parsed.exportedAt,
    company: parsed.company,
    customers: parsed.customers,
    suppliers: parsed.suppliers,
    moduleData: parsed.moduleData,
    managementData: parsed.managementData,
    recycleBin: parsed.recycleBin,
    counters: parsed.counters
  };
  const canonical = JSON.stringify(corePayload);
  if (parsed.checksumType === "FNV1A-64") {
    const expected = computeErpFnvChecksum(canonical);
    return expected === parsed.checksum
      ? { ok: true, legacy: false }
      : { ok: false, error: "Backup file corrupt ya tampered hai (checksum mismatch)! Purana data mehfooz rakha gaya hai." };
  }
  if (parsed.checksumType === "SHA-256" && window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const bytes = new TextEncoder().encode(canonical);
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
      return hex === parsed.checksum
        ? { ok: true, legacy: false }
        : { ok: false, error: "Backup file corrupt ya tampered hai (SHA-256 checksum mismatch)! Purana data mehfooz rakha gaya hai." };
    } catch (e) {
      return { ok: false, error: "Checksum verify nahi ho saka; safety ke liye restore rok diya gaya." };
    }
  }
  return { ok: false, error: "Unsupported checksum algorithm in backup file." };
}

function recordLastBackupDate() {
  try {
    localStorage.setItem(ERP_LAST_BACKUP_KEY, new Date().toISOString());
    localStorage.removeItem(ERP_BACKUP_SNOOZE_KEY);
  } catch (e) {}
  updateSidebarBackupMeta();
  renderBackupReminderBanner();
}

function getDriveSyncStatus() {
  try {
    const raw = localStorage.getItem(ERP_GDRIVE_LAST_STATUS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function setDriveSyncStatus(state, message) {
  try {
    if (!state) {
      localStorage.removeItem(ERP_GDRIVE_LAST_STATUS_KEY);
    } else {
      localStorage.setItem(ERP_GDRIVE_LAST_STATUS_KEY, JSON.stringify({
        state,
        message: message || "",
        at: new Date().toISOString()
      }));
    }
  } catch (e) {}
  updateDriveModalUi();
  updateSidebarBackupMeta();
}

function updateSidebarBackupMeta() {
  const el = $("erpSidebarBackupMeta");
  if (!el) return;
  const driveStatus = getDriveSyncStatus();
  const lastIso = localStorage.getItem(ERP_LAST_BACKUP_KEY);
  let baseText = "● Auto-saved locally (Backup pending)";
  if (lastIso) {
    const diffDays = Math.max(0, Math.floor((Date.now() - new Date(lastIso).getTime()) / 86400000));
    baseText = diffDays === 0 ? "● Backed up today" : `● Last backup: ${diffDays}d ago`;
  }
  if (driveStatus && (driveStatus.state === "error" || driveStatus.state === "expired")) {
    el.textContent = `⚠ Drive ${driveStatus.state === "expired" ? "expired" : "sync failed"} • ${baseText.replace(/^●\s*/, "")}`;
    el.style.color = "#dc2626";
  } else {
    el.textContent = baseText;
    el.style.color = "";
  }
}

function dismissBackupReminderBanner() {
  try {
    localStorage.setItem(ERP_BACKUP_SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
  } catch (e) {}
  const banner = $("erpBackupReminderBanner");
  if (banner) banner.classList.add("hidden");
}

function renderBackupReminderBanner() {
  const banner = $("erpBackupReminderBanner");
  if (!banner) return;
  const snoozeUntil = Number(localStorage.getItem(ERP_BACKUP_SNOOZE_KEY) || 0);
  if (snoozeUntil > Date.now()) {
    banner.classList.add("hidden");
    return;
  }

  const lastIso = localStorage.getItem(ERP_LAST_BACKUP_KEY);
  let msg = "";
  if (lastIso) {
    const ts = new Date(lastIso).getTime();
    if (!Number.isNaN(ts)) {
      const days = Math.floor((Date.now() - ts) / 86400000);
      if (days >= 3) {
        msg = `Aapne ${days} din se backup nahi liya — Backup Now`;
      }
    }
  } else {
    const hasSavedData = !!localStorage.getItem(APP_CONFIG.storageKey) || (managementData.docHistory && managementData.docHistory.length > 0);
    if (hasSavedData) {
      msg = "Aapne abhi tak backup nahi liya — Backup Now";
    }
  }

  if (!msg) {
    banner.classList.add("hidden");
    return;
  }

  banner.innerHTML = `
    <div class="erp-backup-banner-msg">
      <span style="font-size:18px;">⚠️</span>
      <span>${safeText(msg)}</span>
    </div>
    <div class="erp-backup-banner-actions">
      <button type="button" class="erp-backup-banner-btn" onclick="exportErpBackupJson()">💾 Backup Now</button>
      <button type="button" class="erp-backup-banner-btn secondary" onclick="openGoogleDriveSyncModal()">☁️ Google Drive Sync</button>
      <button type="button" class="erp-backup-banner-close" title="Remind me tomorrow" onclick="dismissBackupReminderBanner()">✕</button>
    </div>
  `;
  banner.classList.remove("hidden");
}

async function restoreErpBackupPayload(parsed) {
  const structCheck = validateErpBackupStructure(parsed);
  if (!structCheck.ok) {
    showErpToast(structCheck.error, "danger");
    return false;
  }
  const checksumCheck = await verifyErpBackupChecksum(parsed);
  if (!checksumCheck.ok) {
    showErpToast(checksumCheck.error, "danger");
    return false;
  }
  if (checksumCheck.legacy) {
    const proceed = confirm("Ye purane format (V1) ki backup file hai jis mein checksum nahi hai. Kya aap phir bhi restore karna chahte hain?");
    if (!proceed) return false;
  }
  applyParsedState(parsed);
  writeStorageState(true);
  refreshActiveModuleUi();
  recordLastBackupDate();
  showErpToast("Backup verified & restored successfully!", "success");
  return true;
}

async function exportErpBackupJson() {
  try {
    const payload = await buildErpBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `erp-suite-backup-${getTodayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    recordLastBackupDate();
    showErpToast("Verified backup JSON exported successfully!", "success");
  } catch (err) {
    console.error("Backup export error:", err);
    showErpToast("Could not export backup JSON.", "danger");
  }
}

function importErpBackupJson(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      await restoreErpBackupPayload(parsed);
    } catch (err) {
      showErpToast("Could not read backup JSON file (invalid JSON syntax).", "danger");
    } finally {
      input.value = "";
    }
  };
  reader.readAsText(file);
}

// =====================================
// ONE-CLICK CSV / EXCEL EXPORT HELPERS
// =====================================
function downloadErpCsv(filename, headers, rows) {
  const escapeCell = val => {
    const str = String(val === null || val === undefined ? "" : val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(",")];
  (rows || []).forEach(row => {
    lines.push(row.map(escapeCell).join(","));
  });
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showErpToast(`CSV exported: ${filename}`, "success");
}

function exportInventoryCsv() {
  const items = Array.isArray(managementData.inventory) ? managementData.inventory : [];
  const headers = ["SKU", "Product Name", "Category", "Unit", "Current Qty", "Reorder Level", "Cost Price (Rs.)", "Selling Price (Rs.)", "Warehouse", "Stock Valuation (Rs.)"];
  const rows = items.map(it => {
    const qty = Number(it.qty || 0);
    const cost = Number(it.costPrice || 0);
    return [it.sku || "", it.name || "", it.category || "", it.unit || "", qty, Number(it.reorderLevel || 0), cost, Number(it.sellPrice || 0), it.warehouse || "", (qty * cost).toFixed(2)];
  });
  downloadErpCsv(`erp-inventory-${getTodayIso()}.csv`, headers, rows);
}

function exportHrCsv() {
  const emps = Array.isArray(managementData.hrEmployees) ? managementData.hrEmployees : [];
  const leaves = Array.isArray(managementData.hrLeaves) ? managementData.hrLeaves : [];
  const headers = ["Employee ID", "Name", "Designation", "Department", "Basic Salary", "House Rent", "Conveyance", "Medical", "OT Rate/Hr", "OT Hours", "OT Pay", "Unpaid Leave Days", "Est. Net Pay", "Status"];
  const rows = emps.map(emp => {
    const empLeaves = leaves.filter(l => l.empId === emp.id && l.status !== "Rejected");
    const otHours = empLeaves.filter(l => l.type === "Overtime").reduce((s, l) => s + Number(l.hours || 0), 0);
    const unpaidDays = empLeaves.filter(l => l.type === "Unpaid Leave").reduce((s, l) => s + Number(l.days || 0), 0);
    const basic = Number(emp.basic || 0);
    const allow = Number(emp.hra || 0) + Number(emp.conveyance || 0) + Number(emp.medical || 0) + Number(emp.special || 0);
    const otPay = otHours * Number(emp.otRate || 0);
    const deduct = unpaidDays * (basic / 30);
    const netPay = Math.max(0, basic + allow + otPay - deduct);
    return [emp.empId || "", emp.name || "", emp.designation || "", emp.dept || "", basic, Number(emp.hra || 0), Number(emp.conveyance || 0), Number(emp.medical || 0), Number(emp.otRate || 0), otHours, otPay.toFixed(2), unpaidDays, netPay.toFixed(2), emp.status || "Active"];
  });
  downloadErpCsv(`erp-hr-payroll-${getTodayIso()}.csv`, headers, rows);
}

function exportArchiveCsv() {
  const hist = Array.isArray(managementData.docHistory) ? managementData.docHistory : [];
  const q = ($("arcSearch") ? $("arcSearch").value : "").trim().toLowerCase();
  const modFilter = ($("arcModuleFilter") ? $("arcModuleFilter").value : "all") || "all";
  const fromDate = $("arcFromDate") ? $("arcFromDate").value : "";
  const toDate = $("arcToDate") ? $("arcToDate").value : "";
  const filtered = hist.filter(d => {
    if (modFilter !== "all" && d.module !== modFilter) return false;
    if (fromDate && d.date && d.date < fromDate) return false;
    if (toDate && d.date && d.date > toDate) return false;
    if (!q) return true;
    const hay = `${d.number || ""} ${d.party || ""} ${d.module || ""} ${d.itemsSummary || ""} ${d.status || ""}`.toLowerCase();
    return hay.includes(q);
  });
  const headers = ["Document #", "Module", "Date", "Party / Customer", "Items Summary", "Total (Rs.)", "Status"];
  const rows = filtered.map(d => [d.number || "", d.module || "", d.date || "", d.party || "", d.itemsSummary || "", Number(d.total || 0).toFixed(2), d.status || "SAVED"]);
  downloadErpCsv(`erp-documents-${getTodayIso()}.csv`, headers, rows);
}

function exportAccountsCsv() {
  const rowsData = Array.isArray(managementData.accounts) ? managementData.accounts : [];
  const headers = ["Date", "Type", "Party Type", "Party Name", "Method", "Reference #", "Amount (Rs.)", "Notes"];
  const rows = rowsData.map(r => [r.date || "", r.type || "", r.partyType || "", r.partyName || "", r.method || "", r.refNo || "", Number(r.amount || 0).toFixed(2), r.notes || ""]);
  downloadErpCsv(`erp-accounts-ledger-${getTodayIso()}.csv`, headers, rows);
}

function exportCrmCsv() {
  const leads = Array.isArray(managementData.crmLeads) ? managementData.crmLeads : [];
  const headers = ["Client Name", "Phone", "Email", "City", "Deal Title", "Est. Value (Rs.)", "Stage", "Follow-Up Date", "Notes"];
  const rows = leads.map(l => [l.name || "", l.phone || "", l.email || "", l.city || "", l.dealTitle || "", Number(l.value || 0).toFixed(2), l.stage || "", l.followUpDate || "", l.notes || ""]);
  downloadErpCsv(`erp-crm-leads-${getTodayIso()}.csv`, headers, rows);
}

function exportReportsCsv() {
  const range = ($("repRangeSelect") && $("repRangeSelect").value) || "1Y";
  const series = computeErpFinancialSeries(range);
  const headers = ["Period", "Income (Rs.)", "Expenses (Rs.)", "Net Profit / Loss (Rs.)", "Margin %"];
  const rows = (series.buckets || []).map(b => {
    const margin = b.revenue > 0 ? ((b.profit / b.revenue) * 100).toFixed(1) : "0.0";
    return [b.label || "", Number(b.revenue || 0).toFixed(2), Number(b.expense || 0).toFixed(2), Number(b.profit || 0).toFixed(2), margin + "%"];
  });
  downloadErpCsv(`erp-financial-report-${range}-${getTodayIso()}.csv`, headers, rows);
}

// =====================================
// FREE GOOGLE DRIVE CLOUD SYNC (appDataFolder)
// =====================================
function updateDriveModalUi() {
  const statusBox = $("erpDriveStatusBox");
  const connLabel = $("erpDriveConnLabel");
  const detailEl = $("erpDriveStatusDetail");
  const syncLabel = $("erpDriveLastSyncLabel");
  const discBtn = $("erpDriveDisconnectBtn");
  const uploadBtn = $("erpDriveUploadBtn");
  const restoreBtn = $("erpDriveRestoreBtn");
  const dashBtn = $("dashDriveSyncBtn");
  const lastSync = localStorage.getItem(ERP_GDRIVE_LAST_SYNC_KEY);
  const status = getDriveSyncStatus();
  const connected = !!erpDriveAccessToken;
  const hasError = status && (status.state === "error" || status.state === "expired");

  if (statusBox) {
    statusBox.className = "erp-drive-status" + (erpDriveSyncInProgress ? " syncing" : hasError ? " error" : connected ? " connected" : "");
  }
  if (connLabel) {
    if (erpDriveSyncInProgress) {
      connLabel.textContent = "Syncing with Google Drive...";
    } else if (status && status.state === "expired" && !connected) {
      connLabel.textContent = "Session Expired — Reconnect";
    } else if (status && status.state === "error") {
      connLabel.textContent = connected ? "Connected (Last Sync Failed)" : "Sync Failed";
    } else {
      connLabel.textContent = connected ? "Connected (Ready to Sync)" : "Not Connected";
    }
  }
  if (detailEl) {
    if (hasError && status.message && !erpDriveSyncInProgress) {
      const when = status.at ? ` (${new Date(status.at).toLocaleTimeString()})` : "";
      detailEl.textContent = `${status.message}${when}`;
      detailEl.classList.remove("hidden");
    } else {
      detailEl.textContent = "";
      detailEl.classList.add("hidden");
    }
  }
  if (syncLabel) syncLabel.textContent = lastSync ? ("Last sync: " + new Date(lastSync).toLocaleString()) : "Last sync: Never";
  if (discBtn) discBtn.classList.toggle("hidden", !connected);
  if (uploadBtn) uploadBtn.disabled = erpDriveSyncInProgress;
  if (restoreBtn) restoreBtn.disabled = erpDriveSyncInProgress;
  if (dashBtn) {
    if (hasError) {
      dashBtn.textContent = "⚠️ Drive Sync Failed";
    } else {
      dashBtn.textContent = connected ? "☁️ Drive Connected" : "☁️ Connect Google Drive";
    }
  }
}

function openGoogleDriveSyncModal() {
  const modal = $("erpDriveModal");
  if (!modal) return;
  const clientInput = $("erpDriveClientId");
  if (clientInput && !clientInput.value) {
    clientInput.value = localStorage.getItem(ERP_GDRIVE_CLIENT_KEY) || "";
  }
  updateDriveModalUi();
  modal.classList.add("open");
}

function loadGoogleIdentityScript() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) {
    return Promise.resolve();
  }
  if (erpDriveGisPromise) return erpDriveGisPromise;
  erpDriveGisPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      erpDriveGisPromise = null;
      reject(new Error("Google Identity Services load nahi ho saka. Internet connection check karein."));
    };
    document.head.appendChild(script);
  });
  return erpDriveGisPromise;
}

async function encryptBackupForCloud(plainText, passphrase) {
  if (!passphrase || !window.crypto || !window.crypto.subtle) return plainText;
  const enc = new TextEncoder();
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await window.crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await window.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );
  const cipherBuf = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plainText));
  const toB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  return JSON.stringify({
    erpEncrypted: true,
    alg: "AES-GCM-256",
    salt: toB64(salt),
    iv: toB64(iv),
    ciphertext: toB64(cipherBuf)
  });
}

async function decryptBackupFromCloud(rawText, passphrase) {
  const obj = JSON.parse(rawText);
  if (!obj || !obj.erpEncrypted) return obj;
  const pass = passphrase || prompt("Ye cloud backup encrypted hai. Decrypt karne ke liye passphrase darj karein:");
  if (!pass) throw new Error("Decryption passphrase required.");
  if (!window.crypto || !window.crypto.subtle) throw new Error("Web Crypto API is required for decryption (use HTTPS).");
  const fromB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
  const key = await window.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: fromB64(obj.salt), iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const plainBuf = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(obj.iv) }, key, fromB64(obj.ciphertext));
  return JSON.parse(new TextDecoder().decode(plainBuf));
}

async function connectGoogleDrive() {
  if (!navigator.onLine) {
    showErpToast("Google Drive connect karne ke liye internet connection zaroori hai.", "warn");
    return;
  }
  const clientInput = $("erpDriveClientId");
  const clientId = (clientInput ? clientInput.value : localStorage.getItem(ERP_GDRIVE_CLIENT_KEY) || "").trim();
  if (!clientId) {
    showErpToast("Pehle apna Google OAuth Web Client ID darj karein.", "warn");
    if (clientInput) clientInput.focus();
    return;
  }
  try {
    localStorage.setItem(ERP_GDRIVE_CLIENT_KEY, clientId);
    await loadGoogleIdentityScript();
    erpDriveTokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/drive.appdata",
      callback: resp => {
        if (resp && resp.access_token) {
          erpDriveAccessToken = resp.access_token;
          setDriveSyncStatus("connected", "");
          showErpToast("Google Drive connected! Ab aap Backup to Drive kar sakte hain.", "success");
        } else {
          const reason = (resp && (resp.error_description || resp.error)) || "Google Drive authorization cancel ya fail ho gayi.";
          setDriveSyncStatus("error", reason);
          showErpToast(reason, "danger");
        }
      },
      error_callback: err => {
        const reason = (err && (err.message || err.type)) || "Google Drive OAuth popup block ya fail ho gaya.";
        setDriveSyncStatus("error", reason);
        showErpToast(reason, "danger");
      }
    });
    erpDriveTokenClient.requestAccessToken({ prompt: erpDriveAccessToken ? "" : "consent" });
  } catch (err) {
    setDriveSyncStatus("error", err.message || "Google Drive connect nahi ho saka.");
    showErpToast(err.message || "Google Drive connect nahi ho saka.", "danger");
  }
}

function throwDriveHttpError(res, actionLabel) {
  if (res.status === 401 || res.status === 403) {
    erpDriveAccessToken = "";
    const msg = `Google Drive session/token expire ho gaya ya permission nahi hai (${res.status}). Dubara Connect karein.`;
    setDriveSyncStatus("expired", msg);
    throw new Error(msg);
  }
  throw new Error(`${actionLabel} (${res.status}).`);
}

async function findDriveAppDataBackupFile() {
  const q = encodeURIComponent(`name='${ERP_GDRIVE_BACKUP_FILENAME}' and trashed=false`);
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)`, {
    headers: { Authorization: `Bearer ${erpDriveAccessToken}` }
  });
  if (!res.ok) throwDriveHttpError(res, "Google Drive file list fetch failed");
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length ? data.files[0] : null;
}

async function syncBackupToGoogleDrive() {
  if (erpDriveSyncInProgress) return;
  if (!navigator.onLine) {
    const msg = "Offline hain — Drive backup sync nahi hua.";
    setDriveSyncStatus("error", msg);
    showErpToast(msg, "warn");
    return;
  }
  if (!erpDriveAccessToken) {
    showErpToast("Pehle 'Connect Google Drive' par click karein.", "warn");
    return;
  }
  erpDriveSyncInProgress = true;
  updateDriveModalUi();
  try {
    const payload = await buildErpBackupPayload();
    const pass = $("erpDrivePassphrase") ? $("erpDrivePassphrase").value.trim() : "";
    const bodyText = await encryptBackupForCloud(JSON.stringify(payload), pass);
    const existing = await findDriveAppDataBackupFile();

    const metadata = existing ? { name: ERP_GDRIVE_BACKUP_FILENAME } : { name: ERP_GDRIVE_BACKUP_FILENAME, parents: ["appDataFolder"] };
    const boundary = "erp_drive_boundary_" + Date.now();
    const multipartBody =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify(metadata) +
      `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
      bodyText +
      `\r\n--${boundary}--`;

    const uploadUrl = existing
      ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart`
      : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";

    const res = await fetch(uploadUrl, {
      method: existing ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${erpDriveAccessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });
    if (!res.ok) throwDriveHttpError(res, "Drive upload failed");

    localStorage.setItem(ERP_GDRIVE_LAST_SYNC_KEY, new Date().toISOString());
    setDriveSyncStatus("success", "");
    recordLastBackupDate();
    showErpToast(pass ? "Encrypted backup Google Drive par sync ho gaya!" : "Backup Google Drive (appDataFolder) par sync ho gaya!", "success");
  } catch (err) {
    console.error("Google Drive sync error:", err);
    const cur = getDriveSyncStatus();
    if (!cur || cur.state !== "expired") {
      setDriveSyncStatus("error", err.message || "Google Drive upload fail ho gaya.");
    }
    showErpToast(err.message || "Google Drive upload fail ho gaya.", "danger");
  } finally {
    erpDriveSyncInProgress = false;
    updateDriveModalUi();
  }
}

async function restoreBackupFromGoogleDrive() {
  if (erpDriveSyncInProgress) return;
  if (!navigator.onLine) {
    const msg = "Offline hain — Drive se restore nahi ho sakta.";
    setDriveSyncStatus("error", msg);
    showErpToast(msg, "warn");
    return;
  }
  if (!erpDriveAccessToken) {
    showErpToast("Pehle 'Connect Google Drive' par click karein.", "warn");
    return;
  }
  erpDriveSyncInProgress = true;
  updateDriveModalUi();
  try {
    const existing = await findDriveAppDataBackupFile();
    if (!existing) {
      showErpToast("Google Drive appDataFolder mein koi ERP backup nahi mila.", "warn");
      return;
    }
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`, {
      headers: { Authorization: `Bearer ${erpDriveAccessToken}` }
    });
    if (!res.ok) throwDriveHttpError(res, "Drive download failed");
    const rawText = await res.text();
    const pass = $("erpDrivePassphrase") ? $("erpDrivePassphrase").value.trim() : "";
    const parsed = await decryptBackupFromCloud(rawText, pass);
    await restoreErpBackupPayload(parsed);
    setDriveSyncStatus("success", "");
  } catch (err) {
    console.error("Google Drive restore error:", err);
    const cur = getDriveSyncStatus();
    if (!cur || cur.state !== "expired") {
      setDriveSyncStatus("error", err.message || "Google Drive se restore nahi ho saka.");
    }
    showErpToast(err.message || "Google Drive se restore nahi ho saka (passphrase check karein).", "danger");
  } finally {
    erpDriveSyncInProgress = false;
    updateDriveModalUi();
  }
}

function disconnectGoogleDrive() {
  if (erpDriveAccessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
    try { window.google.accounts.oauth2.revoke(erpDriveAccessToken, () => {}); } catch (e) {}
  }
  erpDriveAccessToken = "";
  setDriveSyncStatus("", "");
  showErpToast("Google Drive disconnected.", "info");
}

let activeDashRange = "3M";

function collectErpLedgerEvents() {
  const events = [];
  const seenKeys = new Set();
  const today = getTodayIso();

  (managementData.accounts || []).forEach(r => {
    const amt = Number(r.amount || 0);
    const date = (r.date || today).slice(0, 10);
    if (r.refNo) seenKeys.add(String(r.refNo).trim().toLowerCase());
    if (r.type === "receipt") {
      events.push({ date, kind: "revenue", amount: amt, source: "Account Receipt", label: r.partyName || r.refNo || "Receipt" });
    } else if (r.type === "expense" || r.type === "payment") {
      events.push({ date, kind: "expense", amount: amt, source: r.type === "payment" ? "Supplier Payment" : "Expense", label: r.partyName || r.refNo || "Expense" });
    }
  });

  (managementData.docHistory || []).forEach(d => {
    const mod = d.module;
    const numKey = String(d.number || "").trim().toLowerCase();
    const date = (d.date || today).slice(0, 10);
    const amt = Number(d.total || 0);
    if ((mod === "invoice" || mod === "fbr" || mod === "receipt") && (!numKey || !seenKeys.has(numKey))) {
      if (numKey) seenKeys.add(numKey);
      events.push({ date, kind: "revenue", amount: amt, source: mod.toUpperCase(), label: `${d.number} (${d.party || "Customer"})` });
    } else if ((mod === "expense" || mod === "salary") && (!numKey || !seenKeys.has(numKey))) {
      if (numKey) seenKeys.add(numKey);
      events.push({ date, kind: "expense", amount: amt, source: mod === "salary" ? "Payroll" : "Expense Voucher", label: `${d.number} (${d.party || "Staff"})` });
    }
  });

  if (moduleData.invoice) {
    const numKey = String(moduleData.invoice.number || "").trim().toLowerCase();
    const invTotal = calcDocGrandTotal(moduleData.invoice);
    if (invTotal > 0 && (!numKey || !seenKeys.has(numKey))) {
      events.push({
        date: (moduleData.invoice.date || today).slice(0, 10),
        kind: "revenue",
        amount: invTotal,
        source: "Active Invoice",
        label: moduleData.invoice.number || "Invoice"
      });
    }
  }
  if (moduleData.expense) {
    const numKey = String(moduleData.expense.number || "").trim().toLowerCase();
    const expTotal = calcDocGrandTotal(moduleData.expense);
    if (expTotal > 0 && (!numKey || !seenKeys.has(numKey))) {
      events.push({
        date: (moduleData.expense.date || today).slice(0, 10),
        kind: "expense",
        amount: expTotal,
        source: "Active Expense",
        label: moduleData.expense.number || "Expense"
      });
    }
  }
  return events;
}

function getDateCutoffForRange(rangeKey) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (rangeKey === "7D") { d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); }
  if (rangeKey === "30D") { d.setDate(d.getDate() - 29); return d.toISOString().slice(0, 10); }
  if (rangeKey === "THIS_MONTH") return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  if (rangeKey === "3M") { d.setMonth(d.getMonth() - 2); d.setDate(1); return d.toISOString().slice(0, 10); }
  if (rangeKey === "6M") { d.setMonth(d.getMonth() - 5); d.setDate(1); return d.toISOString().slice(0, 10); }
  if (rangeKey === "1Y") { d.setMonth(d.getMonth() - 11); d.setDate(1); return d.toISOString().slice(0, 10); }
  return "1970-01-01";
}

function computeErpFinancialSeries(rangeKey = "3M") {
  const events = collectErpLedgerEvents();
  const now = new Date();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const buckets = [];

  if (rangeKey === "7D") {
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = dt.toISOString().slice(0, 10);
      buckets.push({ key: iso, label: dt.toLocaleDateString("en-PK", { weekday: "short" }), match: d => d === iso, revenue: 0, expense: 0, profit: 0 });
    }
  } else if (rangeKey === "30D" || rangeKey === "THIS_MONTH") {
    const count = 5;
    const span = rangeKey === "30D" ? 30 : now.getDate();
    const step = Math.max(1, Math.ceil(span / count));
    for (let i = count - 1; i >= 0; i--) {
      const endDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i * step);
      const startDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (i + 1) * step + 1);
      const sIso = startDt.toISOString().slice(0, 10);
      const eIso = endDt.toISOString().slice(0, 10);
      buckets.push({ key: `${sIso}_${eIso}`, label: `${endDt.getDate()} ${monthNames[endDt.getMonth()]}`, match: d => d >= sIso && d <= eIso, revenue: 0, expense: 0, profit: 0 });
    }
  } else {
    const months = rangeKey === "3M" ? 3 : rangeKey === "6M" ? 6 : 12;
    for (let i = months - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const pref = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({ key: pref, label: `${monthNames[dt.getMonth()]}${months === 12 ? "" : " " + String(dt.getFullYear()).slice(2)}`, match: d => d.startsWith(pref), revenue: 0, expense: 0, profit: 0 });
    }
  }

  events.forEach(ev => {
    buckets.forEach(b => {
      if (b.match(ev.date)) {
        if (ev.kind === "revenue") b.revenue += ev.amount;
        else if (ev.kind === "expense") b.expense += ev.amount;
      }
    });
  });

  let totalRevenue = 0;
  let totalExpense = 0;
  buckets.forEach(b => {
    b.profit = b.revenue - b.expense;
    totalRevenue += b.revenue;
    totalExpense += b.expense;
  });

  return {
    buckets,
    totalRevenue,
    totalExpense,
    netProfit: totalRevenue - totalExpense
  };
}

function buildMiniSparklineSvg(values, strokeColor, fillColor) {
  const pts = values.length >= 2 ? values : [0, values[0] || 0];
  const max = Math.max(1, ...pts);
  const min = Math.min(0, ...pts);
  const span = Math.max(1, max - min);
  const w = 88, h = 28;
  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * w;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
  const lineD = coords.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const areaD = `${lineD} L${w},${h} L0,${h} Z`;
  return `<svg viewBox="0 0 ${w} ${h}" class="dash-spark-svg" preserveAspectRatio="none">
    <path d="${areaD}" fill="${fillColor}" opacity="0.22"></path>
    <path d="${lineD}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
  </svg>`;
}

function buildFinancialSvgChart(series) {
  const buckets = series.buckets;
  const W = 560, H = 205;
  const padL = 48, padR = 16, padT = 16, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const allVals = buckets.flatMap(b => [b.revenue, b.expense, Math.max(0, b.profit)]);
  const maxVal = Math.max(1000, ...allVals);
  const niceMax = Math.ceil(maxVal / 1000) * 1000;

  const fmtShort = v => {
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (v >= 1000) return Math.round(v / 1000) + "K";
    return String(Math.round(v));
  };

  const getPoints = key => buckets.map((b, i) => {
    const x = padL + (buckets.length === 1 ? plotW / 2 : (i / (buckets.length - 1)) * plotW);
    const val = Math.max(0, Number(b[key]) || 0);
    const y = padT + plotH - (val / niceMax) * plotH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val, label: b.label, bucket: b };
  });

  const revPts = getPoints("revenue");
  const expPts = getPoints("expense");
  const profPts = getPoints("profit");

  const toLine = pts => pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const toArea = pts => `${toLine(pts)} L${pts[pts.length - 1].x},${padT + plotH} L${pts[0].x},${padT + plotH} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const y = (padT + plotH - f * plotH).toFixed(1);
    const val = fmtShort(niceMax * f);
    return `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="3,3" />
      <text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="#94a3b8" font-size="10">${val}</text>
    `;
  }).join("");

  const xLabels = revPts.map(p => `<text x="${p.x}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="10">${safeText(p.label)}</text>`).join("");

  const dots = [
    ...revPts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3.6" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5"><title>${safeText(p.label)} Revenue: Rs. ${money(p.val)}</title></circle>`),
    ...expPts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3.6" fill="#f59e0b" stroke="#0f172a" stroke-width="1.5"><title>${safeText(p.label)} Expenses: Rs. ${money(p.val)}</title></circle>`),
    ...profPts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3.6" fill="#34d399" stroke="#0f172a" stroke-width="1.5"><title>${safeText(p.label)} Profit: Rs. ${money(p.bucket.profit)}</title></circle>`)
  ].join("");

  return `
    <svg viewBox="0 0 ${W} ${H}" class="dash-chart-svg" role="img" aria-label="Financial Analytics Chart">
      <defs>
        <linearGradient id="erpRevGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
        </linearGradient>
        <linearGradient id="erpProfGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#34d399" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${toArea(revPts)}" fill="url(#erpRevGrad)" />
      <path d="${toArea(profPts)}" fill="url(#erpProfGrad)" />
      <path d="${toLine(revPts)}" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${toLine(expPts)}" fill="none" stroke="#f59e0b" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${toLine(profPts)}" fill="none" stroke="#34d399" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
      ${xLabels}
    </svg>
  `;
}

function renderExecutiveDashboard() {
  renderBackupReminderBanner();
  if (typeof updateDemoModeButtons === "function") updateDemoModeButtons();
  const grid = $("execKpiGrid");
  if (!grid) return;

  if (companyState && companyState.brandColor) {
    document.documentElement.style.setProperty("--primary", companyState.brandColor);
  }

  const periodSel = $("dashPeriodSelect");
  if (periodSel && !periodSel.dataset.bound) {
    periodSel.dataset.bound = "1";
    periodSel.value = activeDashRange;
    periodSel.addEventListener("change", () => {
      activeDashRange = periodSel.value || "3M";
      renderExecutiveDashboard();
    });
  }

  const welcomeEl = $("dashWelcomeTitle");
  if (welcomeEl) {
    welcomeEl.textContent = companyState && companyState.name
      ? `Welcome Back, ${companyState.name}!`
      : "Welcome Back, Admin!";
  }
  if ($("dashCompanyLabel")) {
    $("dashCompanyLabel").textContent = companyState && companyState.name
      ? `${companyState.name} · Grow your business with smart offline tools.`
      : "Grow your business with smart offline management tools.";
  }

  const series = computeErpFinancialSeries(activeDashRange);
  const monthSeries = computeErpFinancialSeries("3M");
  const prevBucket = monthSeries.buckets[monthSeries.buckets.length - 2] || { revenue: 0 };
  const currBucket = monthSeries.buckets[monthSeries.buckets.length - 1] || { revenue: 0 };
  let growthPct = 0;
  let growthLabel = "Live";
  if (prevBucket.revenue > 0) {
    growthPct = Math.round(((currBucket.revenue - prevBucket.revenue) / prevBucket.revenue) * 1000) / 10;
    growthLabel = (growthPct >= 0 ? "+" : "") + growthPct + "%";
  } else if (currBucket.revenue > 0) {
    growthLabel = "+100%";
  } else {
    growthLabel = "0.0%";
  }
  if ($("dashGrowthPct")) $("dashGrowthPct").textContent = growthLabel;
  if ($("dashGrowthBars")) {
    const revVals = monthSeries.buckets.map(b => b.revenue);
    const maxR = Math.max(1, ...revVals);
    $("dashGrowthBars").innerHTML = revVals.concat(currBucket.revenue).slice(-6).map(v => {
      const h = Math.max(18, Math.round((v / maxR) * 100));
      return `<span style="height:${h}%"></span>`;
    }).join("");
  }

  const hist = Array.isArray(managementData.docHistory) ? managementData.docHistory : [];
  const invoiceDocs = hist.filter(d => d.module === "invoice" || d.module === "fbr");
  const invoiceCount = invoiceDocs.length + (moduleData.invoice && moduleData.invoice.number && !invoiceDocs.some(d => d.number === moduleData.invoice.number) ? 1 : 0);
  const lowStockCount = (managementData.inventory || []).filter(i => Number(i.qty || 0) <= Number(i.reorderLevel || 0)).length;
  const totalCustomers = (customers || []).length + (managementData.crmLeads || []).length;

  const revSpark = series.buckets.map(b => b.revenue);
  const profSpark = series.buckets.map(b => Math.max(0, b.profit));
  const expSpark = series.buckets.map(b => b.expense);

  const cards = [
    {
      label: "Total Revenue",
      value: "PKR " + money(series.totalRevenue),
      sub: activeDashRange === "THIS_MONTH" ? "This Month" : `Period: ${activeDashRange}`,
      trendClass: "up",
      color: "#059669",
      icon: "💵",
      iconBg: "#dcfce7",
      spark: buildMiniSparklineSvg(revSpark, "#10b981", "#10b981"),
      href: "accounts.html"
    },
    {
      label: "Net Profit",
      value: (series.netProfit < 0 ? "-PKR " : "PKR ") + money(Math.abs(series.netProfit)),
      sub: series.totalRevenue > 0 ? `${Math.round((series.netProfit / series.totalRevenue) * 100)}% Margin` : "Live Calculation",
      trendClass: series.netProfit >= 0 ? "up" : "down",
      color: "#2563eb",
      icon: "💼",
      iconBg: "#dbeafe",
      spark: buildMiniSparklineSvg(profSpark, "#3b82f6", "#3b82f6"),
      href: "reports.html"
    },
    {
      label: "Total Invoices",
      value: String(invoiceCount),
      sub: `${hist.length} Total Archived Docs`,
      trendClass: "up",
      color: "#7c3aed",
      icon: "🧾",
      iconBg: "#ede9fe",
      spark: buildMiniSparklineSvg(expSpark.map((_, i) => i + 1 + (invoiceCount > 0 ? 1 : 0)), "#8b5cf6", "#8b5cf6"),
      href: "invoice.html"
    },
    {
      label: "Low Stock Items",
      value: String(lowStockCount),
      sub: lowStockCount > 0 ? "Needs Attention" : "All Stock Healthy",
      trendClass: lowStockCount > 0 ? "warn" : "up",
      color: lowStockCount > 0 ? "#ea580c" : "#059669",
      icon: "📦",
      iconBg: lowStockCount > 0 ? "#ffedd5" : "#dcfce7",
      spark: buildMiniSparklineSvg([Math.max(1, (managementData.inventory || []).length), Math.max(0, lowStockCount)], lowStockCount > 0 ? "#f97316" : "#10b981", lowStockCount > 0 ? "#f97316" : "#10b981"),
      href: "inventory.html#reorder"
    },
    {
      label: "Customers & Leads",
      value: String(totalCustomers),
      sub: `${(customers || []).length} Directory · ${(managementData.crmLeads || []).length} CRM`,
      trendClass: "up",
      color: "#0d9488",
      icon: "👥",
      iconBg: "#ccfbf1",
      spark: buildMiniSparklineSvg([Math.max(1, (customers || []).length), Math.max(1, totalCustomers)], "#14b8a6", "#14b8a6"),
      href: "crm.html"
    }
  ];

  grid.innerHTML = cards.map(c => `
    <a href="${erpPageUrl(c.href)}" class="dash-kpi-v2">
      <div class="dash-kpi-v2-top">
        <div class="dash-kpi-v2-icon" style="background:${c.iconBg};color:${c.color};">${c.icon}</div>
        <div class="dash-kpi-v2-meta">
          <span class="dash-kpi-v2-label">${c.label}</span>
          <strong class="dash-kpi-v2-val">${c.value}</strong>
        </div>
      </div>
      <div class="dash-kpi-v2-foot">
        <span class="dash-kpi-v2-sub ${c.trendClass}">${c.sub}</span>
        ${c.spark}
      </div>
    </a>
  `).join("");

  // Financial Analytics Chart & Range Tabs
  const chartBox = $("dashFinancialChart");
  if (chartBox) chartBox.innerHTML = buildFinancialSvgChart(series);
  if ($("dashTotalRev")) $("dashTotalRev").textContent = "PKR " + money(series.totalRevenue);
  if ($("dashTotalExp")) $("dashTotalExp").textContent = "PKR " + money(series.totalExpense);
  if ($("dashNetProfit")) $("dashNetProfit").textContent = (series.netProfit < 0 ? "-PKR " : "PKR ") + money(Math.abs(series.netProfit));

  document.querySelectorAll("[data-dash-range]").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-dash-range") === activeDashRange);
    if (!btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        activeDashRange = btn.getAttribute("data-dash-range") || "3M";
        if (periodSel) periodSel.value = activeDashRange;
        renderExecutiveDashboard();
      });
    }
  });

  // Module Progress (15 Modules live activity/records)
  const modGrid = $("dashModuleProgress");
  if (modGrid) {
    const countMod = mod => hist.filter(d => d.module === mod).length + (moduleData[mod] && moduleData[mod].number ? 1 : 0);
    const modStats = [
      { icon: "🧾", name: "Invoices", count: countMod("invoice"), color: "#2563eb", href: "invoice.html" },
      { icon: "📄", name: "Quotations", count: countMod("quotation"), color: "#0284c7", href: "quotation.html" },
      { icon: "📊", name: "Inventory", count: (managementData.inventory || []).length, color: "#16a34a", href: "inventory.html" },
      { icon: "📦", name: "Purchase Orders", count: countMod("purchaseOrder"), color: "#d97706", href: "purchase-order.html" },
      { icon: "⚙️", name: "Production", count: (managementData.productionJobs || []).length, color: "#9333ea", href: "production.html" },
      { icon: "🚚", name: "Delivery Challan", count: countMod("deliveryChallan"), color: "#7c3aed", href: "delivery-challan.html" },
      { icon: "👥", name: "CRM Leads", count: (managementData.crmLeads || []).length, color: "#0d9488", href: "crm.html" },
      { icon: "🏛️", name: "FBR Invoices", count: countMod("fbr"), color: "#1d4ed8", href: "fbr-invoice.html" },
      { icon: "💰", name: "Accounts", count: (managementData.accounts || []).length, color: "#ea580c", href: "accounts.html" },
      { icon: "🏦", name: "Cheque Printing", count: countMod("cheque"), color: "#059669", href: "cheque-print.html" },
      { icon: "👔", name: "HR & Salary", count: (managementData.hrEmployees || []).length + countMod("salary"), color: "#6366f1", href: "hr.html" },
      { icon: "📅", name: "Attendance", count: (moduleData.attendance && Array.isArray(moduleData.attendance.staff) ? moduleData.attendance.staff.length : 0), color: "#f59e0b", href: "attendance-sheet.html" },
      { icon: "📑", name: "Expenses", count: countMod("expense"), color: "#dc2626", href: "expense-voucher.html" },
      { icon: "💵", name: "Cash Receipt", count: countMod("receipt"), color: "#0284c7", href: "cash-receipt.html" },
      { icon: "📋", name: "Proforma", count: countMod("proformaInvoice"), color: "#475569", href: "proforma-invoice.html" }
    ];
    const maxMod = Math.max(5, ...modStats.map(m => m.count));
    modGrid.innerHTML = modStats.map(m => {
      const pct = Math.max(8, Math.min(100, Math.round((m.count / maxMod) * 100)));
      return `
        <a href="${erpPageUrl(m.href)}" class="dash-mod-prog-row">
          <span class="dash-mod-prog-name">${m.icon} ${m.name}</span>
          <span class="dash-mod-prog-bar"><i style="width:${pct}%;background:${m.color};"></i></span>
          <strong class="dash-mod-prog-cnt">${m.count}</strong>
        </a>
      `;
    }).join("");
  }

  // Production Overview Donut Chart
  const prodBox = $("dashProductionOverview");
  if (prodBox) {
    const jobs = Array.isArray(managementData.productionJobs) ? managementData.productionJobs : [];
    const totalJobs = jobs.length;
    const completed = jobs.filter(j => j.stage === "Completed").length;
    const queued = jobs.filter(j => j.stage === "Queued").length;
    const inProg = Math.max(0, totalJobs - completed - queued);

    const compPct = totalJobs ? Math.round((completed / totalJobs) * 100) : 0;
    const progPct = totalJobs ? Math.round((inProg / totalJobs) * 100) : 0;
    const pendPct = totalJobs ? Math.max(0, 100 - compPct - progPct) : 0;

    const r = 42;
    const circ = 2 * Math.PI * r;
    const compLen = (compPct / 100) * circ;
    const progLen = (progPct / 100) * circ;
    const pendLen = (pendPct / 100) * circ;

    prodBox.innerHTML = `
      <div class="dash-donut-wrap">
        <svg viewBox="0 0 110 110" class="dash-donut-svg">
          <circle cx="55" cy="55" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="12" />
          ${totalJobs ? `
            <circle cx="55" cy="55" r="${r}" fill="none" stroke="#10b981" stroke-width="12" stroke-dasharray="${compLen} ${circ}" transform="rotate(-90 55 55)" />
            <circle cx="55" cy="55" r="${r}" fill="none" stroke="#3b82f6" stroke-width="12" stroke-dasharray="${progLen} ${circ}" stroke-dashoffset="-${compLen}" transform="rotate(-90 55 55)" />
            <circle cx="55" cy="55" r="${r}" fill="none" stroke="#f59e0b" stroke-width="12" stroke-dasharray="${pendLen} ${circ}" stroke-dashoffset="-${compLen + progLen}" transform="rotate(-90 55 55)" />
          ` : ""}
          <text x="55" y="53" text-anchor="middle" font-size="18" font-weight="800" fill="#0f172a">${compPct}%</text>
          <text x="55" y="67" text-anchor="middle" font-size="9" font-weight="600" fill="#64748b">Completed</text>
        </svg>
        <div class="dash-donut-legend">
          <div><span class="dot green"></span>Completed <strong>${compPct}%</strong></div>
          <div><span class="dot blue"></span>In Progress <strong>${progPct}%</strong></div>
          <div><span class="dot orange"></span>Pending <strong>${pendPct}%</strong></div>
          <div class="dash-total-jobs">🏭 Total Jobs: <strong>${totalJobs}</strong></div>
        </div>
      </div>
    `;
  }

  // Smart Alerts
  const alerts = getSystemAlerts();
  if ($("dashAlertCountPill")) $("dashAlertCountPill").textContent = String(alerts.length);
  const alertsEl = $("dashAlertsPreview");
  if (alertsEl) {
    alertsEl.innerHTML = alerts.length
      ? alerts.slice(0, 4).map(a => `
          <a href="${erpPageUrl(a.href || "index.html")}" class="dash-alert-row level-${a.level || "info"}">
            <div>
              <strong>${safeText(a.title)}</strong>
              <span>${safeText(a.detail)}</span>
            </div>
            <span class="dash-alert-tag">${safeText(a.tag || "View")}</span>
          </a>`).join("")
      : `<div class="dash-empty" style="color:#059669;">✅ All inventory, invoices &amp; HR records look healthy.</div>`;
  }

  // Recent Activity Feed
  const recentEl = $("dashRecentDocs");
  if (recentEl) {
    const acts = [];
    (managementData.activityLog || []).forEach(a => acts.push({ title: a.title, detail: a.detail, time: a.time || a.date || "", href: a.href || "index.html", level: a.level || "info" }));
    if (acts.length < 5) {
      hist.slice(0, 5).forEach(d => {
        if (!acts.some(x => x.title.includes(d.number))) {
          acts.push({
            title: `${d.number || d.module} — ${d.party || "Customer"}`,
            detail: `Rs. ${money(d.total || 0)}`,
            time: d.date || "",
            href: ERP_MODULE_PAGES[d.module] ? `${ERP_MODULE_PAGES[d.module]}?archiveId=${encodeURIComponent(d.id)}` : "archive.html",
            level: "info"
          });
        }
      });
    }
    if (acts.length < 5) {
      (managementData.inventoryLogs || []).slice(0, 3).forEach(l => {
        acts.push({
          title: `Stock ${l.delta >= 0 ? "In" : "Out"}: ${l.itemName}`,
          detail: `${l.delta >= 0 ? "+" : ""}${fmtQty(l.delta)} ${l.unit || ""} • ${l.reason || ""}`,
          time: l.date || "",
          href: "inventory.html",
          level: l.delta >= 0 ? "success" : "warn"
        });
      });
    }
    recentEl.innerHTML = acts.length
      ? acts.slice(0, 5).map(a => `
          <a href="${erpPageUrl(a.href)}" class="dash-activity-row">
            <span class="dash-act-dot ${a.level}"></span>
            <div class="dash-act-text">
              <strong>${safeText(a.title)}</strong>
              <span>${safeText(a.detail)}</span>
            </div>
            <small class="dash-act-time">${safeText(a.time)}</small>
          </a>`).join("")
      : `<div class="dash-empty">Start creating Quotations, Invoices, or Stock records to see live activity here.</div>`;
  }

  // Live Footer Mode & Clock
  const modeEl = $("dashOfflineStatus");
  if (modeEl) {
    modeEl.innerHTML = navigator.onLine
      ? `<strong>Online · Auto-Saved</strong><span>All data saved locally</span>`
      : `<strong>Offline Mode</strong><span>All data saved locally</span>`;
  }
  const clockEl = $("dashLiveClock");
  if (clockEl) {
    const updateClock = () => {
      const now = new Date();
      clockEl.innerHTML = `<strong>${now.toLocaleDateString("en-PK", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</strong><span>${now.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</span>`;
    };
    updateClock();
    if (!clockEl.dataset.bound) {
      clockEl.dataset.bound = "1";
      setInterval(updateClock, 30000);
    }
  }
}

let erpRestoredFromPdf = false;
let erpPendingRestorePromise = null;

async function hydrateFromIndexedDb() {
  if (erpPendingRestorePromise) {
    try { await erpPendingRestorePromise; } catch (e) {}
  }
  const idbData = await idbGet(APP_CONFIG.storageKey);
  if (erpRestoredFromPdf) {
    // Preserve the document just restored from an Editable PDF; only backfill
    // missing directory/management data if needed, then persist the restored state.
    if (idbData && typeof idbData === "object") {
      if (!customers.length && Array.isArray(idbData.customers)) customers = idbData.customers;
      if (!suppliers.length && Array.isArray(idbData.suppliers)) suppliers = idbData.suppliers;
      if (idbData.managementData) {
        if (!managementData.inventory.length && Array.isArray(idbData.managementData.inventory)) managementData.inventory = idbData.managementData.inventory;
        if (!managementData.accounts.length && Array.isArray(idbData.managementData.accounts)) managementData.accounts = idbData.managementData.accounts;
        if (!managementData.crmLeads.length && Array.isArray(idbData.managementData.crmLeads)) managementData.crmLeads = idbData.managementData.crmLeads;
        if (!managementData.docHistory.length && Array.isArray(idbData.managementData.docHistory)) managementData.docHistory = idbData.managementData.docHistory;
      }
      if (typeof populateDropdowns === "function" && $("companyName")) populateDropdowns();
      if (typeof renderDirectory === "function" && $("companyName")) renderDirectory();
      if (typeof updateShellBadges === "function") updateShellBadges();
    }
    writeStorageState(true);
    return;
  }
  if (idbData && typeof idbData === "object") {
    const lsRaw = localStorage.getItem(APP_CONFIG.storageKey);
    let lsUpdated = 0;
    try { lsUpdated = lsRaw ? (JSON.parse(lsRaw).updatedAt || 0) : 0; } catch (e) {}
    if (!lsRaw || (idbData.updatedAt && idbData.updatedAt > lsUpdated)) {
      applyParsedState(idbData);
      refreshActiveModuleUi();
    }
  } else if (localStorage.getItem(APP_CONFIG.storageKey)) {
    writeStorageState(true);
  }
}


// =====================================
// ERP-NATIVE PDF EXPORT + WORD-LIKE RE-EDIT
// Only PDFs generated by this ERP carry the private ERP document marker.
// Upload restores the original editable form fields in their source module.
// =====================================
const ERP_PDF_SCHEMA = "ERP_SUITE_EDITABLE_DOCUMENT_V1";
const ERP_MODULE_PAGES = {
  dashboard: "index.html", quotation: "quotation.html", invoice: "invoice.html",
  fbr: "fbr-invoice.html", purchaseOrder: "purchase-order.html",
  deliveryChallan: "delivery-challan.html", proformaInvoice: "proforma-invoice.html",
  salary: "salary-slip.html", expense: "expense-voucher.html", receipt: "cash-receipt.html",
  cheque: "cheque-print.html", attendance: "attendance-sheet.html", production: "production.html",
  inventory: "inventory.html", accounts: "accounts.html", crm: "crm.html",
  reports: "reports.html", archive: "archive.html", hr: "hr.html"
};
let erpPdfLibPromise = null;
let erpHtml2PdfPromise = null;
let erpPdfImportObjectUrl = null;
function loadErpPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (!erpPdfLibPromise) erpPdfLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
    s.integrity = "sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI";
    s.crossOrigin = "anonymous";
    s.onload = () => {
      if (window.PDFLib) resolve(window.PDFLib);
      else { erpPdfLibPromise = null; reject(new Error("PDF library load nahi hui.")); }
    };
    s.onerror = () => { erpPdfLibPromise = null; reject(new Error("PDF library load nahi ho saki. Internet connection check karein.")); };
    document.head.appendChild(s);
  });
  return erpPdfLibPromise;
}
function loadErpHtml2Pdf() {
  if (window.html2pdf) return Promise.resolve(window.html2pdf);
  if (!erpHtml2PdfPromise) erpHtml2PdfPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    s.integrity = "sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc";
    s.crossOrigin = "anonymous";
    s.onload = () => {
      if (window.html2pdf) resolve(window.html2pdf);
      else { erpHtml2PdfPromise = null; reject(new Error("PDF export library load nahi hui.")); }
    };
    s.onerror = () => { erpHtml2PdfPromise = null; reject(new Error("PDF export library load nahi ho saki. Internet connection check karein.")); };
    document.head.appendChild(s);
  });
  return erpHtml2PdfPromise;
}
function getErpEditableSnapshot() {
  // Capture module state first so repeating line-items (which use data-i/data-key)
  // are included even though those generated controls do not have unique IDs.
  if (typeof syncStateFromInputs === "function" && document.getElementById("companyName")) syncStateFromInputs();
  const clone = value => value == null ? null : JSON.parse(JSON.stringify(value));
  const fields = Array.from(document.querySelectorAll("input[id],select[id],textarea[id]"))
    .filter(el => !["file", "password", "button", "submit", "reset"].includes((el.type || "").toLowerCase()))
    .map(el => ({ id: el.id, tag: el.tagName.toLowerCase(), type: el.type || "", value: el.value,
      checked: el.type === "checkbox" || el.type === "radio" ? !!el.checked : undefined }))
    .filter(x => x.id);
  const snapshot = { schema: ERP_PDF_SCHEMA, module: currentModule, createdAt: new Date().toISOString(), fields,
    moduleRecord: typeof moduleData !== "undefined" ? clone(moduleData[currentModule]) : null,
    company: typeof companyState !== "undefined" ? clone(companyState) : null };
  if (currentModule === "production" && typeof getActiveProductionJob === "function") {
    try { snapshot.productionJob = clone(getActiveProductionJob()); } catch (e) {}
  }
  return snapshot;
}
function validateErpPdfSnapshot(data) {
  if (!data || typeof data !== "object") return null;
  if (data.schema !== ERP_PDF_SCHEMA || !ERP_MODULE_PAGES[data.module] || !Array.isArray(data.fields)) return null;
  if (data.fields.length > 2500 || data.fields.some(f => !f || typeof f.id !== "string" || typeof f.value !== "string")) return null;
  return data;
}
function encodeUtf8Base64(text) {
  const bytes = new TextEncoder().encode(text);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 0x8000) {
    chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
  }
  return btoa(chunks.join(""));
}
function encodeErpPdfSnapshot(snapshot) {
  // Keep Subject metadata compact so pdf-lib's decodeText() never hits V8 stack limits;
  // full snapshots (with logos/stamps/attachments) are stored in the ErpSuiteSnapshot stream.
  let json = JSON.stringify(snapshot);
  if (json.length > 20000) {
    const slim = JSON.parse(json);
    if (slim.moduleRecord && Array.isArray(slim.moduleRecord.attachments)) {
      slim.moduleRecord.attachments = slim.moduleRecord.attachments.map(a => ({ ...a, dataUrl: "" }));
    }
    if (slim.company && typeof slim.company === "object") {
      ["logoData", "stampData", "signatureData", "watermarkData"].forEach(k => {
        if (slim.company[k]) slim.company[k] = "";
      });
    }
    json = JSON.stringify(slim);
  }
  if (json.length > 20000) return "ERPEDIT1:CATALOG";
  return "ERPEDIT1:" + encodeUtf8Base64(json);
}
function decodeErpPdfSnapshot(subject) {
  if (typeof subject !== "string" || !subject.startsWith("ERPEDIT1:")) return null;
  const payload = subject.slice(9);
  if (!payload || payload === "CATALOG") return null;
  try {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const data = JSON.parse(new TextDecoder().decode(bytes));
    return validateErpPdfSnapshot(data);
  } catch (_) { return null; }
}
function readPdfInfoStringSafe(doc, PDFLib, keyName) {
  // pdf-lib v1.17.1's getSubject()/decodeText() uses String.fromCharCode(...bytes),
  // which throws RangeError: Maximum call stack size exceeded on large strings.
  try {
    const info = typeof doc.getInfoDict === "function" ? doc.getInfoDict() : null;
    if (!info) return "";
    const raw = info.lookup(PDFLib.PDFName.of(keyName));
    if (!raw) return "";
    if (typeof raw.asBytes === "function") {
      const bytes = raw.asBytes();
      const parts = [];
      if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        for (let i = 2; i + 1 < bytes.length; i += 2) {
          parts.push(String.fromCharCode((bytes[i] << 8) | bytes[i + 1]));
        }
      } else {
        for (let i = 0; i < bytes.length; i++) parts.push(String.fromCharCode(bytes[i]));
      }
      return parts.join("");
    }
    if (typeof raw.decodeText === "function") return raw.decodeText();
  } catch (_) {}
  return "";
}
function extractErpPdfSnapshot(doc, PDFLib) {
  const keywords = readPdfInfoStringSafe(doc, PDFLib, "Keywords") || (function() {
    try { return doc.getKeywords() || ""; } catch (_) { return ""; }
  })();
  let snapshot = null;
  // 1. Primary: compressed catalog stream (holds full snapshot including images & attachments)
  try {
    const rawStream = doc.catalog && doc.catalog.lookup(PDFLib.PDFName.of("ErpSuiteSnapshot"));
    if (rawStream) {
      let decodedBytes = null;
      if (typeof PDFLib.decodePDFRawStream === "function") {
        decodedBytes = PDFLib.decodePDFRawStream(rawStream).decode();
      } else if (typeof rawStream.getContents === "function") {
        decodedBytes = rawStream.getContents();
      }
      if (decodedBytes && decodedBytes.length) {
        snapshot = validateErpPdfSnapshot(JSON.parse(new TextDecoder().decode(decodedBytes)));
      }
    }
  } catch (_) {}
  // 2. Fallback: Subject metadata (also recovers PDFs exported prior to the catalog stream fix)
  if (!snapshot) {
    const subject = readPdfInfoStringSafe(doc, PDFLib, "Subject");
    snapshot = decodeErpPdfSnapshot(subject);
  }
  return { keywords, snapshot };
}
async function downloadErpPdf(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: "PDF Document", accept: { "application/pdf": [".pdf"] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "saved";
    } catch (err) {
      if (err && err.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "saved";
}
function buildErpPdfExportStage(source, attachSheet) {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none;z-index:-1;";
  const root = document.createElement("div");
  root.className = "erp-pdf-export-root";
  const stripClone = el => {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(".no-print, .no-print-mgmt, button, .preview-tools, #erpDupDocWarn").forEach(node => {
      if (node.tagName === "BUTTON" || node.classList.contains("no-print") || node.classList.contains("no-print-mgmt") || node.classList.contains("preview-tools") || node.id === "erpDupDocWarn") {
        node.remove();
      }
    });
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    clone.style.transform = "none";
    clone.style.marginBottom = "0px";
    return clone;
  };
  const mainClone = stripClone(source);
  if (source.id === "paper" || source.classList.contains("paper")) {
    mainClone.classList.add("erp-pdf-export-paper");
  }
  root.appendChild(mainClone);
  if (attachSheet && attachSheet.children.length) {
    const attachClone = stripClone(attachSheet);
    attachClone.classList.add("erp-pdf-export-paper");
    root.appendChild(attachClone);
  }
  host.appendChild(root);
  document.body.appendChild(host);
  return { host, root };
}
async function generateErpNativePdf(customName) {
  const attachSheet = $("pQuoteAttachmentsPage");
  const source = document.getElementById("paper") || document.querySelector("main") || document.querySelector(".container");
  if (!source) { showErpToast("Is page ka printable document nahi mila.", "warn"); return; }
  if ($("companyName") && typeof recordDocumentHistory === "function") recordDocumentHistory(currentModule);
  const printButtons = Array.from(document.querySelectorAll(".print-btn"));
  printButtons.forEach(b => { b.disabled = true; b.dataset.oldText = b.innerText; b.innerText = "PDF tayyar ho rahi hai…"; });
  let exportHost = null;
  try {
    const html2pdf = await loadErpHtml2Pdf();
    const PDFLib = await loadErpPdfLib();
    if (typeof writeStorageState === "function") writeStorageState(true);
    const snapshot = getErpEditableSnapshot();
    const rawName = (customName || "").trim() || (document.title || currentModule);
    const filenameBase = rawName.replace(/[\\/:*?"<>|]+/g, "-").trim() || currentModule;
    const stage = buildErpPdfExportStage(source, attachSheet);
    exportHost = stage.host;
    const exportRoot = stage.root;
    await Promise.all(Array.from(exportRoot.querySelectorAll("img")).map(img => {
      if (!img.getAttribute("src") || img.style.display === "none") return Promise.resolve();
      if (img.complete) return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
      return new Promise(res => { img.onload = res; img.onerror = res; setTimeout(res, 1500); });
    }));
    const worker = html2pdf().set({
      margin: [8, 8, 8, 8],
      filename: filenameBase + ".pdf",
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        scrollX: 0,
        scrollY: 0
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: {
        mode: ["css", "legacy"],
        avoid: ["tr", ".doc-header", ".client-section", ".bottom-grid", ".signatures", ".doc-footer", ".terms-box", ".totals-box", ".erp-att-card", ".erp-att-footer"]
      }
    }).from(exportRoot).toPdf();
    const jsPdf = await worker.get("pdf");
    const raw = jsPdf.output("arraybuffer");
    const pdfDoc = await PDFLib.PDFDocument.load(raw);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(snapshot));
    const snapStream = pdfDoc.context.flateStream(jsonBytes);
    const snapRef = pdfDoc.context.register(snapStream);
    pdfDoc.catalog.set(PDFLib.PDFName.of("ErpSuiteSnapshot"), snapRef);
    pdfDoc.setTitle(filenameBase);
    pdfDoc.setSubject(encodeErpPdfSnapshot(snapshot));
    pdfDoc.setKeywords([ERP_PDF_SCHEMA, "ERP Suite Editable PDF", "module:" + currentModule]);
    pdfDoc.setProducer("Enterprise Business Document ERP Suite");
    const output = await pdfDoc.save();
    const saveResult = await downloadErpPdf(output, filenameBase + ".pdf");
    if (saveResult === "cancelled") {
      showErpToast("PDF save cancel kar di gayi.", "info");
    } else {
      showErpToast("Editable ERP PDF saved successfully.", "success");
    }
  } catch (err) {
    console.warn("Falling back to browser print:", err);
    showErpToast("Offline / Direct Print mode: opening browser Print / Save as PDF.", "info");
    setTimeout(() => window.print(), 120);
  } finally {
    if (exportHost && exportHost.parentNode) exportHost.parentNode.removeChild(exportHost);
    printButtons.forEach(b => { b.disabled = false; b.innerText = b.dataset.oldText || "Print / Save PDF"; delete b.dataset.oldText; });
  }
}
function applyErpPdfSnapshot(snapshot) {
  if (snapshot.company && typeof companyState !== "undefined") {
    companyState = Object.assign({}, companyState, snapshot.company);
    if (typeof logoData !== "undefined") logoData = companyState.logoData || "";
    if (typeof watermarkData !== "undefined") watermarkData = companyState.watermarkData || "";
    if (typeof stampData !== "undefined") stampData = companyState.stampData || "";
    if (typeof signatureData !== "undefined") signatureData = companyState.signatureData || "";
    if (typeof applyCompanyStateToDom === "function") applyCompanyStateToDom();
  }
  if (snapshot.moduleRecord && typeof snapshot.moduleRecord === "object" && typeof moduleData !== "undefined" && moduleData[currentModule]) {
    const safeRecord = JSON.parse(JSON.stringify(snapshot.moduleRecord));
    if (currentModule !== "production" || safeRecord.items === undefined) {
      // Keep existing keys if the snapshot is missing structural fields.
      if (!Array.isArray(safeRecord.items) && Array.isArray(moduleData[currentModule].items)) delete safeRecord.items;
      moduleData[currentModule] = Object.assign({}, moduleData[currentModule], safeRecord);
    }
  }
  if (snapshot.productionJob && typeof snapshot.productionJob === "object" && currentModule === "production" && Array.isArray(managementData.productionJobs)) {
    const jobCopy = JSON.parse(JSON.stringify(snapshot.productionJob));
    const idx = managementData.productionJobs.findIndex(j => j.id === jobCopy.id);
    if (idx !== -1) {
      const merged = Object.assign({}, managementData.productionJobs[idx], jobCopy);
      if (!Array.isArray(merged.bom)) merged.bom = managementData.productionJobs[idx].bom || [];
      managementData.productionJobs[idx] = merged;
    } else {
      if (!Array.isArray(jobCopy.bom)) jobCopy.bom = [];
      managementData.productionJobs.unshift(jobCopy);
    }
    managementData.activeProductionId = jobCopy.id;
  }
  if (currentModule === "production") {
    if (typeof syncProductionInputsFromState === "function") syncProductionInputsFromState();
  } else if (typeof syncModuleInputsToState === "function" && document.getElementById("companyName")) {
    syncModuleInputsToState();
  }
  const skipFieldIds = new Set(["prodSelectJob", "erpPpFilename", "erpSearchInput", "directorySearch"]);
  snapshot.fields.forEach(field => {
    if (!field || !field.id || skipFieldIds.has(field.id)) return;
    const el = document.getElementById(field.id); if (!el) return;
    if (el.tagName === "SELECT" && el.getAttribute("onchange")) return;
    if (field.type === "checkbox" || field.type === "radio") el.checked = !!field.checked;
    else el.value = field.value;
  });
  if (typeof syncStateFromInputs === "function" && document.getElementById("companyName")) syncStateFromInputs();
  if (typeof syncCompanyStateFromDom === "function" && document.getElementById("companyName")) syncCompanyStateFromDom();
  if (currentModule === "production" && typeof renderBomEditors === "function") renderBomEditors();
  if (currentModule === "quotation" && typeof renderQuotationAttachmentsEditor === "function") renderQuotationAttachmentsEditor();
  if (typeof renderItems === "function" && document.getElementById("companyName")) renderItems();
  if (typeof updatePreview === "function" && document.getElementById("companyName")) updatePreview();
  if (typeof renderInventory === "function" && currentModule === "inventory") renderInventory();
  if (typeof renderAccounts === "function" && currentModule === "accounts") renderAccounts();
  if (typeof renderCrm === "function" && currentModule === "crm") renderCrm();
  if (typeof writeStorageState === "function") writeStorageState(true);
}
function openPdfCorrectionModal() {
  if (!$("erpPdfCorrector")) installPdfCorrectionTool();
  window.erpPendingPdfSnapshot = null;
  if ($("pdfCorrectFile")) $("pdfCorrectFile").value = "";
  if ($("pdfCorrectImport")) $("pdfCorrectImport").disabled = true;
  if ($("pdfCorrectStatus")) $("pdfCorrectStatus").textContent = "Abhi koi file select nahi ki gayi.";
  $("erpPdfCorrector").style.display = "block";
}
function installPdfCorrectionTool() {
  // PDF correction is available from every page (including Dashboard & Sidebar).
  // Factory Reset clears ERP records, but must not affect the marker embedded in an exported PDF.
  if ($("erpPdfCorrector")) return;
  if ($("companyName") && !$("erpPdfCorrectorLauncher")) {
    const launcher = document.createElement("button");
    launcher.id = "erpPdfCorrectorLauncher"; launcher.type = "button";
    launcher.textContent = "📄 Edit ERP PDF";
    launcher.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:9998;background:#174a83;color:#fff;border:0;border-radius:999px;padding:12px 18px;font-weight:800;box-shadow:0 5px 18px #0003;cursor:pointer";
    launcher.addEventListener("click", openPdfCorrectionModal);
    document.body.appendChild(launcher);
  }
  const modal = document.createElement("div"); modal.id = "erpPdfCorrector";
  modal.style.cssText = "display:none;position:fixed;inset:0;z-index:9999;background:#0f172acc;padding:18px;overflow:auto";
  modal.innerHTML = `<div style="max-width:760px;margin:5vh auto;background:#fff;border-radius:14px;padding:20px;color:#172033;box-shadow:0 15px 50px #0005">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="margin:0">📄 ERP PDF Editor</h2><button type="button" id="pdfCorrectClose" class="btn-secondary">Close ✕</button></div>
    <p style="font-size:14px;line-height:1.6;color:#475569">Sirf woh PDF upload karein jo isi ERP Suite ke <b>Print / Save PDF</b> button se banayi gayi ho. Upload par asal editable fields uske module mein wapas khul jayengi — aap Word ki tarah edit karke nayi PDF save kar sakte hain.</p>
    <div id="pdfCorrectDropzone" style="border:2px dashed #93c5fd;background:#f8fafc;border-radius:12px;padding:16px;margin:12px 0;text-align:center;">
      <label for="pdfCorrectFile" style="display:block;font-weight:700;margin-bottom:8px;cursor:pointer;color:#0f172a;">ERP PDF yahan drag &amp; drop karein ya file select karein</label>
      <input id="pdfCorrectFile" type="file" accept="application/pdf,.pdf" style="width:100%;max-width:420px;margin:0 auto;">
    </div>
    <div id="pdfCorrectStatus" role="status" style="font-size:13px;line-height:1.5;color:#475569;margin:12px 0">Abhi koi file select nahi ki gayi.</div>
    <button type="button" id="pdfCorrectImport" disabled style="background:#174a83;color:white;border:0;border-radius:8px;padding:10px 18px;font-weight:700;cursor:pointer;">Open Editable ERP Form</button>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener("click", e => { if (e.target === modal) modal.style.display = "none"; });
  $("pdfCorrectClose").addEventListener("click", () => { modal.style.display = "none"; });
  $("pdfCorrectFile").addEventListener("change", handlePdfCorrectionUpload);
  const dz = $("pdfCorrectDropzone");
  if (dz) {
    dz.addEventListener("dragover", e => { e.preventDefault(); dz.style.borderColor = "#2563eb"; dz.style.background = "#eff6ff"; });
    dz.addEventListener("dragleave", () => { dz.style.borderColor = "#93c5fd"; dz.style.background = "#f8fafc"; });
    dz.addEventListener("drop", e => {
      e.preventDefault();
      dz.style.borderColor = "#93c5fd"; dz.style.background = "#f8fafc";
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      handlePdfCorrectionUpload({ target: { files: [f], value: "" } });
    });
  }
  $("pdfCorrectImport").addEventListener("click", importErpGeneratedPdf);
}
async function handlePdfCorrectionUpload(event) {
  const file = event.target.files && event.target.files[0];
  const status = $("pdfCorrectStatus"), button = $("pdfCorrectImport");
  window.erpPendingPdfSnapshot = null; button.disabled = true;
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { status.textContent = "Sirf PDF file upload karein."; if (event.target.value !== undefined) event.target.value = ""; return; }
  status.textContent = "PDF check ki ja rahi hai…";
  try {
    const PDFLib = await loadErpPdfLib();
    const doc = await PDFLib.PDFDocument.load(await file.arrayBuffer());
    const { keywords, snapshot } = extractErpPdfSnapshot(doc, PDFLib);
    if (!keywords.includes(ERP_PDF_SCHEMA) || !snapshot) throw new Error("Yeh PDF is ERP Suite se generate nahi hui. Sirf ERP ke Print / Save PDF button se banayi hui original PDF upload karein.");
    window.erpPendingPdfSnapshot = snapshot;
    const modRec = snapshot.moduleRecord || {};
    const docNum = modRec.number ? ` | Doc #: ${modRec.number}` : "";
    const docParty = modRec.customerName || modRec.vendorName || modRec.employeeName || modRec.partyName || "";
    const partyInfo = docParty ? ` | ${docParty}` : "";
    status.textContent = `Verified ERP PDF ✓  Module: ${snapshot.module}${docNum}${partyInfo}  (${snapshot.fields.length} editable fields). Open button dabayein.`;
    button.disabled = false;
  } catch (err) {
    status.textContent = err && err.message ? err.message : "PDF verify nahi ho saki.";
    window.erpPendingPdfSnapshot = null;
  }
}
async function importErpGeneratedPdf() {
  const snapshot = window.erpPendingPdfSnapshot;
  if (!snapshot || !ERP_MODULE_PAGES[snapshot.module]) return;
  // Automatically open the correct document module. Store in IndexedDB (handles large images)
  // with sessionStorage fallback for cross-page handoff in this tab.
  if (snapshot.module !== currentModule) {
    $("pdfCorrectStatus").textContent = `PDF ${snapshot.module} module ki hai. Uska editor khola ja raha hai…`;
    let savedIdb = false;
    let savedSession = false;
    try {
      savedIdb = await idbSet("erpSuitePendingEditablePdf", snapshot);
    } catch (_) {}
    try {
      sessionStorage.setItem("erpSuitePendingEditablePdf", JSON.stringify(snapshot));
      savedSession = true;
    } catch (_) {}
    if (!savedIdb && !savedSession) {
      $("pdfCorrectStatus").textContent = "Is tab mein PDF transfer nahi ho saki. Browser storage allow karein aur dobara try karein.";
      return;
    }
    location.href = ERP_MODULE_PAGES[snapshot.module] + "?editPdf=1";
    return;
  }
  erpRestoredFromPdf = true;
  applyErpPdfSnapshot(snapshot);
  window.erpPendingPdfSnapshot = null;
  if ($("pdfCorrectFile")) $("pdfCorrectFile").value = "";
  if ($("pdfCorrectImport")) $("pdfCorrectImport").disabled = true;
  $("pdfCorrectStatus").textContent = "Editable form restore ho gaya. Ab fields edit karein aur Print / Save PDF se nayi PDF download karein.";
  $("erpPdfCorrector").style.display = "none";
  showErpToast("PDF se editable document restore ho gaya.", "success");
}
async function restorePendingErpPdf() {
  try {
    let snapshot = null;
    try {
      const raw = sessionStorage.getItem("erpSuitePendingEditablePdf");
      if (raw) {
        sessionStorage.removeItem("erpSuitePendingEditablePdf");
        snapshot = JSON.parse(raw);
      }
    } catch (_) {}
    if (!snapshot) {
      const idbSnap = await idbGet("erpSuitePendingEditablePdf");
      if (idbSnap && typeof idbSnap === "object") snapshot = idbSnap;
    }
    await idbDelete("erpSuitePendingEditablePdf");
    const valid = validateErpPdfSnapshot(snapshot);
    if (!valid || valid.module !== currentModule) return;
    erpRestoredFromPdf = true;
    applyErpPdfSnapshot(valid);
    const status = $("pdfCorrectStatus");
    if (status) status.textContent = "PDF se editable document restore ho gaya. Ab edit karke Save PDF karein.";
    const modal = $("erpPdfCorrector");
    if (modal) modal.style.display = "none";
    showErpToast("PDF se editable document restore ho gaya.", "success");
  } catch (error) {
    console.warn("Could not restore editable PDF:", error);
  }
}
// Print/Save PDF buttons now open the preview modal first — user verifies the
// full document (including quotation annexure pages), then chooses Print or
// Save PDF and can type their own file name.
document.addEventListener("click", event => {
  const button = event.target.closest && event.target.closest(".print-btn");
  if (!button) return;
  event.preventDefault(); event.stopImmediatePropagation();
  openPrintPreviewModal();
}, true);

function closePrintPreviewModal() {
  const modal = $("erpPrintPreviewModal");
  if (modal) modal.remove();
}

function openPrintPreviewModal() {
  if ($("companyName") && typeof syncStateFromInputs === "function") {
    syncStateFromInputs();
    if (typeof updatePreview === "function") updatePreview();
  }
  const source = document.getElementById("paper") || document.querySelector("main") || document.querySelector(".container");
  if (!source) {
    showErpToast("Is page par preview ke liye document nahi mila.", "warn");
    return;
  }

  closePrintPreviewModal();

  const clone = source.cloneNode(true);
  clone.removeAttribute("id");
  clone.style.transform = "none";
  clone.style.marginBottom = "0px";
  clone.querySelectorAll(".no-print, .no-print-mgmt, .mgmt-form-panel, .mgmt-toolbar, button, .preview-tools, #erpDupDocWarn").forEach(el => {
    if (el.closest(".paper") && el.tagName === "BUTTON") el.remove();
    else if (
      el.classList.contains("no-print") ||
      el.classList.contains("no-print-mgmt") ||
      el.classList.contains("mgmt-form-panel") ||
      el.classList.contains("mgmt-toolbar") ||
      el.classList.contains("preview-tools") ||
      el.id === "erpDupDocWarn"
    ) el.remove();
  });

  // Quotation annexure pages live outside #paper (sibling in #paperViewport).
  // Clone them too so the preview shows EVERY page that will print.
  const attachSheet = $("pQuoteAttachmentsPage");
  let previewContent = clone;
  if (attachSheet && attachSheet.children.length) {
    const attachClone = attachSheet.cloneNode(true);
    attachClone.removeAttribute("id");
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-direction:column;align-items:center;";
    wrap.appendChild(clone);
    wrap.appendChild(attachClone);
    previewContent = wrap;
  }

  const defaultFileName = (document.title || "ERP-Document").replace(/[\\/:*?"<>|]+/g, "-").trim() || "ERP-Document";

  const modal = document.createElement("div");
  modal.id = "erpPrintPreviewModal";
  modal.className = "erp-pp-overlay no-print";
  modal.innerHTML = `
    <div class="erp-pp-bar">
      <div class="erp-pp-title">
        <strong>👁️ Print Preview (A4)</strong>
        <span>${safeText(document.title || "Document")}</span>
      </div>
      <div class="erp-pp-actions">
        <div class="erp-pp-zoom-group">
          <button type="button" class="erp-pp-btn" data-pp-zoom="0.75">75%</button>
          <button type="button" class="erp-pp-btn active" data-pp-zoom="1">100%</button>
          <button type="button" class="erp-pp-btn" data-pp-zoom="1.2">120%</button>
        </div>
        <input type="text" id="erpPpFilename" value="${safeText(defaultFileName)}" title="PDF file name" style="width:190px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;">
        <button type="button" class="erp-pp-btn primary" id="erpPpBrowserPrint">🖨️ Print Now</button>
        <button type="button" class="erp-pp-btn success" id="erpPpDownloadPdf">📄 Save Editable PDF</button>
        <button type="button" class="erp-pp-btn danger" id="erpPpClose">✕ Close</button>
      </div>
    </div>
    <div class="erp-pp-stage" id="erpPpStage">
      <div class="erp-pp-sheet" id="erpPpSheet"></div>
    </div>
  `;

  document.body.appendChild(modal);
  const sheet = $("erpPpSheet");
  sheet.appendChild(previewContent);

  modal.querySelectorAll("[data-pp-zoom]").forEach(btn => {
    btn.addEventListener("click", () => {
      modal.querySelectorAll("[data-pp-zoom]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const z = btn.getAttribute("data-pp-zoom") || "1";
      sheet.style.transform = `scale(${z})`;
      sheet.style.transformOrigin = "top center";
    });
  });

  $("erpPpClose").addEventListener("click", closePrintPreviewModal);
  $("erpPpStage").addEventListener("click", e => {
    if (e.target === $("erpPpStage")) closePrintPreviewModal();
  });
  $("erpPpBrowserPrint").addEventListener("click", () => {
    const customName = $("erpPpFilename") ? $("erpPpFilename").value.trim() : "";
    const oldTitle = document.title;
    if (customName) document.title = customName.replace(/[\\/:*?"<>|]+/g, "-");
    closePrintPreviewModal();
    if ($("companyName") && typeof recordDocumentHistory === "function") recordDocumentHistory(currentModule);
    setTimeout(() => {
      window.print();
      setTimeout(() => { document.title = oldTitle; }, 400);
    }, 80);
  });
  $("erpPpDownloadPdf").addEventListener("click", () => {
    const fileName = $("erpPpFilename") ? $("erpPpFilename").value : "";
    closePrintPreviewModal();
    generateErpNativePdf(fileName);
  });
}

function installPrintPreviewTool() {
  // Print / Save PDF buttons already open the full A4 Print Preview modal (with attachments)
  // directly on click, so no separate redundant eye preview button is needed.
  document.querySelectorAll(".erp-preview-btn").forEach(el => el.remove());
  if (!document.body.dataset.ppEscBound) {
    document.body.dataset.ppEscBound = "1";
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closePrintPreviewModal();
    });
  }
}

function installSaveToArchiveButton() {
  if (!$("companyName") || currentModule === "production") return;
  const tools = document.querySelector(".preview-tools");
  if (!tools || $("erpSaveArchiveBtn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "erpSaveArchiveBtn";
  btn.className = "erp-archive-save-btn";
  btn.innerHTML = "🗄️ Save to Archive";
  btn.title = "Save current document snapshot to searchable Document Archive";
  btn.addEventListener("click", () => {
    syncStateFromInputs();
    syncCompanyStateFromDom();
    recordDocumentHistory(currentModule);
    updateShellBadges();
    showErpToast("Document saved to Archive!", "success");
  });
  tools.appendChild(btn);

  if ((currentModule === "invoice" || currentModule === "fbr") && !$("erpAtomicInvoiceBtn")) {
    const txBtn = document.createElement("button");
    txBtn.type = "button";
    txBtn.id = "erpAtomicInvoiceBtn";
    txBtn.className = "erp-archive-save-btn";
    txBtn.style.background = "#059669";
    txBtn.innerHTML = "⚡ Finalize & Sync Invoice";
    txBtn.title = "Atomic Transaction: Deduct Inventory Stock + Update Customer Ledger + Save Archive & Activity";
    txBtn.addEventListener("click", () => commitInvoiceTransaction(currentModule));
    tools.appendChild(txBtn);
  }
}

function commitInvoiceTransaction(modName) {
  const targetMod = typeof modName === "string" ? modName : currentModule;
  if ($("companyName")) {
    syncStateFromInputs();
    syncCompanyStateFromDom();
  }
  const inv = moduleData[targetMod];
  if (!inv) {
    showErpToast("Invoice module data not found.", "danger");
    return false;
  }
  const invNum = String(inv.number || "").trim();
  const validItems = Array.isArray(inv.items) ? inv.items.filter(it => String(it.description || "").trim()) : [];
  if (!invNum || !validItems.length) {
    showErpToast("Transaction failed: Invoice number aur kam az kam 1 line item zaroori hai.", "warn");
    return false;
  }

  // Snapshot before atomic transaction for guaranteed rollback on any error
  const rollbackSnapshot = {
    inventory: JSON.parse(JSON.stringify(managementData.inventory || [])),
    inventoryLogs: JSON.parse(JSON.stringify(managementData.inventoryLogs || [])),
    accounts: JSON.parse(JSON.stringify(managementData.accounts || [])),
    docHistory: JSON.parse(JSON.stringify(managementData.docHistory || [])),
    activityLog: JSON.parse(JSON.stringify(managementData.activityLog || []))
  };

  try {
    const today = inv.date || getTodayIso();
    const inventory = managementData.inventory || (managementData.inventory = []);
    const logs = managementData.inventoryLogs || (managementData.inventoryLogs = []);
    const accounts = managementData.accounts || (managementData.accounts = []);

    // 1. Deduct stock from Inventory (unless already deducted for this invoice #)
    const alreadyDeducted = logs.some(l => String(l.reason || "").toLowerCase().includes(`invoice ${invNum.toLowerCase()}`));
    let deductedCount = 0;
    if (!alreadyDeducted) {
      validItems.forEach(item => {
        const desc = String(item.description || "").trim();
        const calc = getItemCalculation(item);
        const outQty = Math.max(0, Number(calc.qty) || 0);
        if (outQty <= 0) return;

        const target = inventory.find(p =>
          !p.isDeleted && (
            (p.sku && p.sku.toLowerCase() === desc.toLowerCase()) ||
            (p.name && p.name.toLowerCase() === desc.toLowerCase())
          )
        );
        if (!target) return;

        const prevQty = Number(target.qty) || 0;
        if (prevQty < outQty) {
          throw new Error(`Insufficient stock for "${target.name}" (Available: ${prevQty}, Required: ${outQty}).`);
        }
        target.qty = prevQty - outQty;
        logs.unshift({
          id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          date: today,
          sku: target.sku,
          itemName: target.name,
          delta: -outQty,
          unit: target.unit || item.unit || "Pcs",
          reason: `Invoice ${invNum} (${inv.clientName || "Customer"})`
        });
        deductedCount++;
      });
    }

    // 2. Update Customer Ledger / Accounts
    const meta = getDocArchiveMeta(targetMod, inv);
    const grandTotal = Math.max(0, Number(meta.total || 0));
    const entryType = String(inv.status || "").toUpperCase() === "PAID" ? "receipt" : "receivable";
    const existingAcc = accounts.find(a => String(a.refNo || "").trim().toLowerCase() === invNum.toLowerCase() && (a.type === "receipt" || a.type === "receivable"));
    if (existingAcc) {
      existingAcc.date = today;
      existingAcc.type = entryType;
      existingAcc.partyName = inv.clientName || "Customer";
      existingAcc.amount = grandTotal;
      existingAcc.notes = `Synced from ${targetMod.toUpperCase()} ${invNum}`;
    } else {
      accounts.unshift({
        id: "acc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        date: today,
        type: entryType,
        partyType: "customer",
        partyName: inv.clientName || "Customer",
        method: inv.paymentTerms || "Invoice",
        refNo: invNum,
        amount: grandTotal,
        notes: `Auto-posted from ${targetMod.toUpperCase()} ${invNum}`
      });
    }

    // 3. Save Document to Archive & Log Recent Activity
    recordDocumentHistory(targetMod);
    const href = (typeof ERP_MODULE_PAGES !== "undefined" && ERP_MODULE_PAGES[targetMod]) ? ERP_MODULE_PAGES[targetMod] : "invoice.html";
    logErpActivity(
      `Invoice Synced: ${invNum}`,
      `${inv.clientName || "Customer"} • Rs. ${money(grandTotal)} • ${deductedCount} stock item(s) updated`,
      href,
      "success"
    );

    writeStorageState(true);
    updateShellBadges();
    showErpToast(`Atomic Sync Complete: Stock (${deductedCount}), Ledger & Archive updated!`, "success");
    return true;
  } catch (err) {
    // Rollback all changes cleanly
    managementData.inventory = rollbackSnapshot.inventory;
    managementData.inventoryLogs = rollbackSnapshot.inventoryLogs;
    managementData.accounts = rollbackSnapshot.accounts;
    managementData.docHistory = rollbackSnapshot.docHistory;
    managementData.activityLog = rollbackSnapshot.activityLog;
    writeStorageState(true);
    updateShellBadges();
    showErpToast(`Transaction Rolled Back: ${err.message || "Unexpected error"}`, "danger");
    return false;
  }
}

function applyUrlQueryHandoffs() {
  let params;
  try { params = new URLSearchParams(location.search); } catch (e) { return; }

  const archiveId = params.get("archiveId");
  if (archiveId && $("companyName")) {
    const rec = (managementData.docHistory || []).find(d => d.id === archiveId);
    if (rec && rec.snapshot && rec.module === currentModule && moduleData[currentModule]) {
      moduleData[currentModule] = Object.assign({}, moduleData[currentModule], JSON.parse(JSON.stringify(rec.snapshot)));
      normalizeAllItems();
      syncModuleInputsToState();
      renderItems();
      if (currentModule === "attendance") renderAttendanceEditors();
      updatePreview();
      showErpToast(`Restored ${rec.number || currentModule} from Document Archive`, "info");
    }
  }

  if (params.get("reorderPo") === "1" && currentModule === "purchaseOrder") {
    try {
      const raw = sessionStorage.getItem("erpPendingReorderPo");
      if (raw) {
        sessionStorage.removeItem("erpPendingReorderPo");
        const items = JSON.parse(raw);
        if (Array.isArray(items) && items.length) {
          moduleData.purchaseOrder.items = items;
          moduleData.purchaseOrder.date = getTodayIso();
          syncModuleInputsToState();
          renderItems();
          updatePreview();
          saveData();
          showErpToast(`Loaded ${items.length} low-stock reorder item(s) into PO.`, "success");
        }
      }
    } catch (e) {}
  }

  const hrEmpId = params.get("hrEmp");
  if (hrEmpId && currentModule === "salary") {
    const emp = (managementData.hrEmployees || []).find(e => e.id === hrEmpId || e.empId === hrEmpId);
    if (emp) {
      applyEmployeeToSalarySlip(emp);
    }
  }
}

function getHrAttendanceStatsForEmp(emp) {
  const attStaff = (moduleData.attendance && Array.isArray(moduleData.attendance.staff)) ? moduleData.attendance.staff : [];
  const workDays = Math.max(1, Number((moduleData.attendance && moduleData.attendance.workDays) || 26));
  const match = attStaff.find(s => String(s.name || "").trim().toLowerCase() === String(emp.name || "").trim().toLowerCase());
  const leaves = (managementData.hrLeaves || []).filter(l => l.empId === emp.id && l.status === "Approved");
  const unpaidLeaveDays = leaves.filter(l => l.type === "Unpaid Leave").reduce((s, l) => s + (Number(l.days) || 0), 0);
  const extraOtHrs = leaves.filter(l => l.type === "Overtime").reduce((s, l) => s + (Number(l.hours) || 0), 0);

  const present = match ? (Number(match.present) || 0) : workDays;
  const absent = match ? (Number(match.absent) || 0) : 0;
  const otHours = (match ? (Number(match.ot) || 0) : 0) + extraOtHrs;
  const totalUnpaidDays = absent + unpaidLeaveDays;
  const perDayBasic = (Number(emp.basic) || 0) / workDays;
  const absenceDeduction = Math.round(perDayBasic * totalUnpaidDays);
  const overtimePay = Math.round(otHours * (Number(emp.otRate) || 0));
  return { workDays, present, absent, unpaidLeaveDays, totalUnpaidDays, otHours, absenceDeduction, overtimePay };
}

function applyEmployeeToSalarySlip(emp) {
  if (!emp || !moduleData.salary) return;
  const stats = getHrAttendanceStatsForEmp(emp);
  const m = moduleData.salary;
  m.empName = emp.name || "";
  m.empId = emp.empId || "";
  m.designation = emp.designation || "";
  m.dept = emp.dept || "";
  m.doj = emp.doj || "";
  m.bankAc = emp.bankAc || "";
  m.basic = Number(emp.basic) || 0;
  m.hra = Number(emp.hra) || 0;
  m.conveyance = Number(emp.conveyance) || 0;
  m.medical = Number(emp.medical) || 0;
  m.special = Number(emp.special) || 0;
  m.overtime = stats.overtimePay;
  m.otherDeduct = stats.absenceDeduction;
  if (!m.payDate) m.payDate = getTodayIso();
  if (!m.month) m.month = getTodayIso().slice(0, 7);
  if (stats.totalUnpaidDays > 0 || stats.otHours > 0) {
    m.terms = `Auto-calculated with Attendance: ${stats.present}/${stats.workDays} Present, ${stats.totalUnpaidDays} Unpaid/Absent day(s) deducted, ${stats.otHours} OT hrs included.`;
  }
  syncModuleInputsToState();
  updatePreview();
  saveData();
  showErpToast(`Loaded ${emp.name} (${stats.otHours} OT hrs, Rs. ${money(stats.absenceDeduction)} absence deduct).`, "success");
}

function initHrHelpersOnDocPages() {
  if (currentModule === "attendance" && $("panel-attendance")) {
    if (!$("attSyncHrBtn")) {
      const addBtn = $("addAttStaffBtn");
      if (addBtn) {
        const syncBtn = document.createElement("button");
        syncBtn.type = "button";
        syncBtn.id = "attSyncHrBtn";
        syncBtn.className = "btn-secondary";
        syncBtn.style.marginTop = "6px";
        syncBtn.textContent = "🔄 Sync Staff from HR Directory";
        syncBtn.addEventListener("click", () => {
          const emps = (managementData.hrEmployees || []).filter(e => e.status !== "Inactive");
          if (!emps.length) { showErpToast("HR Directory mein koi active employee nahi mila.", "warn"); return; }
          const workDays = Math.max(1, Number(moduleData.attendance.workDays || 26));
          const existing = moduleData.attendance.staff || [];
          moduleData.attendance.staff = emps.map(e => {
            const old = existing.find(s => String(s.name || "").trim().toLowerCase() === String(e.name || "").trim().toLowerCase());
            return old ? Object.assign({}, old, { designation: e.designation || old.designation }) : {
              name: e.name,
              designation: e.designation || "Staff",
              present: workDays,
              absent: 0,
              leave: 0,
              late: 0,
              ot: 0
            };
          });
          renderAttendanceEditors();
          updatePreview();
          saveData();
          showErpToast(`Synced ${emps.length} employee(s) from HR Directory.`, "success");
        });
        addBtn.insertAdjacentElement("afterend", syncBtn);
      }
    }
  }

  if (currentModule === "salary" && $("panel-salary")) {
    if (!$("salaryHrLoaderWrap")) {
      const panel = $("panel-salary");
      const wrap = document.createElement("div");
      wrap.id = "salaryHrLoaderWrap";
      wrap.style.cssText = "background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px;margin-bottom:12px;";
      const emps = managementData.hrEmployees || [];
      wrap.innerHTML = `
        <label style="margin-top:0;color:#1e40af;font-weight:800;font-size:11.5px;">🧑‍💼 AUTO-FILL FROM HR &amp; ATTENDANCE</label>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <select id="salaryHrEmpSelect" style="margin:0;flex:1;">
            <option value="">-- Select HR Employee --</option>
            ${emps.map(e => `<option value="${safeText(e.id)}">${safeText(e.name)} (${safeText(e.empId || e.designation || "")})</option>`).join("")}
          </select>
          <button type="button" id="salaryHrLoadBtn" style="width:auto;margin:0;padding:7px 12px;font-size:12px;">Auto-Calc</button>
        </div>
      `;
      const firstHr = panel.querySelector("h3");
      if (firstHr) firstHr.insertAdjacentElement("afterend", wrap);
      $("salaryHrLoadBtn").addEventListener("click", () => {
        const id = $("salaryHrEmpSelect").value;
        const emp = (managementData.hrEmployees || []).find(e => e.id === id);
        if (!emp) { showErpToast("Pehle HR Employee select karein.", "warn"); return; }
        applyEmployeeToSalarySlip(emp);
      });
    }
  }
}

function initInventorySmartUpgrades() {
  if (currentModule !== "inventory" || !$("invTableBody")) return;
  const renderSmart = () => {
    const items = managementData.inventory || [];
    const lowItems = items.filter(it => (Number(it.qty) || 0) <= (Number(it.reorderLevel) || 0));
    const reorderBody = $("invReorderBody");
    if (reorderBody) {
      reorderBody.innerHTML = lowItems.length ? lowItems.map(it => {
        const cur = Number(it.qty) || 0;
        const min = Number(it.reorderLevel) || 0;
        const suggestQty = Math.max(1, (min * 2) - cur);
        const estCost = suggestQty * (Number(it.costPrice) || 0);
        return `
          <tr>
            <td><strong>${safeText(it.sku)}</strong></td>
            <td><strong>${safeText(it.name)}</strong><div style="font-size:11px;color:#64748b;">${safeText(it.category || "General")}</div></td>
            <td><span class="badge-pill badge-low">${fmtQty(cur)} ${safeText(it.unit)}</span></td>
            <td>${fmtQty(min)} ${safeText(it.unit)}</td>
            <td><strong style="color:#0284c7;">+${fmtQty(suggestQty)} ${safeText(it.unit)}</strong></td>
            <td>Rs. ${money(estCost)}</td>
            <td class="no-print-mgmt">
              <button type="button" class="btn-xs btn-success" data-reorder-single="${safeText(it.id)}">Create PO</button>
            </td>
          </tr>
        `;
      }).join("") : `<tr><td colspan="7" style="text-align:center;color:#059669;padding:16px;">✅ All stock items are above their reorder levels!</td></tr>`;
    }

    const purBody = $("invPurchaseHistoryBody");
    if (purBody) {
      const ph = managementData.purchaseHistory || [];
      purBody.innerHTML = ph.length ? ph.slice(0, 40).map(p => `
        <tr>
          <td>${safeText(p.date || "")}</td>
          <td><strong>${safeText(p.poNumber || "PO")}</strong></td>
          <td>${safeText(p.supplierName || "Supplier")}</td>
          <td>${safeText(p.itemName || "")}</td>
          <td>${fmtQty(p.qty || 0)} ${safeText(p.unit || "")}</td>
          <td>Rs. ${money(p.unitCost || 0)}</td>
          <td><strong>Rs. ${money(p.totalCost || 0)}</strong></td>
        </tr>
      `).join("") : `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:16px;">No purchase history yet. Save or stock-in a Purchase Order to populate history.</td></tr>`;
    }
  };

  const origRender = window.renderInventory;
  window.renderInventory = () => {
    if (origRender) origRender();
    renderSmart();
  };
  renderSmart();

  const createAllPoBtn = $("invReorderAllPoBtn");
  if (createAllPoBtn && !createAllPoBtn.dataset.bound) {
    createAllPoBtn.dataset.bound = "1";
    createAllPoBtn.addEventListener("click", () => {
      const lowItems = (managementData.inventory || []).filter(it => (Number(it.qty) || 0) <= (Number(it.reorderLevel) || 0));
      if (!lowItems.length) { showErpToast("Koi low-stock item reorder ke liye nahi hai.", "info"); return; }
      const poItems = lowItems.map(it => {
        const suggestQty = Math.max(1, (Number(it.reorderLevel || 0) * 2) - (Number(it.qty) || 0));
        return {
          description: it.name,
          unit: it.unit || "Pcs",
          unitQty: 1,
          itemQty: suggestQty,
          calcMode: "manual",
          rate: Number(it.costPrice) || 0
        };
      });
      sessionStorage.setItem("erpPendingReorderPo", JSON.stringify(poItems));
      location.href = erpPageUrl("purchase-order.html?reorderPo=1");
    });
  }

  const reorderBody = $("invReorderBody");
  if (reorderBody && !reorderBody.dataset.bound) {
    reorderBody.dataset.bound = "1";
    reorderBody.addEventListener("click", e => {
      const id = e.target.dataset.reorderSingle;
      if (!id) return;
      const it = (managementData.inventory || []).find(x => x.id === id);
      if (!it) return;
      const suggestQty = Math.max(1, (Number(it.reorderLevel || 0) * 2) - (Number(it.qty) || 0));
      sessionStorage.setItem("erpPendingReorderPo", JSON.stringify([{
        description: it.name,
        unit: it.unit || "Pcs",
        unitQty: 1,
        itemQty: suggestQty,
        calcMode: "manual",
        rate: Number(it.costPrice) || 0
      }]));
      location.href = erpPageUrl("purchase-order.html?reorderPo=1");
    });
  }
}

function initReportsPage() {
  if (currentModule !== "reports" || !$("repKpiGrid")) return;
  const renderReports = () => {
    const range = ($("repRangeSelect") ? $("repRangeSelect").value : "1Y") || "1Y";
    const series = computeErpFinancialSeries(range);
    const invVal = (managementData.inventory || []).reduce((s, it) => s + ((Number(it.qty) || 0) * (Number(it.costPrice) || 0)), 0);
    const invSellVal = (managementData.inventory || []).reduce((s, it) => s + ((Number(it.qty) || 0) * (Number(it.sellPrice) || 0)), 0);
    const marginPct = series.totalRevenue > 0 ? Math.round((series.netProfit / series.totalRevenue) * 100) : 0;

    $("repKpiGrid").innerHTML = `
      <div class="kpi-card green"><div class="kpi-label">Total Income</div><div class="kpi-value">Rs. ${money(series.totalRevenue)}</div><div class="kpi-sub">Invoices &amp; Receipts</div></div>
      <div class="kpi-card red"><div class="kpi-label">Total Expenses</div><div class="kpi-value">Rs. ${money(series.totalExpense)}</div><div class="kpi-sub">Vouchers, Payments &amp; Payroll</div></div>
      <div class="kpi-card"><div class="kpi-label">Net Profit</div><div class="kpi-value" style="color:${series.netProfit >= 0 ? "#059669" : "#dc2626"};">${series.netProfit < 0 ? "-Rs. " : "Rs. "}${money(Math.abs(series.netProfit))}</div><div class="kpi-sub">${marginPct}% Net Margin</div></div>
      <div class="kpi-card teal"><div class="kpi-label">Inventory Valuation</div><div class="kpi-value">Rs. ${money(invVal)}</div><div class="kpi-sub">Est. Retail: Rs. ${money(invSellVal)}</div></div>
    `;

    if ($("repLineChart")) $("repLineChart").innerHTML = buildFinancialSvgChart(series);

    const barBox = $("repBarChart");
    if (barBox) {
      const buckets = series.buckets;
      const maxB = Math.max(1000, ...buckets.flatMap(b => [b.revenue, b.expense]));
      const W = 560, H = 210, padL = 46, padR = 14, padT = 16, padB = 28;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const groupW = plotW / Math.max(1, buckets.length);
      const barW = Math.min(20, Math.max(6, groupW * 0.32));
      const bars = buckets.map((b, i) => {
        const cx = padL + i * groupW + groupW / 2;
        const rH = (b.revenue / maxB) * plotH;
        const eH = (b.expense / maxB) * plotH;
        return `
          <rect x="${(cx - barW - 2).toFixed(1)}" y="${(padT + plotH - rH).toFixed(1)}" width="${barW}" height="${rH.toFixed(1)}" rx="3" fill="#0284c7"><title>${safeText(b.label)} Income: Rs. ${money(b.revenue)}</title></rect>
          <rect x="${(cx + 2).toFixed(1)}" y="${(padT + plotH - eH).toFixed(1)}" width="${barW}" height="${eH.toFixed(1)}" rx="3" fill="#f97316"><title>${safeText(b.label)} Expense: Rs. ${money(b.expense)}</title></rect>
          <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#64748b" font-size="10">${safeText(b.label)}</text>
        `;
      }).join("");
      barBox.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="dash-chart-svg">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" />
        ${bars}
      </svg>`;
    }

    const tbody = $("repComparisonBody");
    if (tbody) {
      tbody.innerHTML = series.buckets.slice().reverse().map(b => {
        const m = b.revenue > 0 ? Math.round((b.profit / b.revenue) * 100) : 0;
        return `
          <tr>
            <td><strong>${safeText(b.label)}</strong></td>
            <td style="color:#0284c7;font-weight:700;">Rs. ${money(b.revenue)}</td>
            <td style="color:#ea580c;font-weight:700;">Rs. ${money(b.expense)}</td>
            <td style="color:${b.profit >= 0 ? "#059669" : "#dc2626"};font-weight:800;">${b.profit < 0 ? "-Rs. " : "Rs. "}${money(Math.abs(b.profit))}</td>
            <td><span class="badge-pill ${b.profit >= 0 ? "badge-ok" : "badge-low"}">${m}%</span></td>
          </tr>
        `;
      }).join("");
    }
  };

  if ($("repRangeSelect") && !$("repRangeSelect").dataset.bound) {
    $("repRangeSelect").dataset.bound = "1";
    $("repRangeSelect").addEventListener("change", renderReports);
  }
  window.renderReportsPage = renderReports;
  renderReports();
}

function initArchivePage() {
  if (currentModule !== "archive" || !$("arcTableBody")) return;
  const modLabels = {
    quotation: "Quotation", invoice: "Tax Invoice", proformaInvoice: "Proforma Invoice",
    purchaseOrder: "Purchase Order", deliveryChallan: "Delivery Challan", fbr: "FBR Invoice",
    salary: "Salary Slip", expense: "Expense Voucher", receipt: "Cash Receipt",
    cheque: "Cheque Print", attendance: "Attendance Sheet"
  };

  const renderArchive = () => {
    const hist = Array.isArray(managementData.docHistory) ? managementData.docHistory : [];
    const q = ($("arcSearch") ? $("arcSearch").value : "").trim().toLowerCase();
    const modFilter = ($("arcModuleFilter") ? $("arcModuleFilter").value : "all") || "all";
    const fromDate = $("arcFromDate") ? $("arcFromDate").value : "";
    const toDate = $("arcToDate") ? $("arcToDate").value : "";

    const filtered = hist.filter(d => {
      if (modFilter !== "all" && d.module !== modFilter) return false;
      if (fromDate && d.date && d.date < fromDate) return false;
      if (toDate && d.date && d.date > toDate) return false;
      if (!q) return true;
      const hay = `${d.number || ""} ${d.party || ""} ${d.module || ""} ${modLabels[d.module] || ""} ${d.itemsSummary || ""} ${d.status || ""}`.toLowerCase();
      return hay.includes(q);
    });

    if ($("arcTotalCount")) $("arcTotalCount").textContent = String(hist.length);
    if ($("arcInvCount")) $("arcInvCount").textContent = String(hist.filter(d => d.module === "invoice" || d.module === "fbr").length);
    if ($("arcQuoteCount")) $("arcQuoteCount").textContent = String(hist.filter(d => d.module === "quotation").length);
    if ($("arcPoCount")) $("arcPoCount").textContent = String(hist.filter(d => d.module === "purchaseOrder").length);

    $("arcTableBody").innerHTML = filtered.length ? filtered.map(d => {
      const page = ERP_MODULE_PAGES[d.module] || "index.html";
      const canRestore = !!d.snapshot;
      return `
        <tr>
          <td><strong>${safeText(d.number || "-")}</strong></td>
          <td><span class="badge-pill badge-ok">${safeText(modLabels[d.module] || d.module)}</span></td>
          <td>${safeText(d.date || "-")}</td>
          <td><strong>${safeText(d.party || "Customer / Party")}</strong>${d.itemsSummary ? `<div style="font-size:11px;color:#64748b;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeText(d.itemsSummary)}</div>` : ""}</td>
          <td><strong>Rs. ${money(d.total || 0)}</strong></td>
          <td><span class="badge-pill ${d.status === "PAID" || d.status === "APPROVED" ? "badge-ok" : "badge-warn"}">${safeText(d.status || "SAVED")}</span></td>
          <td class="no-print-mgmt" style="white-space:nowrap;">
            ${canRestore ? `<a href="${erpPageUrl(page)}?archiveId=${encodeURIComponent(d.id)}" class="btn-xs btn-success" style="text-decoration:none;display:inline-block;">Open &amp; Edit</a>` : `<a href="${erpPageUrl(page)}" class="btn-xs" style="text-decoration:none;display:inline-block;">Open Module</a>`}
            <button type="button" class="btn-xs btn-secondary" data-arc-view="${safeText(d.id)}">View</button>
            <button type="button" class="btn-xs btn-danger" data-arc-del="${safeText(d.id)}">Del</button>
          </td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:24px;">No archived documents match your filter. Use Print / Save PDF or "Save to Archive" inside any document module.</td></tr>`;
  };

  ["arcSearch", "arcModuleFilter", "arcFromDate", "arcToDate"].forEach(id => {
    const el = $(id);
    if (el && !el.dataset.bound) {
      el.dataset.bound = "1";
      el.addEventListener("input", renderArchive);
      el.addEventListener("change", renderArchive);
    }
  });

  if ($("arcTableBody") && !$("arcTableBody").dataset.bound) {
    $("arcTableBody").dataset.bound = "1";
    $("arcTableBody").addEventListener("click", e => {
      const viewId = e.target.dataset.arcView;
      const delId = e.target.dataset.arcDel;
      if (viewId) {
        const rec = (managementData.docHistory || []).find(d => d.id === viewId);
        if (!rec) return;
        const body = $("arcPreviewBody");
        if (body) {
          const items = rec.snapshot && Array.isArray(rec.snapshot.items) ? rec.snapshot.items : [];
          body.innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;font-size:13px;">
              <div><strong>Document #:</strong> ${safeText(rec.number)}</div>
              <div><strong>Module:</strong> ${safeText(modLabels[rec.module] || rec.module)}</div>
              <div><strong>Date:</strong> ${safeText(rec.date)}</div>
              <div><strong>Party:</strong> ${safeText(rec.party || "-")}</div>
              <div><strong>Status:</strong> ${safeText(rec.status || "SAVED")}</div>
              <div><strong>Total:</strong> Rs. ${money(rec.total || 0)}</div>
            </div>
            ${items.length ? `<table class="mgmt-table"><thead><tr><th>Description</th><th>Unit</th><th>Qty</th><th>Rate</th></tr></thead><tbody>${items.map(it => `<tr><td>${safeText(it.description)}</td><td>${safeText(it.unit)}</td><td>${fmtQty(getItemCalculation(it).qty)}</td><td>Rs. ${money(it.rate)}</td></tr>`).join("")}</tbody></table>` : `<p style="font-size:12.5px;color:#64748b;">${safeText(rec.itemsSummary || "Summary saved for this document.")}</p>`}
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              ${rec.snapshot ? `<a href="${erpPageUrl(ERP_MODULE_PAGES[rec.module])}?archiveId=${encodeURIComponent(rec.id)}" class="dash-qa-btn primary" style="background:#174a83;">Open &amp; Edit Document →</a>` : ""}
            </div>
          `;
          $("arcPreviewModal").classList.add("open");
        }
      } else if (delId) {
        const rec = (managementData.docHistory || []).find(d => d.id === delId);
        if (!rec || !confirm(`Move ${rec.number} to Recycle Bin?`)) return;
        moveToRecycleBin("docHistory", `Archive: ${rec.number} (${rec.party || rec.module})`, rec);
        managementData.docHistory = managementData.docHistory.filter(d => d.id !== delId);
        writeStorageState(true);
        renderArchive();
      }
    });
  }

  window.renderArchivePage = renderArchive;
  renderArchive();
}

function initHrPage() {
  if (currentModule !== "hr" || !$("hrEmpTableBody")) return;
  let editingEmpId = "";
  if ($("hrLeaveDate") && !$("hrLeaveDate").value) $("hrLeaveDate").value = getTodayIso();

  const clearEmpForm = () => {
    editingEmpId = "";
    ["hrEmpCode", "hrEmpName", "hrEmpDesig", "hrEmpDept", "hrEmpBank", "hrEmpBasic", "hrEmpHra", "hrEmpConv", "hrEmpMed", "hrEmpOtRate"].forEach(id => {
      if ($(id)) $(id).value = id.includes("Basic") ? "30000" : id.includes("OtRate") ? "250" : (id.includes("Hra") || id.includes("Conv") || id.includes("Med")) ? "0" : "";
    });
    if ($("hrEmpSaveBtn")) $("hrEmpSaveBtn").textContent = "+ Add Employee";
    if ($("hrEmpCancelBtn")) $("hrEmpCancelBtn").classList.add("hidden");
  };

  const renderHr = () => {
    const emps = managementData.hrEmployees || [];
    const leaves = managementData.hrLeaves || [];
    const q = ($("hrSearch") ? $("hrSearch").value : "").trim().toLowerCase();

    let totalPayroll = 0, totalOtPay = 0, totalDeduct = 0;
    const rows = emps.map(e => {
      const stats = getHrAttendanceStatsForEmp(e);
      const gross = (Number(e.basic) || 0) + (Number(e.hra) || 0) + (Number(e.conveyance) || 0) + (Number(e.medical) || 0) + (Number(e.special) || 0) + stats.overtimePay;
      const net = Math.max(0, gross - stats.absenceDeduction);
      totalPayroll += net;
      totalOtPay += stats.overtimePay;
      totalDeduct += stats.absenceDeduction;
      return { e, stats, gross, net };
    });

    if ($("hrKpiStaff")) $("hrKpiStaff").textContent = String(emps.length);
    if ($("hrKpiPayroll")) $("hrKpiPayroll").textContent = "Rs. " + money(totalPayroll);
    if ($("hrKpiOt")) $("hrKpiOt").textContent = "Rs. " + money(totalOtPay);
    if ($("hrKpiLeaves")) $("hrKpiLeaves").textContent = String(leaves.length);

    const filtered = rows.filter(r => !q || `${r.e.empId} ${r.e.name} ${r.e.designation} ${r.e.dept}`.toLowerCase().includes(q));
    $("hrEmpTableBody").innerHTML = filtered.length ? filtered.map(({ e, stats, net }) => `
      <tr>
        <td><strong>${safeText(e.empId || "-")}</strong></td>
        <td><strong>${safeText(e.name)}</strong><div style="font-size:11px;color:#64748b;">${safeText(e.designation || "")} • ${safeText(e.dept || "General")}</div></td>
        <td>Rs. ${money(e.basic || 0)}<div style="font-size:11px;color:#64748b;">Allow: Rs. ${money((Number(e.hra) || 0) + (Number(e.conveyance) || 0) + (Number(e.medical) || 0))}</div></td>
        <td>${stats.present}/${stats.workDays} days<div style="font-size:11px;color:#64748b;">OT: ${stats.otHours}h (+Rs. ${money(stats.overtimePay)})</div></td>
        <td><strong style="color:#059669;">Rs. ${money(net)}</strong>${stats.absenceDeduction ? `<div style="font-size:11px;color:#dc2626;">-Rs. ${money(stats.absenceDeduction)}</div>` : ""}</td>
        <td class="no-print-mgmt" style="white-space:nowrap;">
          <a href="${erpPageUrl("salary-slip.html?hrEmp=" + encodeURIComponent(e.id))}" class="btn-xs btn-success" style="text-decoration:none;display:inline-block;">Salary Slip</a>
          <button type="button" class="btn-xs" data-hr-edit="${safeText(e.id)}">Edit</button>
          <button type="button" class="btn-xs btn-danger" data-hr-del="${safeText(e.id)}">Del</button>
        </td>
      </tr>
    `).join("") : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:18px;">No employees found.</td></tr>`;

    if ($("hrLeaveEmpSelect")) {
      const prev = $("hrLeaveEmpSelect").value;
      $("hrLeaveEmpSelect").innerHTML = emps.map(e => `<option value="${safeText(e.id)}" ${e.id === prev ? "selected" : ""}>${safeText(e.name)} (${safeText(e.empId || "")})</option>`).join("");
    }

    if ($("hrLeaveTableBody")) {
      $("hrLeaveTableBody").innerHTML = leaves.length ? leaves.slice(0, 30).map(l => `
        <tr>
          <td>${safeText(l.date || "")}</td>
          <td><strong>${safeText(l.empName || "")}</strong></td>
          <td><span class="badge-pill ${l.type === "Overtime" ? "badge-ok" : "badge-warn"}">${safeText(l.type)}</span></td>
          <td>${l.type === "Overtime" ? `${l.hours || 0} hrs` : `${l.days || 1} day(s)`}</td>
          <td><span class="badge-pill ${l.status === "Approved" ? "badge-ok" : "badge-warn"}">${safeText(l.status || "Approved")}</span></td>
          <td class="no-print-mgmt"><button type="button" class="btn-xs btn-danger" data-leave-del="${safeText(l.id)}">Del</button></td>
        </tr>
      `).join("") : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:14px;">No leaves or overtime entries logged yet.</td></tr>`;
    }
  };

  if ($("hrEmpSaveBtn") && !$("hrEmpSaveBtn").dataset.bound) {
    $("hrEmpSaveBtn").dataset.bound = "1";
    $("hrEmpSaveBtn").addEventListener("click", () => {
      const name = ($("hrEmpName").value || "").trim();
      if (!name) { showErpToast("Employee name zaroori hai.", "warn"); return; }
      const obj = {
        id: editingEmpId || ("emp_" + Date.now()),
        empId: ($("hrEmpCode").value || "").trim() || getSequenceNumber("EMP"),
        name,
        designation: ($("hrEmpDesig").value || "").trim() || "Staff",
        dept: ($("hrEmpDept").value || "").trim() || "General",
        doj: getTodayIso(),
        bankAc: ($("hrEmpBank").value || "").trim(),
        basic: Math.max(0, Number($("hrEmpBasic").value) || 0),
        hra: Math.max(0, Number($("hrEmpHra").value) || 0),
        conveyance: Math.max(0, Number($("hrEmpConv").value) || 0),
        medical: Math.max(0, Number($("hrEmpMed").value) || 0),
        special: 0,
        otRate: Math.max(0, Number($("hrEmpOtRate").value) || 0),
        leaveQuota: 2,
        status: "Active"
      };
      if (!Array.isArray(managementData.hrEmployees)) managementData.hrEmployees = [];
      if (editingEmpId) {
        const idx = managementData.hrEmployees.findIndex(x => x.id === editingEmpId);
        if (idx !== -1) managementData.hrEmployees[idx] = Object.assign({}, managementData.hrEmployees[idx], obj);
      } else {
        managementData.hrEmployees.unshift(obj);
      }
      logErpActivity("HR Employee Saved", `${obj.name} (${obj.empId})`, "hr.html", "success");
      writeStorageState(true);
      clearEmpForm();
      renderHr();
      showErpToast("Employee saved to HR Directory.", "success");
    });
  }
  if ($("hrEmpCancelBtn")) $("hrEmpCancelBtn").onclick = clearEmpForm;
  if ($("hrSearch")) $("hrSearch").oninput = renderHr;

  if ($("hrLeaveSaveBtn") && !$("hrLeaveSaveBtn").dataset.bound) {
    $("hrLeaveSaveBtn").dataset.bound = "1";
    $("hrLeaveSaveBtn").addEventListener("click", () => {
      const empId = $("hrLeaveEmpSelect") ? $("hrLeaveEmpSelect").value : "";
      const emp = (managementData.hrEmployees || []).find(e => e.id === empId);
      if (!emp) { showErpToast("Pehle employee select karein.", "warn"); return; }
      const type = $("hrLeaveType").value || "Paid Leave";
      const qty = Math.max(0.5, Number($("hrLeaveQty").value) || 1);
      if (!Array.isArray(managementData.hrLeaves)) managementData.hrLeaves = [];
      managementData.hrLeaves.unshift({
        id: "lv_" + Date.now(),
        empId: emp.id,
        empName: emp.name,
        date: $("hrLeaveDate").value || getTodayIso(),
        type,
        days: type === "Overtime" ? 0 : qty,
        hours: type === "Overtime" ? qty : 0,
        status: $("hrLeaveStatus").value || "Approved",
        notes: ($("hrLeaveNotes").value || "").trim()
      });
      writeStorageState(true);
      renderHr();
      showErpToast(`${type} logged for ${emp.name}.`, "success");
    });
  }

  $("hrEmpTableBody").addEventListener("click", e => {
    const editId = e.target.dataset.hrEdit;
    const delId = e.target.dataset.hrDel;
    if (editId) {
      const emp = (managementData.hrEmployees || []).find(x => x.id === editId);
      if (!emp) return;
      editingEmpId = emp.id;
      $("hrEmpCode").value = emp.empId || "";
      $("hrEmpName").value = emp.name || "";
      $("hrEmpDesig").value = emp.designation || "";
      $("hrEmpDept").value = emp.dept || "";
      $("hrEmpBank").value = emp.bankAc || "";
      $("hrEmpBasic").value = emp.basic || 0;
      $("hrEmpHra").value = emp.hra || 0;
      $("hrEmpConv").value = emp.conveyance || 0;
      $("hrEmpMed").value = emp.medical || 0;
      $("hrEmpOtRate").value = emp.otRate || 0;
      $("hrEmpSaveBtn").textContent = "Update Employee";
      $("hrEmpCancelBtn").classList.remove("hidden");
    } else if (delId) {
      const emp = (managementData.hrEmployees || []).find(x => x.id === delId);
      if (!emp || !confirm(`Move ${emp.name} to Recycle Bin?`)) return;
      moveToRecycleBin("hrEmployees", `HR Staff: ${emp.name}`, emp);
      managementData.hrEmployees = managementData.hrEmployees.filter(x => x.id !== delId);
      writeStorageState(true);
      renderHr();
    }
  });

  if ($("hrLeaveTableBody")) {
    $("hrLeaveTableBody").addEventListener("click", e => {
      const delId = e.target.dataset.leaveDel;
      if (!delId) return;
      const lv = (managementData.hrLeaves || []).find(x => x.id === delId);
      if (!lv) return;
      moveToRecycleBin("hrLeaves", `HR Log: ${lv.empName} (${lv.type})`, lv);
      managementData.hrLeaves = managementData.hrLeaves.filter(x => x.id !== delId);
      writeStorageState(true);
      renderHr();
    });
  }

  window.renderHrPage = renderHr;
  renderHr();
}

// =====================================
// OPTIONAL BARCODE SYSTEM (Code 39 SVG, Label Print, Invoice Scanner)
// =====================================
const ERP_CODE39_MAP = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn"
};

function generateErpBarcode(sku) {
  const clean = String(sku || "").toUpperCase().replace(/[^A-Z0-9\-.$/+% ]/g, "");
  if (clean && clean.length >= 3) return clean;
  return "MR" + String(Date.now()).slice(-8);
}

function renderCode39Svg(text, height = 42) {
  const raw = "*" + String(text || "000").toUpperCase().replace(/[^A-Z0-9\-.$/+% ]/g, "") + "*";
  let x = 4;
  const narrow = 1.6;
  const wide = 4;
  const bars = [];
  for (let c = 0; c < raw.length; c++) {
    const pattern = ERP_CODE39_MAP[raw[c]] || ERP_CODE39_MAP["-"];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === "w" ? wide : narrow;
      if (i % 2 === 0) {
        bars.push(`<rect x="${x.toFixed(1)}" y="2" width="${w.toFixed(1)}" height="${height}" fill="#0f172a"/>`);
      }
      x += w;
    }
    x += narrow;
  }
  const totalW = Math.ceil(x + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${height + 6}" style="width:100%;max-width:220px;height:auto;display:block;margin:0 auto;">${bars.join("")}</svg>`;
}

function printBarcodeLabels(itemsList) {
  const list = (itemsList || []).filter(Boolean);
  if (!list.length) { showErpToast("No products to print labels for.", "warn"); return; }
  const cardsHtml = list.map(it => {
    const code = it.barcode || generateErpBarcode(it.sku);
    return `
      <div style="border:1px dashed #94a3b8;border-radius:6px;padding:10px 12px;text-align:center;background:#fff;page-break-inside:avoid;">
        <div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${safeText(it.name)}</div>
        ${renderCode39Svg(code, 40)}
        <div style="font-family:monospace;font-size:11px;font-weight:700;color:#334155;margin-top:2px;">${safeText(code)}</div>
        <div style="font-size:11px;color:#475569;margin-top:2px;">SKU: ${safeText(it.sku || "-")} · <strong>Rs. ${money(it.sellPrice || it.costPrice || 0)}</strong></div>
      </div>`;
  }).join("");
  const win = window.open("", "_blank", "width=820,height=640");
  if (!win) { showErpToast("Popup blocked — allow popups to print labels.", "warn"); return; }
  win.document.write(`<!DOCTYPE html><html><head><title>Barcode Labels</title>
    <style>body{font-family:Arial,sans-serif;margin:16px;background:#f8fafc;} .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;} @media print{body{background:#fff;margin:8px;} .no-p{display:none;}}</style>
    </head><body>
    <div class="no-p" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <strong>Barcode Labels (${list.length})</strong>
      <button onclick="window.print()" style="padding:8px 16px;background:#174a83;color:#fff;border:0;border-radius:6px;cursor:pointer;font-weight:700;">🖨️ Print Labels</button>
    </div>
    <div class="grid">${cardsHtml}</div>
    </body></html>`);
  win.document.close();
}

function initOptionalBarcodeSystem() {
  const enabled = Boolean(companyState && companyState.barcodeEnabled);

  // 1. Inventory page enhancements
  if (currentModule === "inventory" && $("invSku")) {
    let bcBox = $("invBarcodeWrap");
    if (enabled && !bcBox) {
      bcBox = document.createElement("div");
      bcBox.id = "invBarcodeWrap";
      bcBox.innerHTML = `
        <label>Barcode (Auto or Link Existing SKU)</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="invBarcode" placeholder="Scan or auto-generate" style="flex:1;margin-bottom:0;">
          <button type="button" id="invBarcodeAutoBtn" class="btn-secondary" style="width:auto;margin:0;padding:7px 10px;font-size:11px;">Auto</button>
          <button type="button" id="invBarcodeLinkBtn" class="btn-secondary" style="width:auto;margin:0;padding:7px 10px;font-size:11px;">Link SKU</button>
        </div>`;
      $("invSku").insertAdjacentElement("afterend", bcBox);
      $("invBarcodeAutoBtn").onclick = () => {
        $("invBarcode").value = generateErpBarcode("");
      };
      $("invBarcodeLinkBtn").onclick = () => {
        const sku = ($("invSku").value || "").trim();
        if (!sku) { showErpToast("Enter SKU first to link.", "warn"); return; }
        $("invBarcode").value = generateErpBarcode(sku);
      };
    } else if (bcBox) {
      bcBox.style.display = enabled ? "block" : "none";
    }

    const headerBtns = document.querySelector(".mgmt-header-bar .no-print-mgmt");
    let printAllBtn = $("invPrintAllLabelsBtn");
    if (enabled && headerBtns && !printAllBtn) {
      printAllBtn = document.createElement("button");
      printAllBtn.type = "button";
      printAllBtn.id = "invPrintAllLabelsBtn";
      printAllBtn.className = "btn-secondary";
      printAllBtn.textContent = "🏷️ Print All Barcode Labels";
      printAllBtn.onclick = () => printBarcodeLabels(managementData.inventory || []);
      headerBtns.appendChild(printAllBtn);
    } else if (printAllBtn) {
      printAllBtn.style.display = enabled ? "inline-flex" : "none";
    }
    if (typeof window.renderInventory === "function") window.renderInventory();
  }

  // 2. Sales Invoice direct barcode scanner
  if (currentModule === "invoice" && $("itemEditors")) {
    let scanBox = $("invBarcodeScannerWrap");
    if (enabled && !scanBox) {
      scanBox = document.createElement("div");
      scanBox.id = "invBarcodeScannerWrap";
      scanBox.style.cssText = "margin-bottom:10px;padding:8px 10px;border:1px dashed var(--primary);border-radius:8px;background:var(--primary-light);";
      scanBox.innerHTML = `
        <label style="margin:0 0 4px;font-weight:700;color:var(--primary);">📷 Barcode Scanner (Scan or Type SKU/Barcode + Enter)</label>
        <div style="display:flex;gap:6px;">
          <input id="invBarcodeScanInput" placeholder="Scan barcode here..." style="flex:1;margin:0;">
          <button type="button" id="invBarcodeScanAddBtn" style="width:auto;margin:0;padding:7px 12px;">Add</button>
        </div>`;
      $("itemEditors").insertAdjacentElement("beforebegin", scanBox);

      const handleScan = () => {
        const code = ($("invBarcodeScanInput").value || "").trim();
        if (!code) return;
        const invList = managementData.inventory || [];
        const prod = invList.find(p =>
          (p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) ||
          (p.sku && p.sku.toLowerCase() === code.toLowerCase())
        );
        if (!prod) {
          showErpToast(`No product found for barcode/SKU: ${code}`, "warn");
          $("invBarcodeScanInput").select();
          return;
        }
        const m = moduleData.invoice;
        if (!m || !Array.isArray(m.items)) return;
        const existing = m.items.find(it =>
          (it.barcode && prod.barcode && it.barcode.toLowerCase() === prod.barcode.toLowerCase()) ||
          (it.sku && prod.sku && it.sku.toLowerCase() === prod.sku.toLowerCase()) ||
          (it.description && prod.name && it.description.toLowerCase() === prod.name.toLowerCase())
        );
        if (existing) {
          existing.qty = (Number(existing.qty) || 0) + 1;
        } else {
          // Replace single empty placeholder row if present
          if (m.items.length === 1 && !String(m.items[0].description || "").trim() && !(Number(m.items[0].rate) > 0)) {
            m.items.pop();
          }
          m.items.push({
            description: prod.name,
            unit: prod.unit || "Pcs",
            qty: 1,
            rate: Number(prod.sellPrice) || Number(prod.costPrice) || 0,
            sku: prod.sku || "",
            barcode: prod.barcode || "",
            calcMode: "std",
            width: "",
            height: "",
            areaUnit: "ft"
          });
        }
        renderItems();
        updatePreview();
        saveData();
        $("invBarcodeScanInput").value = "";
        $("invBarcodeScanInput").focus();
        showErpToast(`Scanned: ${prod.name}`, "success");
      };

      $("invBarcodeScanAddBtn").onclick = handleScan;
      $("invBarcodeScanInput").addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleScan();
        }
      });
    } else if (scanBox) {
      scanBox.style.display = enabled ? "block" : "none";
    }
  }
}

function enhanceCompanyBrandingControls() {
  const compInput = $("companyName");
  if (compInput && compInput.tagName !== "TEXTAREA") {
    const ta = document.createElement("textarea");
    ta.id = compInput.id;
    ta.className = compInput.className;
    ta.placeholder = compInput.placeholder || "Your Business / Company Name";
    ta.rows = 2;
    ta.value = compInput.value || "";
    ta.style.resize = "vertical";
    compInput.replaceWith(ta);

    const hint = document.createElement("div");
    hint.style.cssText = "font-size:10px;color:#64748b;margin:-4px 0 8px;";
    hint.textContent = "Tip: Enter ya Ctrl+Shift+Enter se nayi line, Space se fasla adjust karein.";
    ta.insertAdjacentElement("afterend", hint);

    ta.addEventListener("keydown", e => {
      if (e.key === "Enter" && e.ctrlKey && e.shiftKey) {
        e.preventDefault();
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        ta.value = ta.value.slice(0, start) + "\n" + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = start + 1;
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }

  const logoFile = $("logoFile");
  if (logoFile && !$("logoSizeRange")) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "margin:6px 0 8px;";
    const currentH = Math.max(30, Math.min(160, Number(companyState.logoSize) || 70));
    wrap.innerHTML = `
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Logo Size (Header)</span>
        <strong id="logoSizeVal" style="font-size:11px;color:var(--primary);">${currentH}px</strong>
      </label>
      <input type="range" id="logoSizeRange" min="30" max="150" value="${currentH}">
    `;
    logoFile.insertAdjacentElement("afterend", wrap);
    $("logoSizeRange").addEventListener("input", function () {
      const val = Math.max(30, Math.min(150, Number(this.value) || 70));
      if ($("logoSizeVal")) $("logoSizeVal").textContent = val + "px";
      companyState.logoSize = val;
      document.documentElement.style.setProperty("--erp-logo-height", val + "px");
      syncCompanyStateFromDom();
      writeStorageState();
      updatePreview();
    });
  }
}

function initPage() {
  enhanceCompanyBrandingControls();
  bindResetControls();
  loadData();
  if (companyState && companyState.brandColor) {
    document.documentElement.style.setProperty("--primary", companyState.brandColor);
  }
  normalizeAllItems();
  initCounters();
  if ($("companyName")) {
    populateDropdowns();
    renderDirectory();
    ensureQuotationAttachmentUI();
    initProductionEvents();
    syncModuleInputsToState();
    renderItems();
    updatePreview();
    bindEditorEvents();
    applyUrlQueryHandoffs();
    initHrHelpersOnDocPages();
  } else {
    renderExecutiveDashboard();
    initInventoryPage();
    initInventorySmartUpgrades();
    initAccountsPage();
    initCrmPage();
    initReportsPage();
    initArchivePage();
    initHrPage();
  }
  window.addEventListener("beforeprint", () => { if ($("companyName")) recordDocumentHistory(); });
  injectEnterpriseShell();
  initOptionalBarcodeSystem();
  applyErpLanguage(getErpLang());
  installPrintPreviewTool();
  installSaveToArchiveButton();
  installPdfCorrectionTool();
  erpPendingRestorePromise = restorePendingErpPdf();
  registerPwaShell();
  hydrateFromIndexedDb();
}

const ERP_DEMO_MODE_KEY = "erp_demo_mode";
const ERP_PRE_DEMO_SNAPSHOT_KEY = "erp_pre_demo_snapshot";

function updateDemoModeButtons() {
  const isDemo = localStorage.getItem(ERP_DEMO_MODE_KEY) === "1";
  const loadBtn = $("dashLoadDemoBtn");
  const clearBtn = $("dashClearDemoBtn");
  const banner = $("erpDemoBanner");
  const pill = $("erpDemoPill");
  if (loadBtn) loadBtn.classList.toggle("hidden", isDemo);
  if (clearBtn) clearBtn.classList.toggle("hidden", !isDemo);
  if (banner) banner.classList.toggle("hidden", !isDemo);
  if (pill) pill.classList.toggle("hidden", !isDemo);
  document.body.classList.toggle("erp-demo-active", isDemo);
}

function loadErpSampleData() {
  if (localStorage.getItem(ERP_DEMO_MODE_KEY) === "1") {
    showErpToast("Sample demo data pehle se loaded hai.", "info");
    return;
  }
  try {
    const currentSnapshot = {
      schemaVersion: APP_CONFIG.schemaVersion,
      company: companyState,
      customers,
      suppliers,
      moduleData,
      managementData,
      recycleBin
    };
    localStorage.setItem(ERP_PRE_DEMO_SNAPSHOT_KEY, JSON.stringify(currentSnapshot));
  } catch (e) {}

  const daysAgoIso = days => {
    const d = new Date(Date.now() - days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  if (!companyState.name) companyState.name = "Al-Noor Commercial Traders";
  customers = [
    { id: "cust_demo_1", name: "Crescent Textile Mills", phone: "0300-8451234", email: "accounts@crescent.pk", address: "Industrial Area, Lahore", ntn: "4120512-8" },
    { id: "cust_demo_2", name: "PakTech Engineering", phone: "0321-4456789", email: "procurement@paktech.pk", address: "Site Area, Karachi", ntn: "3310098-4" },
    { id: "cust_demo_3", name: "Metro Retail Group", phone: "0333-9876543", email: "billing@metroretail.pk", address: "Blue Area, Islamabad", ntn: "1189452-1" }
  ];
  suppliers = [
    { id: "sup_demo_1", name: "Prime Raw Materials Ltd", phone: "0301-2233445", email: "sales@primeraw.pk", address: "Gujranwala", ntn: "7788991-2" }
  ];

  managementData = createDefaultManagementData();
  managementData.inventory = [
    { id: "inv_d1", sku: "SKU-101", name: "Industrial Aluminum Profile", category: "Hardware", unit: "Pcs", qty: 120, reorderLevel: 25, costPrice: 1400, sellPrice: 2100, warehouse: "Main Warehouse", isDeleted: false },
    { id: "inv_d2", sku: "SKU-102", name: "Tempered Safety Glass 8mm", category: "Glass", unit: "Sq.Ft", qty: 8, reorderLevel: 20, costPrice: 450, sellPrice: 720, warehouse: "Main Warehouse", isDeleted: false },
    { id: "inv_d3", sku: "SKU-103", name: "Heavy Duty Packaging Carton", category: "Supplies", unit: "Carton", qty: 5, reorderLevel: 15, costPrice: 320, sellPrice: 480, warehouse: "Store Room", isDeleted: false },
    { id: "inv_d4", sku: "SKU-104", name: "Stainless Steel Hinges Set", category: "Hardware", unit: "Box", qty: 65, reorderLevel: 15, costPrice: 850, sellPrice: 1350, warehouse: "Main Warehouse", isDeleted: false }
  ];

  managementData.accounts = [
    { id: "acc_d1", date: daysAgoIso(52), type: "receipt", partyType: "customer", partyName: "Crescent Textile Mills", method: "Bank Transfer", refNo: "INV-101", amount: 145000, notes: "Sample Q1 order payment" },
    { id: "acc_d2", date: daysAgoIso(45), type: "expense", partyType: "supplier", partyName: "Prime Raw Materials Ltd", method: "Bank Transfer", refNo: "EXP-201", amount: 62000, notes: "Raw material & freight" },
    { id: "acc_d3", date: daysAgoIso(25), type: "receipt", partyType: "customer", partyName: "PakTech Engineering", method: "Cheque", refNo: "INV-102", amount: 210000, notes: "Project phase 1 invoice" },
    { id: "acc_d4", date: daysAgoIso(18), type: "expense", partyType: "supplier", partyName: "Office & Utilities", method: "Cash", refNo: "EXP-202", amount: 48000, notes: "Monthly electricity & rent" },
    { id: "acc_d5", date: daysAgoIso(5), type: "receipt", partyType: "customer", partyName: "Metro Retail Group", method: "Online", refNo: "INV-103", amount: 285000, notes: "Bulk retail supply" },
    { id: "acc_d6", date: daysAgoIso(2), type: "receivable", partyType: "customer", partyName: "Crescent Textile Mills", method: "Invoice", refNo: "INV-104", amount: 95000, notes: "Pending 15-day credit invoice" }
  ];

  managementData.docHistory = [
    { id: "doc_d1", module: "invoice", number: "INV-101", date: daysAgoIso(52), party: "Crescent Textile Mills", total: 145000, status: "PAID", itemsCount: 2, itemsSummary: "Aluminum Profile, Hinges Set", isDeleted: false },
    { id: "doc_d2", module: "invoice", number: "INV-102", date: daysAgoIso(25), party: "PakTech Engineering", total: 210000, status: "PAID", itemsCount: 3, itemsSummary: "Tempered Safety Glass 8mm", isDeleted: false },
    { id: "doc_d3", module: "invoice", number: "INV-103", date: daysAgoIso(5), party: "Metro Retail Group", total: 285000, status: "PAID", itemsCount: 4, itemsSummary: "Commercial Hardware Batch", isDeleted: false },
    { id: "doc_d4", module: "invoice", number: "INV-104", date: daysAgoIso(2), party: "Crescent Textile Mills", total: 95000, status: "UNPAID", itemsCount: 2, itemsSummary: "Stainless Steel Hinges Set", isDeleted: false },
    { id: "doc_d5", module: "quotation", number: "QT-205", date: daysAgoIso(3), party: "PakTech Engineering", total: 175000, status: "SENT", itemsCount: 3, itemsSummary: "Warehouse Partition Supply", isDeleted: false }
  ];

  managementData.productionJobs = [
    { id: "job_d1", jobNumber: "JC-101", startDate: daysAgoIso(10), targetDate: daysAgoIso(1), refNo: "INV-103", clientName: "Metro Retail Group", productName: "Aluminum Display Frames", orderQty: 50, orderUnit: "Pcs", priority: "High", stage: "Completed", supervisor: "Bilal Ahmed", notes: "Delivered & QC passed", bom: [] },
    { id: "job_d2", jobNumber: "JC-102", startDate: daysAgoIso(4), targetDate: "", refNo: "INV-104", clientName: "Crescent Textile Mills", productName: "Custom Glass Partitions", orderQty: 25, orderUnit: "Pcs", priority: "Normal", stage: "In Production", supervisor: "Bilal Ahmed", notes: "Cutting & polishing in progress", bom: [] },
    { id: "job_d3", jobNumber: "JC-103", startDate: daysAgoIso(1), targetDate: "", refNo: "QT-205", clientName: "PakTech Engineering", productName: "Heavy Steel Brackets", orderQty: 100, orderUnit: "Pcs", priority: "Normal", stage: "Queued", supervisor: "Usman Tariq", notes: "Awaiting raw material", bom: [] }
  ];

  managementData.crmLeads = [
    { id: "crm_d1", name: "Al-Fatah Builders", phone: "0300-5566778", email: "", city: "Lahore", dealTitle: "Commercial Mall Glazing", value: 450000, stage: "Negotiation", followUpDate: getTodayIso(), notes: "Sample approved" },
    { id: "crm_d2", name: "Horizon Logistics", phone: "0322-9988776", email: "", city: "Karachi", dealTitle: "Warehouse Racking Supply", value: 320000, stage: "Won", followUpDate: daysAgoIso(3), notes: "PO received" }
  ];

  managementData.activityLog = [
    { id: "act_d1", title: "Demo Data Loaded", detail: "Sample Invoices, Stock, Production & CRM populated", href: "index.html", level: "success", time: new Date().toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" }) },
    { id: "act_d2", title: "Saved INV-103", detail: "Metro Retail Group • Rs. 285,000.00", href: "invoice.html", level: "success", time: daysAgoIso(5) },
    { id: "act_d3", title: "Low Stock Alert", detail: "Tempered Safety Glass 8mm (8 Sq.Ft left)", href: "inventory.html", level: "warn", time: daysAgoIso(1) }
  ];

  localStorage.setItem(ERP_DEMO_MODE_KEY, "1");
  writeStorageState(true);
  refreshActiveModuleUi();
  updateDemoModeButtons();
  showErpToast("Sample Demo Data loaded! Graphs, KPIs & Alerts ab live hain.", "success");
}

function clearErpDemoData() {
  if (!confirm("Kya aap Demo Data clear karke apna pehle wala clean workspace wapas lana chahte hain?")) return;
  const rawPrev = localStorage.getItem(ERP_PRE_DEMO_SNAPSHOT_KEY);
  if (rawPrev) {
    try {
      const prev = JSON.parse(rawPrev);
      applyParsedState(prev);
      localStorage.removeItem(ERP_PRE_DEMO_SNAPSHOT_KEY);
    } catch (e) {
      managementData = createDefaultManagementData();
    }
  } else {
    customers = [];
    suppliers = [];
    managementData = createDefaultManagementData();
  }
  localStorage.removeItem(ERP_DEMO_MODE_KEY);
  writeStorageState(true);
  refreshActiveModuleUi();
  updateDemoModeButtons();
  showErpToast("Demo data cleared!", "info");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPage);
} else {
  initPage();
}
