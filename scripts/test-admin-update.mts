import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {registerAdminActions} from '../backend/adminActions.ts'
import {registerSms,smsPhone,sendMeliSms,smsConfig} from '../backend/sms.ts'
import {adminRequestDenied,canAdmin,canOpenAdminTab} from '../src/lib/adminPermissions.ts'
import {normalizeBankDetails} from '../src/lib/bankDetails.ts'
import {accountingSummary,nextLedgerNumber} from '../backend/accountingSummary.ts'
const owner={id:'owner',name:'Owner',role:'superadmin'},finance={id:'finance',role:'admin',adminPermissions:['finance']},support={id:'support',role:'admin',adminPermissions:['support']},messaging={id:'msg',name:'Sender',role:'admin',adminPermissions:['messaging']},student={id:'student',role:'student'}
const users=[owner,finance,support,messaging,student,{id:'other',role:'student',phone:'۰۹۱۲۳۴۵۶۷۸۹'},{id:'duplicate',role:'student',phone:'+989123456789'}]
async function fixture(fn:(ctx:any)=>Promise<void>,fetcher:any=()=>{throw Error('Unexpected external request')},enabled=false){
 let db:any={users:structuredClone(users),orders:[{id:'paid',status:'تأیید و پرداخت شد',amount:1000,userId:'student',receipt:{trackingCode:'123',receiptImageUrl:'/uploads/private.png'}}],accountingEntries:[{id:'income',number:'BN-2026-000001',kind:'income',total:100},{id:'cost',kind:'expense',total:20}],operatingExpenses:[{id:'expense',title:'Fixture',amount:5}],tickets:[{id:'ticket',userId:'student',messages:[{text:'private'}]}],contactMessages:[{id:'contact',message:'fixture'}],abandonedCheckouts:[{id:'cart',amount:100}],notifications:[{id:'public',userId:'all',message:'fixture'},{id:'private',userId:'other'}],courses:[]},writes=0
 const app=express();app.use(express.json());const getAuthUser=(req:any)=>db.users.find((u:any)=>u.id===req.headers['x-user'])
 app.use((req,res,next)=>{const u=getAuthUser(req);if(adminRequestDenied(u,req.path,req.method))return res.sendStatus(403);next()})
 const io={readDb:()=>structuredClone(db),writeDb:(value:any)=>{db=structuredClone(value);writes++},getAuthUser}
 registerAdminActions(app,io);registerSms(app,{...io,fetcher,env:enabled?{SMS_ENABLED:'true',MELIPAYAMAK_API_KEY:'fixture-secret',MELIPAYAMAK_FROM:'500012345'}:{}})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base=`http://127.0.0.1:${(server.address() as any).port}`
 const call=(route:string,method='GET',body?:any,actor='owner')=>fetch(base+route,{method,headers:{'Content-Type':'application/json','x-user':actor},body:body?JSON.stringify(body):undefined})
 try{await fn({call,db:()=>db,writes:()=>writes})}finally{await new Promise<void>(r=>server.close(()=>r()))}
}
test('admin permissions are explicit, enforced by route and cannot grant owner powers',()=>{
 assert.equal(canAdmin({role:'admin'},'finance'),false);assert.equal(canAdmin(finance,'finance'),true);assert.equal(canAdmin({...finance,disabled:true},'finance'),false)
 for(const route of ['/api/admin/ledger','/api/admin/financial-stats','/api/admin/abandoned-checkouts','/api/orders/paid/verify-receipt']){assert.equal(adminRequestDenied(support,route,'POST'),true);assert.equal(adminRequestDenied(finance,route,'POST'),false)}
 for(const route of ['/api/admin/users/x/permissions','/api/admin/security/backup','/api/company/bank-details','/api/cms/team','/api/admin/unknown'])assert.equal(adminRequestDenied(finance,route,'PUT'),true)
 assert.equal(adminRequestDenied(finance,'/api/cms/notes','PUT'),true);assert.equal(adminRequestDenied({role:'admin',adminPermissions:['events']},'/api/cms/courses','PUT'),false)
 assert.equal(adminRequestDenied(finance,'/api/research/articles/x/moderate','PATCH'),true);assert.equal(adminRequestDenied(support,'/api/discounts','POST'),true);assert.equal(adminRequestDenied(finance,'/api/discounts/validate','POST'),false)
 assert.equal(canOpenAdminTab(finance,'financial'),true);assert.equal(canOpenAdminTab(finance,'tickets'),false);assert.equal(canOpenAdminTab(student,'financial'),false)
})
test('archive and restore financial entries updates totals, preserves receipts and avoids duplicate invoice numbers',async()=>fixture(async({call,db,writes}:any)=>{
 assert.equal(accountingSummary(db()).profit,175)
 const before=structuredClone(db().orders[0]);const deleted=await call('/api/admin/records/receipts/paid','DELETE',undefined,'finance');assert.equal(deleted.status,200)
 const {receiptArchived,...unchanged}=db().orders[0];assert.equal(receiptArchived,true);assert.deepEqual(unchanged,before);assert.equal(accountingSummary(db()).sales,100)
 const archiveId=(await deleted.json()).archiveId;assert.equal((await call(`/api/admin/recycle-bin/${archiveId}/restore`,'POST',{},'support')).status,403);assert.equal((await call(`/api/admin/recycle-bin/${archiveId}/restore`,'POST',{},'finance')).status,200)
 const removed=await (await call('/api/admin/records/ledger/income','DELETE',undefined,'finance')).json();assert.equal(accountingSummary(db()).income,100);assert.equal(nextLedgerNumber(db(),2026),'BN-2026-000002')
 assert.equal((await call(`/api/admin/recycle-bin/${removed.archiveId}/restore`,'POST',{},'finance')).status,200);assert.equal(accountingSummary(db()).profit,175)
 const expense=await (await call('/api/admin/records/expenses/expense','DELETE',undefined,'finance')).json();assert.equal(accountingSummary(db()).expenses,20);await call(`/api/admin/recycle-bin/${expense.archiveId}/restore`,'POST',{},'finance');assert.equal(accountingSummary(db()).expenses,25)
 const n=writes();assert.equal((await call('/api/admin/records/ledger/cost','DELETE',undefined,'support')).status,403);assert.equal(writes(),n)
}))
test('support, contact and funnel archives restore original data; recycle payload remains private',async()=>fixture(async({call,db}:any)=>{
 for(const [kind,id,actor,collection] of [['tickets','ticket','support','tickets'],['contacts','contact','support','contactMessages'],['abandoned','cart','finance','abandonedCheckouts']]){
  const original=structuredClone(db()[collection][0]);const r=await call(`/api/admin/records/${kind}/${id}`,'DELETE',undefined,actor);assert.equal(r.status,200);assert.equal(db()[collection].length,0)
  const a=(await r.json()).archiveId,rows=await (await call('/api/admin/recycle-bin','GET',undefined,actor)).json();assert.equal('payload' in rows[0],false)
  assert.equal((await call(`/api/admin/recycle-bin/${a}/restore`,'POST',{},actor)).status,200);assert.deepEqual(db()[collection][0],original)
 }
 assert.equal((await call('/api/admin/recycle-bin','GET',undefined,'student')).status,403)
}))
test('each member hides only their own visible notifications; manager can archive globally',async()=>fixture(async({call,db}:any)=>{
 assert.equal((await call('/api/user/notifications/private','DELETE',undefined,'student')).status,404)
 assert.equal((await call('/api/user/notifications/public','DELETE',undefined,'student')).status,200)
 assert.deepEqual(db().notifications[0].hiddenFor,['student']);assert.equal(db().notifications.length,2)
 assert.equal((await call('/api/admin/records/notifications/public','DELETE',undefined,'support')).status,403)
 assert.equal((await call('/api/admin/records/notifications/public','DELETE',undefined,'msg')).status,200)
}))
test('only owner can change validated individual admin permissions',async()=>fixture(async({call,db}:any)=>{
 const url='/api/admin/users/support/permissions';assert.equal((await call(url,'PUT',{permissions:['finance']},'finance')).status,403)
 assert.equal((await call(url,'PUT',{permissions:['owner']})).status,400);assert.equal((await call('/api/admin/users/student/permissions','PUT',{permissions:['finance']})).status,400)
 assert.equal((await call(url,'PUT',{permissions:['finance','finance']})).status,200);assert.deepEqual(db().users.find((u:any)=>u.id==='support').adminPermissions,['finance']);assert.equal((await call('/api/admin/records/tickets/ticket','DELETE',undefined,'support')).status,403)
}))
test('bank canonical fields beat stale aliases and Persian digits normalize without fictitious defaults',()=>{
 const b=normalizeBankDetails({cardNumber:'۶۲۱۹ ۸۶۱۹ ۴۷۹۰ ۵۳۴۴',formattedCard:'wrong',cardHolder:'Current',accountHolder:'Old',sheba:'IR۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰۰',shaba:'old',accountNumber:'۱۲۳۴'});assert.equal(b.cardNumber,'6219861947905344');assert.equal(b.formattedCard,'6219 8619 4790 5344');assert.equal(b.accountHolder,'Current');assert.equal(b.sheba,b.shaba);assert.equal(b.accountNumber,'1234');assert.equal(normalizeBankDetails().cardNumber,'');assert.equal(normalizeBankDetails({cardNumber:'',formattedCard:'stale'}).cardNumber,'')
})
const send={requestId:'fixture-request-123',recipientType:'all',channel:'sms',content:'آزمون',confirmSms:true}
test('SMS stays disabled without server setup, secrets never reach status',async()=>fixture(async({call,writes}:any)=>{
 const status=await (await call('/api/admin/messages/status','GET',undefined,'msg')).json();assert.equal(status.enabled,false);assert.equal('key' in status,false)
 assert.equal((await call('/api/admin/messages/send','POST',send,'msg')).status,503);assert.equal(writes(),0)
}))
test('paid SMS deduplicates phones and network retries, preserves concurrent changes and accepts large provider IDs',async()=>{
 let calls=0
 await fixture(async({call,db}:any)=>{
  const a=await call('/api/admin/messages/send','POST',send,'msg');assert.equal(a.status,200);const result=await a.json();assert.equal(result.record.status,'accepted');assert.deepEqual(result.record.providerIds,['9007199254740993']);assert.equal(result.record.deliveredCount,0)
  assert.equal((await call('/api/admin/messages/send','POST',send,'msg')).status,200);assert.equal(calls,1)
  assert.equal((await call('/api/admin/messages/send','POST',{...send,content:'تغییر'},'msg')).status,409)
  assert.equal((await call('/api/admin/messages/send','POST',{...send,requestId:'second-request-123',confirmSms:false},'msg')).status,400)
  const r=await (await call(`/api/admin/records/messages/${result.record.id}`,'DELETE',undefined,'msg')).json();await call('/api/admin/messages/send','POST',send,'msg');assert.equal(calls,1);await call(`/api/admin/recycle-bin/${r.archiveId}/restore`,'POST',{},'msg');assert.equal(db().dispatchedMessages.length,1)
 },async(url:string,options:any)=>{calls++;assert.equal(url,'https://console.melipayamak.com/api/send/advanced/fixture-secret');assert.deepEqual(JSON.parse(options.body).to,['09123456789']);return new Response('{"recIds":[9007199254740993]}',{status:200})},true)
})
test('uncertain provider responses are never reported delivered or retried automatically',async()=>{
 assert.equal(smsPhone('+98 912 345 6789'),'09123456789');assert.equal(smsPhone('invalid'),null)
 const c=smsConfig({SMS_ENABLED:'true',MELIPAYAMAK_API_KEY:'secret',MELIPAYAMAK_FROM:'50001234'})
 for(const fetcher of [async()=>{throw Error('secret url error')},async()=>new Response('{"status":"خطا"}')]){const r=await sendMeliSms(c,['09123456789'],'fixture',fetcher as any);assert.equal(r.status,'unknown');assert.equal(JSON.stringify(r).includes('secret'),false)}
 await fixture(async({call,db}:any)=>{const body={...send,channel:'notification'};const r=await call('/api/admin/messages/send','POST',body,'msg');assert.equal(r.status,200);assert.equal(db().notifications.length,9);await call('/api/admin/messages/send','POST',body,'msg');assert.equal(db().notifications.length,9)})
})
test('in-flight SMS retries do not resend or overwrite simultaneous archive operations',async()=>{
 let release!:()=>void,ready!:()=>void,calls=0
 const gate=new Promise<void>(r=>{release=r}),entered=new Promise<void>(r=>{ready=r})
 await fixture(async({call,db}:any)=>{
  const sending=call('/api/admin/messages/send','POST',send,'msg');await entered
  const retry=await (await call('/api/admin/messages/send','POST',send,'msg')).json();assert.equal(retry.record.status,'pending');assert.equal(calls,1)
  assert.equal((await call('/api/admin/records/tickets/ticket','DELETE',undefined,'support')).status,200)
  release();assert.equal((await sending).status,200);assert.equal(db().tickets.length,0);assert.equal(db().recycleBin[0].kind,'tickets');assert.equal(db().dispatchedMessages[0].status,'accepted');assert.equal(calls,1)
 },async()=>{calls++;ready();await gate;return new Response('{"recIds":[12345]}')},true)
})
