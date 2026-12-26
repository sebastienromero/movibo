const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY', 'X-Robots-Tag':'noindex'}
export function reply(data, status=200) {
  return Response.json(data,{status,headers})
}
export async function serve(request,env) {
  const url = new URL(request.url)
  if (!url.pathname.startsWith('/api/')) {
    const asset = await env.ASSETS.fetch(request)
    const result = new Response(asset.body,asset)
    for (const [k,v] of Object.entries(headers)) result.headers.set(k,v)
    return result
  }
  if (url.pathname !== '/api/reviews') return reply({},404)
  if (request.method === 'GET') {
    const {results} = await env.DB.prepare(`
      SELECT id, created_at, moderated_at, revision, segment_ids, comment,
             security, noise, air, flow, inclusion,
             CASE WHEN approved THEN 'approved' WHEN rejected THEN 'rejected' ELSE 'pending' END status
      FROM avis ORDER BY created_at DESC,id DESC`).all()
    return reply(results.map(row=>({...row,segment_ids:JSON.parse(row.segment_ids)})))
  }
  if(request.method!=='POST') return reply({},405)
  if(request.headers.get('Origin')!==url.origin ||
     request.headers.get('Content-Type')!=='application/json') return reply({},403)
  const {id,status,revision}=await request.json().catch(()=>null) || {}
  if(typeof id!=='string'||!Number.isSafeInteger(revision)||revision<0||
    !['pending','approved','rejected'].includes(status)) return reply({},400)
  const row=await env.DB.prepare(`UPDATE avis SET approved=?, rejected=?,
    moderated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), revision=revision+1
    WHERE id=? AND revision=? RETURNING revision`)
    .bind(Number(status==='approved'),Number(status==='rejected'),id,revision).first()
  return row ? reply(row) : reply({},409)
}
