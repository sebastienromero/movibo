export const criteria = ['security','noise','air','flow','inclusion'];

export function validate(row, allowed) {
  const ids = row?.segment_ids;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !id || (allowed && !allowed.has(id)))) return false;
  const comment = row.comment ?? '';
  if (typeof comment !== 'string' || comment.includes('\0') || [...comment].length > 500) return false;
  const scores = criteria.map(k => row[k]).filter(n => n != null);
  return Boolean(scores.length || comment.trim()) &&
    scores.every(n => Number.isInteger(n) && n >= 1 && n <= 5);
}

export const insert = 'INSERT INTO avis(id,segment_ids,security,noise,air,flow,inclusion,comment) VALUES(?,?,?,?,?,?,?,?)';
export function values(row) {
  return [JSON.stringify(row.segment_ids), ...criteria.map(k => row[k] ?? null), row.comment ?? null];
}

export async function api(request, env, allowed) {
  const url = new URL(request.url);
  const fail = status => Response.json({error:status}, {status});
  if (request.method === 'GET') {
    let query;
    if (url.pathname === '/api/averages') {
      query = env.DB.prepare('SELECT * FROM notes_par_segment ORDER BY segment_id');
    } else if (url.pathname === '/api/comments' && url.searchParams.get('id')) {
      query = env.DB.prepare(`SELECT comment,created_at FROM segments JOIN avis ON avis.id=segments.avis_id
        WHERE segment_id=? AND approved=1 AND trim(comment)<>'' ORDER BY created_at DESC`)
        .bind(url.searchParams.get('id'));
    } else return fail(404);
    return Response.json((await query.all()).results, {headers:{'Cache-Control':'public, max-age=60'}});
  }
  if (request.method !== 'POST' || url.pathname !== '/api/ratings') return fail(404);
  if (request.headers.get('Origin') !== url.origin) return fail(403);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return fail(415);
  if (!env.LIMITER) return fail(503);
  const key = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await env.LIMITER.limit({key})).success) return fail(429);
  let body = '';
  const decoder = new TextDecoder();
  let size = 0;
  if (!request.body) return fail(400);
  for await (const chunk of request.body) {
    size += chunk.length;
    if (size > 65536) return fail(413);
    body += decoder.decode(chunk,{stream:true});
  }
  let row;
  try { row = JSON.parse(body + decoder.decode()); } catch { return fail(400); }
  if (!validate(row, allowed)) return fail(400);
  await env.DB.prepare(insert).bind(crypto.randomUUID(), ...values(row)).run();
  return Response.json({error:null}, {status:201});
}
