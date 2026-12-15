self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const nombre of await caches.keys()) await caches.delete(nombre)
      await self.registration.unregister()
      for (const ventana of await self.clients.matchAll({ type: 'window' })) await ventana.navigate(ventana.url)
    })(),
  )
})
