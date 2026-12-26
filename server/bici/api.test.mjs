import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {api} from './api.mjs';
import {convert} from './import.mjs';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const env = {
  LIMITER:{limit:async()=>({success:true})},
  DB:{prepare(sql){
    const stmt = db.prepare(sql);
    let params = [];
    return {
      bind(...args){params=args;return this},
      run(){return stmt.run(...params)},
      all(){return {results:stmt.all(...params)}}
    };
  }}
};
const origin = 'https://test.invalid';
const call = (path,row,bindings=env)=>api(new Request(origin+'/api/'+path,row ? {
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(row)
}:{}),bindings,new Set(['1','2']));
const row = {segment_ids:['1','2'],security:4,noise:2,comment:"Bogotá's 🚲",approved:true};

test('Only moderation can publish a review across both segments',async()=>{
  assert.equal((await call('ratings',row)).status,201);
  assert.deepEqual(await (await call('comments?id=1')).json(),[]);
  assert.deepEqual(await (await call('averages')).json(),[]);
  db.exec('UPDATE avis SET approved=1');
  const averages=await (await call('averages')).json();
  assert.deepEqual(averages.map(r=>r.moyenne_generale),[3,3]);
  for(const id of row.segment_ids) assert.equal((await (await call('comments?id='+id)).json())[0].comment,row.comment);
});
test('Reject invalid input and throttle',async()=>{
  for(const change of [{segment_ids:['3']},{segment_ids:['1','1']},{noise:6},{security:1.5},{comment:'🚲'.repeat(501)}, {security:null,noise:null,comment:' '}])
    assert.equal((await call('ratings',{...row,...change})).status,400);
  assert.equal((await call('ratings',row,{LIMITER:{limit:()=>({success:false})}})).status,429);
});
test('Export conversion preserves pending and approved comments and dates',()=>{
  const entry={...row,id:17,created_at:'2026-01-01T00:00:00Z'};
  assert.throws(()=>convert([entry,entry]));
  db.exec(convert([entry,{...entry,id:18,approved:false}]));
  const saved=db.prepare("SELECT * FROM avis WHERE id IN ('17','18') ORDER BY id").all();
  assert.deepEqual(saved.map(r=>r.approved),[1,0]);
  assert.equal(saved[0].comment,row.comment);
  assert.equal(saved[0].created_at,entry.created_at);
  assert.equal(db.prepare("SELECT count(*) n FROM segments WHERE avis_id='17'").get().n,2);
});
