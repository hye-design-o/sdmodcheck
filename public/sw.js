/* Build injects the complete immutable asset list. No user files are cached. */
const PREFIX =
  "stardew-shell-" + encodeURIComponent(self.registration.scope) + "-";
const CACHE = PREFIX + "__VERSION__";
const ASSETS = __ASSETS__.map(
  (path) => new URL(path, self.registration.scope).href,
);
const INDEX = new URL("index.html", self.registration.scope).href;
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin)
    return;
  if (
    event.request.mode === "navigate" &&
    url.href.startsWith(self.registration.scope)
  ) {
    event.respondWith(
      caches
        .open(CACHE)
        .then((cache) => cache.match(INDEX))
        .then((hit) => hit || fetch(event.request)),
    );
  } else if (ASSETS.includes(url.href)) {
    event.respondWith(
      caches
        .open(CACHE)
        .then((cache) => cache.match(event.request, { ignoreVary: true }))
        .then((hit) => hit || fetch(event.request)),
    );
  }
});
