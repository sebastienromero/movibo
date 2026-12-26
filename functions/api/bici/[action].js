import {api} from '../../../server/bici/api.mjs'
import ids from '../../../server/bici/ids.json'

const segments = new Set(ids)

// Count attempts in a shared one-minute bucket without storing raw addresses.
function limiter(db) {
  return {
    async limit({key}) {
      const minute = Math.floor(Date.now() / 60000)
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(minute + ':' + key))
      const [_, result] = await db.batch([
        db.prepare('DELETE FROM attempts WHERE minute < ?').bind(minute - 1),
        db.prepare(`INSERT INTO attempts (bucket,minute,hits) VALUES (?,?,1)
          ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<10 RETURNING hits`)
          .bind(digest,minute)
      ])
      return {success: result.results.length === 1}
    }
  }
}

export async function onRequest({request, env, waitUntil}) {
  if (!env.DB) return Response.json({error:'Database unavailable'}, {status:503})
  const url = new URL(request.url)
  url.pathname = url.pathname.replace('/api/bici/', '/api/')
  const summary = url.pathname === '/api/averages' && request.method === 'GET'
  const cacheKey = new URL('/api/bici/averages',url).href
  if (summary) {
    const cached = await caches.default.match(cacheKey)
    if (cached) return cached
  }
  const response = await api(new Request(url,request), {DB:env.DB, LIMITER:limiter(env.DB)}, segments)
  if (summary && response.ok) waitUntil(caches.default.put(cacheKey,response.clone()))
  return response
}
