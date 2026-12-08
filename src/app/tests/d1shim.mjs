import { DatabaseSync } from "node:sqlite";
export function makeD1(){
  const db=new DatabaseSync(":memory:");
  const mk=(sql,params=[])=>({
    bind:(...p)=>mk(sql,p),
    first:async()=>{const r=db.prepare(sql).get(...params);return r?{...r}:null},
    all:async()=>({results:db.prepare(sql).all(...params).map(r=>({...r}))}),
    run:async()=>{const r=db.prepare(sql).run(...params);return{meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}},
    _sql:sql,_params:params
  });
  return{prepare:(s)=>mk(s),batch:async(list)=>{const out=[];for(const x of list){if(/^\s*(SELECT|WITH)\b/i.test(x._sql))out.push({results:db.prepare(x._sql).all(...x._params).map(r=>({...r}))});else{const r=db.prepare(x._sql).run(...x._params);out.push({results:[],meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}})}}return out},_db:db};
}
