/* Lets the app open without internet.
   Online: always the newest version. Offline or very slow: the saved version. */
const PREFIX = "money-control-";
const CACHE = PREFIX + "v33";
const FILES = ["./", "manifest.json", "icon-gold-192.png", "icon-gold-512.png"];

self.addEventListener("install", function (ev) {
  ev.waitUntil(caches.open(CACHE)
    .then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); })); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (ev) {
  /* other apps on the same github.io address have their own caches: touch only ours */
  ev.waitUntil(caches.keys()
    .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (ev) {
  let req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  let path = new URL(req.url).pathname;
  let isApp = req.mode === "navigate" && /\/(index\.html)?$/.test(path);
  let key = isApp ? "./" : req;
  let fresh = fetch(isApp ? new Request(req.url, { cache: "no-cache" }) : req).then(function (res) {
    if (!res.ok) return res;
    let copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(key, copy); }).then(function () { return res; }, function () { return res; });
  });
  let saved = function () { return caches.open(CACHE).then(function (c) { return c.match(key); }); };
  let slow = new Promise(function (ok) { setTimeout(ok, 4000); }).then(saved).then(function (r) { return r || fresh; });
  ev.respondWith(Promise.race([fresh, slow]).catch(function () {
    return saved().then(function (r) { return r || Response.error(); });
  }));
});
