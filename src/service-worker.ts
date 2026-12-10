/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Speichert nur die App-Oberfläche (Build-Dateien, Icons) zwischen – keine Daten offline.
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `oberflaeche-${version}`;
const abs = (p: string) => (p.startsWith('/') ? p : `/${p}`);
const ASSETS = new Set(
	[...immutable.map((f) => f.path), ...assets.map((f) => String(f.path))]
		.map(abs)
		.filter((p) => !p.endsWith('.webmanifest') && !p.endsWith('robots.txt'))
);

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll([...ASSETS]))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;
	const url = new URL(event.request.url);
	if (url.origin !== sw.location.origin || !ASSETS.has(url.pathname)) return;
	event.respondWith(caches.match(event.request).then((cached) => cached ?? fetch(event.request)));
});
