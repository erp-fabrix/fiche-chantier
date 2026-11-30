// Service worker de l'appli « Fiche chantier » : l'appli s'ouvre même sans réseau.
// Page (index.html) : réseau d'abord (les mises à jour arrivent seules), sinon la copie gardée.
// Autres fichiers (manifest, icônes) : copie gardée d'abord, sinon réseau.
// version.json n'est jamais gardé : c'est lui qui dit à l'appli qu'une nouvelle version existe.
// À chaque modification : VERSION ci-dessous = 'fiche-chantier-v<n°>' avec le n° de VERSION_APPLI (index.html) et de version.json.
var VERSION = 'fiche-chantier-v3';
var FICHIERS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png'];

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FICHIERS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
    e.waitUntil(caches.keys().then(function (cles) {
        return Promise.all(cles.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;
    var url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (/\/version\.json$/.test(url.pathname)) return;   // toujours le réseau
    var estPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
    if (estPage) {
        var copieGardee = function () { return caches.match('./index.html').then(function (r) { return r || caches.match('./'); }); };
        e.respondWith(fetch(req).then(function (rep) {
            if (rep && rep.ok) {
                var copie = rep.clone();
                caches.open(VERSION).then(function (c) { c.put('./index.html', copie); });
                return rep;
            }
            return copieGardee().then(function (r) { return r || rep; });   // erreur du serveur : la copie gardée si elle existe
        }).catch(copieGardee));
        return;
    }
    e.respondWith(caches.match(req).then(function (r) {
        return r || fetch(req).then(function (rep) {
            if (rep && rep.ok) {
                var copie = rep.clone();
                caches.open(VERSION).then(function (c) { c.put(req, copie); });
            }
            return rep;
        });
    }));
});
