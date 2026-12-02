// Cloudflare Pages Function. _routes.json limits it to the paths below, so every other
// request is served straight from static assets.
//  - /downloads/<file> streams installers from the R2 bucket bound as DOWNLOADS (when bound),
//    so installers over Pages' 25 MiB file limit keep their URLs on the site.
//  - LEGACY_APPCAST sends old app builds to the feed they can still verify.
// Set to { path: "/appcast.xml", userAgent: /^App\/1\.0\.[0-3] Sparkle\//, to: "/appcast-legacy.xml" } only if old builds need a legacy feed.
const LEGACY_APPCAST = null;

// /careers was removed (Brad 2026-12-02). Answer it here with the normal 404 page, without asking
// the asset layer, which still holds a stale copy of the old careers page.
const REMOVED_PATHS = new Set(['/careers', '/careers/']);

async function removedPage(env, url) {
  let page = await env.ASSETS.fetch(new Request(new URL('/404.html', url)));
  if (page.status >= 300 && page.status < 400) page = await env.ASSETS.fetch(new Request(new URL(page.headers.get('location') || '/404', url)));
  return new Response(page.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (REMOVED_PATHS.has(url.pathname)) return removedPage(env, url);
  const path = url.pathname;

  if (LEGACY_APPCAST && path === LEGACY_APPCAST.path && LEGACY_APPCAST.userAgent.test(request.headers.get('user-agent') || '')) {
    return Response.redirect(new URL(LEGACY_APPCAST.to, url).toString(), 307);
  }

  if (path.startsWith('/downloads/') && env.DOWNLOADS && path.length > '/downloads/'.length) {
    const key = decodeURIComponent(path.slice('/downloads/'.length));
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    const object = await env.DOWNLOADS.get(key, { range: request.headers, onlyIf: request.headers });
    if (object === null) return next();
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('content-disposition', 'attachment');
    headers.set('cache-control', 'public, max-age=3600');
    if (/\.dmg$/i.test(key)) headers.set('content-type', 'application/x-apple-diskimage');
    else if (/\.zip$/i.test(key)) headers.set('content-type', 'application/zip');
    headers.set('x-content-type-options', 'nosniff');
    if (!('body' in object)) return new Response(null, { status: 304, headers });
    let status = 200;
    if (object.range && request.headers.has('range')) {
      const { offset = 0, length = object.size - offset } = object.range;
      headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
      headers.set('content-length', String(length));
      status = 206;
    } else {
      headers.set('content-length', String(object.size));
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { status, headers });
  }

  return next();
}
