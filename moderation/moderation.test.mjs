import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {serve} from './api.mjs'
import worker from './worker.mjs'
import {compare} from './src/model.js'

test('private Worker denies requests without verified Access',async()=>{
  for(const path of ['/','/api/reviews','/assets/main.js']){
    const res=await worker.fetch(new Request('https://example.org'+path),{})
    assert.equal(res.status,403)
  }
})
test('overlapping reviews count once and missing scores stay empty',()=>{
  const row={id:'a',segment_ids:['1','2'],status:'pending',security:2}
  const other={...row,id:'b',status:'approved',security:4}
  const rows=[row,other,{...other,id:'c',status:'rejected'},{...other,id:'d',segment_ids:['3']}]
  const {previous,scores}=compare(row,rows)
  assert.equal(previous.length,1)
  assert.deepEqual(scores[0].slice(1),[2,4,3])
  assert.deepEqual(scores[1].slice(1),[undefined,null,null])
  row.status='approved'
  assert.deepEqual(compare(row,rows).scores[0].slice(1),[2,3,3])
})
test('approval, conflict, rejection and undo preserve publication rules and history',async()=>{
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('../server/bici/schema.sql','utf8'))
  db.exec("INSERT INTO avis(id,segment_ids,security) VALUES ('a','[1]',4)")
  db.exec(readFileSync('migration.sql','utf8'))
  const DB={prepare(sql){return {bind(...args){return {first:()=>db.prepare(sql).get(...args)}}}}}
  const post=async(status,revision,origin='https://example.org')=>(await serve(new Request('https://example.org/api/reviews',{
    method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({id:'a',revision,status})
  }),{DB})).status
  const published=()=>db.prepare('SELECT count(*) n FROM notes_par_segment').get().n
  assert.equal(await post('approved',0,'https://other.invalid'),403)
  assert.equal(await post('approved',0),200)
  assert.equal(published(),1)
  assert.equal(await post('rejected',0),409)
  assert.equal(await post('rejected',1),200)
  assert.equal(published(),0)
  assert.equal(await post('pending',2),200)
  assert.equal(published(),0)
  assert.deepEqual(db.prepare('SELECT decision FROM decisions ORDER BY revision').all().map(row=>row.decision),['approved','rejected','pending'])
  db.close()
})
