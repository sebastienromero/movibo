import {createBaseMap} from '../../src/shared/map.js'
import {compare} from './model.js'
import './style.css'
import tracks from '../../public/data/bici-segments.js?raw'

const $=id=>document.getElementById(id)
const map=createBaseMap($('map'))
const data=JSON.parse(tracks.slice(tracks.indexOf('{'),tracks.lastIndexOf('}')+1))
const lines=new Map()
data.features.forEach((f,i)=>{
  const p=f.properties
  const id=String(f.id||p.CicCodigo||p.CicCIV||'seg_'+i)
  f.id=i
  p.key=id
  lines.set(id,f)
})
const tabs={pending:'Pendientes',approved:'Aprobadas',rejected:'Rechazadas'}
let rows=[],tab='pending',selected,undo,busy=false
const queue=()=>rows.filter(r=>r.status===tab)
const date=value=>new Date(value).toLocaleString('es-CO',{timeZone:'America/Bogota'})
const score=value=>value==null?'—':Number(value.toFixed(2)).toLocaleString('es-CO')
if(location.hostname==='127.0.0.1') $('logout').hidden=true

map.on('load',()=>{
  map.addSource('routes',{type:'geojson',data})
  const state=['feature-state','level']
  map.addLayer({id:'routes',type:'line',source:'routes',paint:{
    'line-color':['match',state,3,'#672fc6',2,'#e87809',1,'#12845d','#8999a4'],
    'line-width':['match',state,3,7,2,5,1,4,2],
    'line-opacity':['case',['>', ['coalesce',state,0],0],0.94,0.42]
  }})
  map.on('click','routes',event=>{
    if(busy)return
    const keys=new Set(event.features.map(f=>f.properties.key))
    const hits=rows.filter(r=>r.status==='pending'&&r.segment_ids.some(id=>keys.has(id)))
    if(hits.length) choose('pending',hits[(hits.indexOf(selected)+1)%hits.length])
  })
  paint()
})
function paint(){
  if(!map.getSource('routes'))return
  const levels=new Map()
  for(const status of ['approved','pending']){
    for(const row of rows.filter(r=>r.status===status))
      for(const id of row.segment_ids) levels.set(id,status==='pending'?2:1)
  }
  const points=[]
  for(const id of selected?.segment_ids||[]){
    levels.set(id,3)
    const line=lines.get(id)
    if(line)points.push(...line.geometry.coordinates)
  }
  map.removeFeatureState({source:'routes'})
  for(const [id,level] of levels){
    if(lines.has(id))map.setFeatureState({source:'routes',id:lines.get(id).id},{level})
  }
  if(points.length){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],
      {padding:48,maxZoom:16,duration:450})
  }
}
function choose(status,item){
  tab=status
  const list=queue()
  selected=item||list[0]
  for(const [key,label] of Object.entries(tabs)){
    $(key).textContent=label+' · '+rows.filter(r=>r.status===key).length
    $(key).setAttribute('aria-pressed',String(tab===key))
  }
  $('detail').hidden=!selected
  $('notice').textContent=selected?'':'No hay aportes en esta lista.'
  $('approve').hidden=!selected||tab==='approved'
  $('reject').hidden=!selected||tab==='rejected'
  $('undo').hidden=!undo
  paint()
  if(!selected)return
  $('queue').replaceChildren(...list.map((r,i)=>new Option((i+1)+' / '+list.length+' · '+date(r.created_at),r.id)))
  $('queue').value=selected.id
  $('info').textContent=selected.segment_ids.length+' tramos'+(selected.moderated_at?' · Moderado '+date(selected.moderated_at):'')
  $('comment').textContent=selected.comment||'Sin comentario'
  const {previous,scores}=compare(selected,rows)
  const body=document.querySelector('tbody')
  body.replaceChildren()
  for(const [name,...values] of scores){
    const tr=body.insertRow()
    for(const value of [name,...values.map(score)])tr.insertCell().textContent=value
  }
  document.querySelector('summary').textContent='Otros aportes aprobados ('+previous.length+')'
  $('history').replaceChildren(...previous.map(r=>{
    const article=document.createElement('article')
    article.textContent=date(r.created_at)+'\n'+(r.comment||'Sin comentario')
    return article
  }))
  document.querySelector('aside').scrollTop=0
}
async function request(change){
  const res=await fetch('/api/reviews',change?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(change)}:{})
  if(res.status===409)throw Error('Otro cambio se guardó antes. Actualiza la lista.')
  if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('No se pudo acceder. Recarga la página para entrar de nuevo.')
  return res.json()
}
async function run(fn){
  if(busy)return
  busy=true
  const controls=document.querySelectorAll('button,select')
  controls.forEach(el=>el.disabled=true)
  try{await fn()}catch(err){$('notice').textContent=err.message}
  finally{busy=false;controls.forEach(el=>el.disabled=false)}
}
function refresh(){
  run(async()=>{
    rows=await request()
    choose(tab,queue().find(r=>r.id===selected?.id))
  })
}
function decide(status,revert=false){
  run(async()=>{
    const row=revert?rows.find(r=>r.id===undo.id):selected
    const index=queue().indexOf(row)
    const result=await request({id:row.id,status,revision:revert?undo.revision:row.revision})
    undo=revert?null:{id:row.id,status:row.status,revision:result.revision}
    Object.assign(row,{status,revision:result.revision,moderated_at:new Date().toISOString()})
    if(revert)choose(status,row)
    else choose(tab,queue()[index])
  })
}
for(const key of Object.keys(tabs))$(key).onclick=()=>choose(key)
$('approve').onclick=()=>decide('approved')
$('reject').onclick=()=>decide('rejected')
$('undo').onclick=()=>decide(undo.status,true)
$('queue').onchange=e=>choose(tab,queue().find(r=>r.id===e.target.value))
for(const [id,step] of [['back',-1],['next',1]])$(id).onclick=()=>{
  const list=queue()
  choose(tab,list[(list.indexOf(selected)+step+list.length)%list.length])
}
$('approve').hidden=$('reject').hidden=true
refresh()
