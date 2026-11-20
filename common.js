// Shared helpers for the public site and the admin page.
window.AZCL = (() => {
  const cfg = window.AZCL_CONFIG || {};
  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !/YOUR-/.test(cfg.SUPABASE_URL + cfg.SUPABASE_ANON_KEY));
  const sb = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function normUrl(v) {
    v = (v || "").trim();
    if (!v) return "";
    if (!/^https?:\/\//i.test(v)) v = "https://" + v;
    try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href : null; } catch { return null; }
  }
  const safeHref = v => (/^https?:\/\//i.test(v || "") ? v : null);
  const fileUrl = p => (p && cfg.SUPABASE_URL) ? `${cfg.SUPABASE_URL}/storage/v1/object/public/uploads/${p.split("/").map(encodeURIComponent).join("/")}` : null;
  const initials = name => (name || "?").split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).slice(0, 2).map(w => w.replace(/^[^A-Za-z0-9]+/, "")[0]).join("").toUpperCase();
  function parseDate(s) { const [y, m, d] = (s || "").split("-").map(Number); return y ? new Date(y, m - 1, d) : null; }
  function todayStr() {
    // Arizona time (no daylight saving), so "upcoming" flips at midnight in AZ.
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Phoenix", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    return p;
  }
  function fmtTime(t) { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; }
  function fmtDate(s) { const d = parseDate(s); return d ? d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : ""; }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));

  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); if (!t) return;
    t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
  }

  const IMG_TYPES = ["image/png", "image/jpeg", "image/webp"];
  async function upload(folder, file, allowPdf) {
    const ok = IMG_TYPES.concat(allowPdf ? ["application/pdf"] : []);
    if (!ok.includes(file.type)) throw new Error(allowPdf ? "Upload a PNG, JPG, WebP or PDF file." : "Upload a PNG, JPG or WebP image.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Files must be 5 MB or smaller.");
    const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" }[file.type];
    const path = `${folder}/${uuid()}.${ext}`;
    const { error } = await sb.storage.from("uploads").upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return path;
  }

  const VENDOR_CATS = ["Bags", "Boards", "Bags & Boards", "Apparel & Custom Design", "Events & Rentals", "Other"];
  const FORMATS = ["Singles", "Doubles", "Blind Draw / SWAP", "Other"];
  const SPONSOR_ROLES = ["Title sponsor", "Presenting sponsor", "Venue", "Pre-party", "Trophy sponsor", "Sponsor", "Vendor"];

  return { cfg, configured, sb, $, esc, normUrl, safeHref, fileUrl, initials, parseDate, todayStr, fmtTime, fmtDate, uuid, toast, upload, VENDOR_CATS, FORMATS, SPONSOR_ROLES };
})();

// Brand icons (Simple Icons, CC0) for social links on directory cards.
window.AZCL.ICONS = {
 "facebook": {
  "label": "Facebook",
  "color": "#0866FF",
  "path": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"
 },
 "instagram": {
  "label": "Instagram",
  "color": "#E4405F",
  "path": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"
 },
 "tiktok": {
  "label": "TikTok",
  "color": "currentColor",
  "path": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"
 },
 "youtube": {
  "label": "YouTube",
  "color": "#FF0000",
  "path": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
 }
};

// Anonymous traffic stats for the admin Traffic tab. No cookies; the visitor id is a random
// code kept in this browser only, so returning visitors aren't double-counted.
window.AZCL.track = (() => {
  const { sb } = window.AZCL;
  let visitor = null;
  try { visitor = localStorage.getItem("azcl_vid"); if (!visitor) { visitor = window.AZCL.uuid(); localStorage.setItem("azcl_vid", visitor); } } catch { visitor = null; }
  const w = Math.min(screen.width || innerWidth, innerWidth);
  const device = /iPad|Tablet/i.test(navigator.userAgent) || (w >= 600 && w < 1024 && navigator.maxTouchPoints > 0) ? "tablet" : (w < 600 || /Mobi|Android/i.test(navigator.userAgent)) ? "mobile" : "desktop";
  const inApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let ref = null;
  try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== location.host) ref = r.host.replace(/^www\./, "").slice(0, 120); } catch {}
  let last = "";
  return (kind, name, target) => {
    if (!sb || /localhost|127\.0\.0\.1/.test(location.hostname)) return;
    const key = kind + name + (target || "");
    if (kind === "view" && key === last) return;   // ignore repeat views of the same screen
    if (kind === "view") last = key;
    sb.from("site_events").insert({ kind, name: String(name).slice(0, 40), target: target ? String(target).slice(0, 80) : null, ref, device, in_app: inApp, visitor }).then(() => {}, () => {});
    ref = null;                                     // count the referring site once per visit
  };
})();
