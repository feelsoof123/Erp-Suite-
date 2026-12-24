const CACHE_NAME = "erp-suite-v3.3";
const NAVIGATION_TIMEOUT_MS = 3500;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.json",
  "./favicon.ico",
  "./assets/css/erp-style.css",
  "./assets/js/erp-core.js",
  "./assets/images/Developer.png",
  "./assets/icons/favicon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./pages/reports.html",
  "./pages/archive.html",
  "./pages/hr.html",
  "./pages/quotation.html",
  "./pages/invoice.html",
  "./pages/proforma-invoice.html",
  "./pages/purchase-order.html",
  "./pages/delivery-challan.html",
  "./pages/fbr-invoice.html",
  "./pages/production.html",
  "./pages/inventory.html",
  "./pages/crm.html",
  "./pages/accounts.html",
  "./pages/salary-slip.html",
  "./pages/expense-voucher.html",
  "./pages/cash-receipt.html",
  "./pages/cheque-print.html",
  "./pages/attendance-sheet.html"
];

const PDF_CDN_URLS = [
  "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
];

function unwrapRedirectedResponse(response) {
  if (!response || !response.redirected) return Promise.resolve(response);
  return response.clone().arrayBuffer().then(body =>
    new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    })
  );
}

function normalizeCacheUrl(urlStr) {
  const url = new URL(urlStr, self.location.href);
  url.hash = "";
  url.search = "";
  return url.href;
}

async function precacheAsset(cache, assetPath) {
  const url = new URL(assetPath, self.registration.scope).href;
  try {
    const req = new Request(url, { cache: "reload" });
    const res = await fetch(req);
    if (res && res.ok) {
      const cleanRes = await unwrapRedirectedResponse(res);
      await cache.put(url, cleanRes);
      return true;
    }
  } catch (err) {
    console.warn("SW precache skipped:", assetPath, err && err.message ? err.message : err);
  }
  return false;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const results = await Promise.all(CORE_ASSETS.map(asset => precacheAsset(cache, asset)));
    // Activate immediately on fresh install (or if old cache was missing/broken)
    // Existing controlled tabs also receive SKIP_WAITING when user clicks Update & Reload.
    const indexCached = await cache.match(new URL("./index.html", self.registration.scope).href);
    if (indexCached && results.some(Boolean)) {
      const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
      if (clientsList.length === 0) {
        self.skipWaiting();
      }
    }
  })());
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function matchCached(request) {
  const cache = await caches.open(CACHE_NAME);
  let cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;

  // Handle legacy root module URLs cached/bookmarked before pages/ folder move
  try {
    const url = new URL(request.url);
    const scopePath = new URL(self.registration.scope).pathname;
    if (url.pathname.startsWith(scopePath)) {
      const rel = url.pathname.slice(scopePath.length);
      if (rel && !rel.includes("/") && rel.endsWith(".html") && rel !== "index.html" && rel !== "404.html") {
        const moved = await cache.match(new URL("./pages/" + rel, self.registration.scope).href, { ignoreSearch: true });
        if (moved) return moved;
      }
      if (rel === "" || rel === "/") {
        const rootIdx = await cache.match(new URL("./index.html", self.registration.scope).href, { ignoreSearch: true });
        if (rootIdx) return rootIdx;
      }
    }
  } catch (e) {}
  return undefined;
}

async function handleNavigationRequest(event) {
  const cache = await caches.open(CACHE_NAME);
  const indexUrl = new URL("./index.html", self.registration.scope).href;
  try {
    const response = await fetchWithTimeout(event.request, NAVIGATION_TIMEOUT_MS);
    if (response && response.status === 200) {
      const clean = await unwrapRedirectedResponse(response);
      cache.put(normalizeCacheUrl(event.request.url), clean.clone()).catch(() => {});
      return response;
    }
    // If server returned 404/5xx (e.g., offline proxy or legacy path), fall back to cache
    const fallback = await matchCached(event.request);
    if (fallback) return fallback;
    if (response && response.status >= 500) {
      const idx = await cache.match(indexUrl, { ignoreSearch: true });
      if (idx) return idx;
    }
    return response;
  } catch (err) {
    const cached = await matchCached(event.request);
    if (cached) return cached;
    const idx = await cache.match(indexUrl, { ignoreSearch: true });
    if (idx) return idx;
    const root = await cache.match(self.registration.scope, { ignoreSearch: true });
    if (root) return root;
    return new Response(
      "<!DOCTYPE html><html><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>ERP Suite Offline</title></head><body style='font-family:sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;'><div><h2>ERP Suite Offline Cache Not Ready</h2><p style='color:#94a3b8;'>Ek dafa internet connect karke app ko reload karein taake tamam offline files save ho jayein.</p><button onclick='location.reload()' style='padding:10px 18px;border:0;border-radius:8px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;'>Retry</button></div></body></html>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

async function handleAssetRequest(event, isAllowedCdn) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await matchCached(event.request);

  const networkPromise = fetch(event.request)
    .then(async response => {
      if (response && (response.status === 200 || (isAllowedCdn && response.type === "opaque"))) {
        const key = isAllowedCdn ? event.request : normalizeCacheUrl(event.request.url);
        const clean = await unwrapRedirectedResponse(response);
        await cache.put(key, clean.clone());
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const netRes = await networkPromise;
  if (netRes) return netRes;
  return Response.error();
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isAllowedCdn = PDF_CDN_URLS.includes(url.href);
  if (url.origin !== self.location.origin && !isAllowedCdn) return;

  if (event.request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(event));
    return;
  }

  event.respondWith(handleAssetRequest(event, isAllowedCdn));
});
