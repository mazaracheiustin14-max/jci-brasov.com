/* Service worker al aplicației JCI Business, scope /app/: DOAR notificări push și apăsarea pe notificare.
   Nu are handler de fetch și nu ține nimic în cache (nici pagini, nici date); nu atinge paginile publice ale site-ului.
   Conținutul notificărilor e generic, trimis de server (worker/push.js), fără date personale. */
function pushUrl(u) {
  return typeof u === "string" && /^\/app(#[a-z]+)?$/.test(u) ? u : "/app";
}
self.addEventListener("push", function (event) {
  var d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    d = {};
  }
  var title = typeof d.title === "string" && d.title ? d.title.slice(0, 100) : "JCI Business";
  var opts = {
    body: typeof d.body === "string" ? d.body.slice(0, 200) : "",
    icon: "/app/icon-192.png",
    data: { url: pushUrl(d.url) },
  };
  if (typeof d.tag === "string" && d.tag) opts.tag = d.tag.slice(0, 40);
  event.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = pushUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        try {
          if (new URL(list[i].url).pathname.indexOf("/app") === 0) {
            list[i].postMessage({ go: url });
            return list[i].focus();
          }
        } catch (e) {}
      }
      return self.clients.openWindow(url);
    }),
  );
});
