const CACHE_NAME = "erp-suite-v3.2";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./reports.html",
  "./archive.html",
  "./hr.html",
  "./erp-style.css",
  "./erp-core.js",
  "./manifest.json",
  "./favicon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./404.html",
  "./quotation.html",
  "./invoice.html",
  "./proforma-invoice.html",
  "./purchase-order.html",
  "./delivery-challan.html",
  "./fbr-invoice.html",
  "./production.html",
  "./inventory.html",
  "./crm.html",
  "./accounts.html",
  "./salary-slip.html",
  "./expense-voucher.html",
  "./cash-receipt.html",
  "./cheque-print.html",
  "./attendance-sheet.html"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

const PDF_CDN_URLS = [
  "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
];

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isAllowedCdn = PDF_CDN_URLS.includes(url.href);
  if (url.origin !== self.location.origin && !isAllowedCdn) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
        }
        return Response.error();
      })
  );
});
