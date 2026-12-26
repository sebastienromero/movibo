import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validate,values} from './api.mjs';

function literal(v) {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  return "CAST(X'" + Buffer.from(v).toString('hex') + "' AS TEXT)";
}

export function convert(rows) {
  if (!Array.isArray(rows) || !rows.length) throw Error('Expected non-empty avis array');
  const seen = new Set();
  return rows.map((row,i)=>{
    const id = String(row?.id);
    if (!validate(row) || !(Number.isSafeInteger(row.id) || typeof row.id === 'string') ||
        !id.trim() || seen.has(id) || typeof row.approved !== 'boolean' ||
        typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) {
      throw Error('Invalid or duplicate review at row '+(i+1));
    }
    seen.add(id);
    const fields = [id,...values(row),Number(row.approved),row.created_at];
    return 'INSERT INTO avis(id,segment_ids,security,noise,air,flow,inclusion,comment,approved,created_at) VALUES('+
      fields.map(literal).join(',')+');';
  }).join('\n');
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const rows = JSON.parse(readFileSync(new URL('./private/avis.json',import.meta.url),'utf8'));
  writeFileSync(new URL('./private/avis.sql',import.meta.url),convert(rows),{flag:'wx',mode:0o600});
  console.log(rows.length,'reviews converted,',rows.filter(r=>r.approved).length,'approved');
}
