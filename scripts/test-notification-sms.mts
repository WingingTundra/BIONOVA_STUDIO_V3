import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {canSeeNotification} from '../backend/notificationAudience.ts'
import {captureNotificationSms,createNotificationSmsWorker,automaticSmsEnabled,automaticSmsStatus,notificationSmsText,registerAutomaticSms} from '../backend/notificationSms.ts'
import {registerSms} from '../backend/sms.ts'
const env={SMS_ENABLED:'true',SMS_AUTO_NOTIFICATIONS:'true',MELIPAYAMAK_API_KEY:'fixture-secret',MELIPAYAMAK_FROM:'500012345',SMS_NOTIFICATION_MAX_SEGMENTS:'2'}
const alice={id:'a',name:'Alice',role:'student',phone:'09123456789'},bob={id:'b',name:'Bob',role:'student',phone:'09901234567'},owner={id:'o',role:'superadmin',name:'Owner',phone:'09111111111'}
const note=(id:string,userId='all',extra:any={})=>({id,userId,title:'آزمایش',message:'فقط داده ساختگی',createdAt:'2026-11-07',...extra})
function store(initial:any={},configured:any=env,fetcher:any=async()=>{throw Error('Unexpected real send')}){
 let db:any={users:[alice,bob,owner],notifications:[],orders:[],...structuredClone(initial)},writes=0,errors=0,fail=false
 const readDb=()=>structuredClone(db)
 const writeDb=(next:any,options?:any)=>{if(fail)throw Error('Fixture write failed');captureNotificationSms(next,db,configured,options?.notificationSmsWorker===true);db=structuredClone(next);writes++}
 const worker=createNotificationSmsWorker({readDb,writeDb,env:configured,fetcher,delayMs:100000,onError:()=>errors++})
 return {readDb,writeDb,worker,db:()=>db,writes:()=>writes,errors:()=>errors,setFail:(v:boolean)=>fail=v,add:(...notifications:any[])=>{const next=readDb();next.notifications.unshift(...notifications);writeDb(next)}}
}
const response=(ids:number[])=>new Response(JSON.stringify({recIds:ids}))
test('notification audience isolates personal and staff alerts and protected course links',()=>{
 const db={orders:[{userId:'a',serviceId:'course',status:'تأیید و پرداخت شد'}]}
 assert.equal(canSeeNotification(note('p'),null,db),true)
 assert.equal(canSeeNotification(note('private','a',{type:'ticket_reply'}),bob,db),false)
 assert.equal(canSeeNotification(note('private','a',{type:'ticket_reply'}),alice,db),true)
 for(const type of ['order_status','ticket_reply','certificate_issued','article_approved'])assert.equal(canSeeNotification(note(type,'all',{type}),alice,db),false)
 for(const type of ['contact_inquiry','support_ticket','article_submission']){assert.equal(canSeeNotification(note(type,'all',{type}),alice,db),false);assert.equal(canSeeNotification(note(type,'all',{type}),owner,db),true)}
 assert.equal(canSeeNotification(note('support','all',{type:'support_ticket'}),{id:'admin',role:'admin',adminPermissions:['finance']},db),false)
 assert.equal(canSeeNotification(note('internal','all',{link:'/admin/anything'}),bob,db),false)
 assert.equal(canSeeNotification(note('course','all',{type:'event_link_release',courseId:'course'}),alice,db),true)
 assert.equal(canSeeNotification(note('course','all',{type:'event_link_release',courseId:'course'}),bob,db),false)
 assert.equal(canSeeNotification(note('no-course','all',{type:'event_materials'}),alice,db),false)
})
test('only new notifications enter the queue; disabled or unconfigured mode never backfills history',()=>{
 const old=note('old'),s=store({notifications:[old]})
 try{s.writeDb(s.readDb());assert.equal(s.db().notificationSmsOutbox.length,0);s.add(note('new','a'));assert.equal(s.db().notificationSmsOutbox.length,1);s.writeDb(s.readDb());assert.equal(s.db().notificationSmsOutbox.length,1)
  const db=s.readDb(),archive=db.notifications.shift();db.recycleBin=[{kind:'notifications',recordId:archive.id,payload:archive}];s.writeDb(db);const restore=s.readDb();restore.notifications.push(restore.recycleBin.pop().payload);s.writeDb(restore);assert.equal(s.db().notificationSmsOutbox.length,1)
 }finally{s.worker.stop()}
 for(const config of [{...env,SMS_AUTO_NOTIFICATIONS:'false'},{...env,SMS_ENABLED:'false'},{...env,MELIPAYAMAK_API_KEY:''}]){assert.equal(automaticSmsEnabled(config),false);const s=store({},config);s.add(note('n'));assert.equal(s.db().notificationSmsOutbox,undefined);s.worker.stop()}
 const next={users:[alice],notifications:[old]};captureNotificationSms(next,{notifications:[old]},env);assert.equal((next as any).notificationSmsOutbox.length,0)
})
test('public batches deduplicate phones and stay bounded; personal records have only their permitted recipient',()=>{
 const users=Array.from({length:235},(_,i)=>({id:'u'+i,role:'student',phone:'091'+String(i).padStart(8,'0')}))
 const s=store({users:[...users,{...users[0],id:'duplicate'},{id:'disabled',phone:'09999999999',disabled:true},{id:'optout',phone:'09888888888',smsOptOut:true},{id:'invalid',phone:'bad'}]})
 try{s.add(note('public'));assert.deepEqual(s.db().notificationSmsOutbox.map((j:any)=>j.targets.length),[100,100,35]);assert.equal(s.db().notificationSmsOutbox.flatMap((j:any)=>j.targets).length,235)}finally{s.worker.stop()}
 const p=store();try{p.add(note('private','a',{type:'order_status'}));assert.deepEqual(p.db().notificationSmsOutbox[0].targets,[{phone:alice.phone,userIds:['a']}]);p.add(note('bad-private','all',{type:'order_status'}));assert.equal(p.db().notificationSmsOutbox.length,1)}finally{p.worker.stop()}
})
test('worker accepts a batch once, removes its bulky payload and never claims handset delivery',async()=>{
 let calls=0
 const s=store({},env,async(_url:string,options:any)=>{calls++;assert.deepEqual(JSON.parse(options.body).to,[alice.phone]);return response([123])})
 try{s.add(note('private','a',{type:'ticket_reply'}));await s.worker.flush();assert.equal(calls,1);const job=s.db().notificationSmsOutbox[0];assert.equal(job.status,'accepted');assert.equal(job.acceptedCount,1);assert.equal('targets' in job,false);assert.equal('text' in job,false);assert.equal('deliveredCount' in job,false);await s.worker.flush();assert.equal(calls,1)}finally{s.worker.stop()}
})
test('disabled users, changed phone numbers and archived or hidden notifications are rechecked at send time',async()=>{
 for(const change of [(db:any)=>db.users[0].disabled=true,(db:any)=>db.users[0].phone='09333333333',(db:any)=>{db.notifications=[]},(db:any)=>db.notifications[0].hiddenFor=['a']]){
  let calls=0;const s=store({},env,async()=>{calls++;return response([1])})
  try{s.add(note('private','a'));const db=s.readDb();change(db);s.writeDb(db);await s.worker.flush();assert.equal(calls,0);assert.equal(s.db().notificationSmsOutbox[0].status,'cancelled')}finally{s.worker.stop()}
 }
})
test('uncertain sends and interrupted jobs do not retry, including after restart',async()=>{
 let calls=0;const s=store({},env,async()=>{calls++;throw Error('fixture network failure')})
 try{s.add(note('private','a'));await s.worker.flush();assert.equal(s.db().notificationSmsOutbox[0].status,'unknown');await s.worker.flush();assert.equal(calls,1)
  const before=s.readDb();before.notificationSmsOutbox.push({id:'interrupted',status:'sending',targets:[{phone:alice.phone}],text:'private',createdAt:'now'});s.writeDb(before,{notificationSmsWorker:true});s.worker.start();assert.equal(s.db().notificationSmsOutbox.find((j:any)=>j.id==='interrupted').status,'unknown');await s.worker.flush();assert.equal(calls,1)
 }finally{s.worker.stop()}
})
test('stale application writes cannot revert queue progress; concurrent notifications survive the provider request',async()=>{
 let release!:()=>void,ready!:()=>void,calls=0
 const gate=new Promise<void>(r=>release=r),started=new Promise<void>(r=>ready=r)
 const s=store({},env,async()=>{calls++;ready();await gate;return response([1])})
 try{s.add(note('first','a'));const stale=s.readDb(),sending=s.worker.flush();await started;s.add(note('second','b'));release();await sending
  assert.equal(s.db().notificationSmsOutbox[0].status,'accepted');assert.equal(s.db().notificationSmsOutbox[1].status,'pending');s.writeDb(stale);assert.equal(s.db().notificationSmsOutbox[0].status,'accepted');assert.equal(s.db().notificationSmsOutbox[1].status,'pending');assert.equal(calls,1)
 }finally{s.worker.stop()}
})
test('no paid request can start without a persisted intent',async()=>{
 let calls=0;const s=store({},env,async()=>{calls++;return response([1])})
 try{s.add(note('private','a'));s.setFail(true);await s.worker.flush();assert.equal(calls,0);assert.equal(s.db().notificationSmsOutbox[0].status,'pending');assert.equal(s.errors(),1)}finally{s.worker.stop()}
})
test('long notification text is a well-formed summary within the configured number of Unicode segments',()=>{
 for(const count of [1,2,3,5]){const text=notificationSmsText(note('n','a',{message:'😀 متن بلند '.repeat(100)}),{SMS_NOTIFICATION_MAX_SEGMENTS:String(count)});assert.ok(text.length<=(count===1?70:67*count));assert.equal(Array.from(text).every(char=>char.length===2||char.charCodeAt(0)<0xD800||char.charCodeAt(0)>0xDFFF),true);assert.ok(text.startsWith('بایونوا\n'));assert.ok(text.endsWith('…'))}
})
test('finished history is bounded without losing the seen IDs that prevent duplicate sends',()=>{
 const old=Array.from({length:550},(_,i)=>({id:'j'+i,status:'accepted',title:'fixture'})),db:any={users:[alice],notifications:[],notificationSmsOutbox:old,notificationSmsSeen:[{id:'already-sent'}]}
 captureNotificationSms(db,structuredClone(db),env,true);assert.equal(db.notificationSmsOutbox.length,500);db.notifications.push(note('already-sent','a'));captureNotificationSms(db,{...db,notifications:[]},env,true);assert.equal(db.notificationSmsOutbox.length,500)
})
async function routes(run:(ctx:any)=>Promise<void>){
 let calls=0;const s=store({},env,async(_url:string,options:any)=>{calls++;return response(JSON.parse(options.body).to.map((_:any,i:number)=>i+1))})
 const app=express();app.use(express.json());const getAuthUser=(req:any)=>req.headers['x-user']==='owner'?owner:req.headers['x-user']==='a'?alice:null
 registerSms(app,{readDb:s.readDb,writeDb:s.writeDb,getAuthUser,env,fetcher:async(_url:string,options:any)=>{calls++;return response(JSON.parse(options.body).to.map((_:any,i:number)=>i+1))}})
 registerAutomaticSms(app,{readDb:s.readDb,getAuthUser,env})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base=`http://127.0.0.1:${(server.address() as any).port}`
 const call=(route:string,method='GET',data?:any,user='owner')=>fetch(base+route,{method,headers:{'Content-Type':'application/json','x-user':user},body:data?JSON.stringify(data):undefined})
 try{await run({...s,call,calls:()=>calls})}finally{s.worker.stop();await new Promise<void>(r=>server.close(()=>r()))}
}
test('manual SMS plus in-app notification is excluded from automatic forwarding',async()=>routes(async({call,db,calls,worker}:any)=>{
 const body={requestId:'manual-fixture-12345',recipientType:'custom',recipientPhone:alice.phone,channel:'both',content:'Fixture SMS',confirmSms:true}
 assert.equal((await call('/api/admin/messages/send','POST',body)).status,200);assert.equal(calls(),1);assert.equal(db().notificationSmsOutbox.length,0);assert.equal(db().notificationSmsSeen[0].reason,'manual_sms');await worker.flush();assert.equal(calls(),1)
}))
test('notification-only sends forward automatically once; monitoring hides keys, phones and SMS content',async()=>routes(async({call,db,worker,calls}:any)=>{
 const body={requestId:'notify-fixture-12345',recipientType:'custom',recipientPhone:alice.phone,channel:'notification',content:'Private fixture'}
 assert.equal((await call('/api/admin/messages/send','POST',body)).status,200);assert.equal(db().notificationSmsOutbox.length,1);await call('/api/admin/messages/send','POST',body);assert.equal(db().notificationSmsOutbox.length,1)
 assert.equal((await call('/api/admin/messages/automatic','GET',undefined,'a')).status,403);assert.equal((await call('/api/admin/messages/automatic','GET',undefined,'')).status,401)
 const raw=await (await call('/api/admin/messages/automatic')).text();for(const secret of ['fixture-secret',alice.phone,'Private fixture','targets'])assert.equal(raw.includes(secret),false)
 await worker.flush();assert.equal(calls(),1);assert.equal(automaticSmsStatus(db(),env).counts.accepted,1)
}))

test('a cold baseline never queues pre-existing seed or restored notifications',()=>{
 const baseline:any={users:[alice],notifications:[note('old','a')]}
 assert.equal(captureNotificationSms(baseline,null,env),0);assert.equal(baseline.notificationSmsOutbox,undefined)
})
