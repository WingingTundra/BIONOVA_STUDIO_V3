import crypto from 'node:crypto'
import {questionOrgans,questionDepartments,departmentExams} from '../src/lib/questionBank.ts'
import {normalizeScope,scopeValues} from './accessV5.ts'
export function registerPlansV5(app:any,{readDb,writeDb,getAuthUser,questionStore}:any){
 const owner=(r:any,s:any,n:any)=>getAuthUser(r)?.role==='superadmin'?n():s.sendStatus(403)
 const valid=(body:any)=>{const scope=normalizeScope(body.scope);if(!scope)return null;for(const [key,items] of [['system',questionOrgans],['department',questionDepartments],['exam',departmentExams]] as const)if(scopeValues(scope[key]).some(v=>!items.some(i=>i.id===v)))return null;return scope}
 const count=(scope:any)=>questionStore.list({scope,limit:1},false,null).total
 app.get('/api/admin/questions/scoped-plans',owner,(_r:any,s:any)=>s.json((readDb().questionCustomPlans||[]).map((p:any)=>({...p,matchingCount:count(p.scope)}))))
 app.post('/api/admin/questions/scoped-plans/preview',owner,(r:any,s:any)=>{const scope=valid(r.body);if(!scope)return s.status(400).json({error:'محدوده مجموعه معتبر نیست.'});s.json({scope,matchingCount:count(scope)})})
 const save=(r:any,s:any)=>{const body=r.body,scope=valid(body);if(!scope||typeof body.title!=='string'||!body.title.trim()||body.title.length>150||!Number.isInteger(body.priceToman)||body.priceToman<1000||body.priceToman>1e8||!Number.isInteger(body.durationDays)||body.durationDays<1||body.durationDays>3660||body.enabled!==undefined&&typeof body.enabled!=='boolean')return s.status(400).json({error:'عنوان، قیمت، مدت و محدوده دقیق لازم است.'});const db=readDb();db.questionCustomPlans||=[];const old=r.params.id?db.questionCustomPlans.find((p:any)=>p.system===r.params.id):null;if(r.params.id&&!old)return s.sendStatus(404);const plan={system:old?.system||'plan-'+crypto.randomUUID(),title:body.title.trim(),description:String(body.description||'').slice(0,1500),priceToman:body.priceToman,durationDays:body.durationDays,scope,enabled:body.enabled!==false,updatedAt:new Date().toISOString()};db.questionCustomPlans=db.questionCustomPlans.filter((p:any)=>p.system!==plan.system);db.questionCustomPlans.push(plan);writeDb(db);s.status(old?200:201).json({...plan,matchingCount:count(scope)})}
 app.post('/api/admin/questions/scoped-plans',owner,save);app.put('/api/admin/questions/scoped-plans/:id',owner,save)
 app.delete('/api/admin/questions/scoped-plans/:id',owner,(r:any,s:any)=>{const db=readDb(),p=(db.questionCustomPlans||[]).find((p:any)=>p.system===r.params.id);if(!p)return s.sendStatus(404);p.enabled=false;writeDb(db);s.json({success:true})})
}
