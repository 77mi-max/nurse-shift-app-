self.addEventListener("install",e=>{
    e.waitUntil(
      caches.open("shift").then(c=>{
        return c.addAll([
          "./",
          "./index.html",
          "./script.js",
          "./manifest.json"
        ]);
      })
    );
  });
  
  self.addEventListener("fetch",e=>{
    e.respondWith(
      caches.match(e.request).then(r=>r||fetch(e.request))
    );
  });