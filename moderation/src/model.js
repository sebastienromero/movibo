export const criteria = {security:'Seguridad',noise:'Tranquilidad',air:'Calidad del aire',flow:'Fluidez',inclusion:'Accesibilidad'}
export function compare(review,rows) {
  const ids=new Set(review.segment_ids)
  const shared=rows.filter(r=>r.status==='approved' && r.segment_ids.some(id=>ids.has(id)))
  const after=review.status==='approved'?shared:[...shared,review]
  function mean(list,key) {
    const scores=list.map(r=>r[key]).filter(Number.isFinite)
    return scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null
  }
  return {
    previous:shared.filter(r=>r.id!==review.id),
    scores:Object.entries(criteria).map(([key,title])=>[title,review[key],mean(shared,key),mean(after,key)])
  }
}
