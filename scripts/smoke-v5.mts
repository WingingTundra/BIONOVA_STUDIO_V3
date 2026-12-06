// Disposable full-server smoke test. Never reads or mutates a deployment's runtime data.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {sealCore} from '../backend/v3Vault.ts'
import {digestToken,hashPassword} from '../backend/security.ts'
const root=path.resolve(import.meta.dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'bionova-v5-smoke-')),key=crypto.randomBytes(32).toString('hex')
process.env.DATA_ENCRYPTION_KEY=key
for(const name of ['server.ts','package.json','tsconfig.json','backend','src','dist','public','seed'])fs.cpSync(path.join(root,name),path.join(temp,name),{recursive:true,filter:p=>!p.includes('/public/uploads')})
fs.symlinkSync(path.join(root,'node_modules'),path.join(temp,'node_modules'),'dir');fs.mkdirSync(path.join(temp,'data'))
const core=JSON.parse(fs.readFileSync(path.join(root,'seed/data/db.json'),'utf8')),ownerToken=crypto.randomBytes(32).toString('base64url'),studentToken=crypto.randomBytes(32).toString('base64url')
core.users=[{id:'smoke-owner',role:'superadmin',name:'Test Owner',email:'owner@test.example',passwordHash:hashPassword('FixturePass123!')},{id:'smoke-student',role:'student',name:'Student',email:'student@test.example',passwordHash:hashPassword('FixturePass123!')}];core.sessions=[{userId:'smoke-owner',tokenHash:digestToken(ownerToken),expiresAt:Date.now()+600000},{userId:'smoke-student',tokenHash:digestToken(studentToken),expiresAt:Date.now()+600000}];core.courses=[{id:'smoke-event',title:'Fixture event'}];core.orders=[{id:'booking',userId:'smoke-student',serviceId:'smoke-event',status:'تأیید و پرداخت شد'}]
fs.mkdirSync(path.join(temp,'public/uploads'),{recursive:true});fs.writeFileSync(path.join(temp,'public/uploads/full.pdf'),'%PDF-1.4 fixture');fs.writeFileSync(path.join(temp,'public/uploads/sample.pdf'),'%PDF-1.4 sample');core.educationalProducts=[{id:'smoke-product',title:'Pamphlet',kind:'pamphlet',price:100000,published:true,fileUrl:'/uploads/full.pdf',sampleUrl:'/uploads/sample.pdf'}];core.productPrivateFiles=['/uploads/full.pdf'];core.taxSettings={ratePercent:10};
fs.writeFileSync(path.join(temp,'data/db.json'),JSON.stringify(sealCore(core)));fs.copyFileSync(path.join(root,'seed/data/questions.sqlite'),path.join(temp,'data/questions.sqlite'))
const port=3198,base=`http://127.0.0.1:${port}`,child=spawn(process.execPath,['--import','tsx','server.ts'],{cwd:temp,env:{...process.env,NODE_ENV:'production',PORT:String(port),DATA_ENCRYPTION_KEY:key,COOKIE_SECURE:'false',SMS_ENABLED:'false',SMS_AUTO_NOTIFICATIONS:'false',EMAIL_LOGIN_REQUIRED:'false',STAFF_ACCOUNTS:'[]'},stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',v=>log+=v);child.stderr.on('data',v=>log+=v)
async function request(url:string,method='GET',body?:any,token=ownerToken){const r=await fetch(base+url,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const data=await r.json();assert.ok(r.ok,`${method} ${url}: ${r.status} ${JSON.stringify(data)}`);return data}
try{
 let ready=false;for(let n=0;n<50;n++){try{ready=(await fetch(base+'/api/health')).ok}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100))}assert.ok(ready,log)
 assert.ok((await request('/api/admin/monitor')).disk.free>0)
 assert.ok(Array.isArray(await request('/api/admin/command-center')))
 const sessions=await request('/api/admin/events/smoke-event/sessions-v5','POST',{count:10});assert.equal(sessions.length,10)
 const qr=await request('/api/admin/attendance-v5/'+sessions[1].id+'/open','POST',{mode:'DYNAMIC'})
 assert.equal((await request('/api/attendance/check-in','POST',{token:qr.token,userId:'smoke-owner'},studentToken)).status,'checked_in')
 const report=await request('/api/admin/events/smoke-event/attendance-v5');assert.equal(report.rows[0].marks.length,1);assert.equal(report.rows[0].marks[0].session_id,sessions[1].id)
 const csv=await fetch(base+'/api/admin/events/smoke-event/attendance-export',{headers:{Authorization:`Bearer ${ownerToken}`}});assert.equal(csv.status,200);assert.match(await csv.text(),/Student/)
 const article=await request('/api/research/articles','POST',{title:'Test draft',summary:'First summary',body:'Draft text',statusRequest:'draft'})
 const updated=await request('/api/research/articles/'+article.article.id,'PUT',{summary:'Updated summary',body:'Updated body',statusRequest:'draft'})
 assert.equal(updated.article.summary,'Updated summary');assert.equal(updated.article.content,'Updated body')
 const question=await request('/api/admin/questions','POST',{q:'Fixture heart question',options:['A','B','C','D'],answer:1,explanation:'Explanation',optionExplanations:['A rationale','B rationale','C rationale','D rationale'],reference:'Fixture reference',published:true,departments:['nursing'],bodySystems:['cardiovascular'],examSources:[{examId:'nursing-masters',year:1404}],tags:['قلب','۱۴۰۴']});
 const plan=await request('/api/admin/questions/scoped-plans','POST',{title:'Only 1404',priceToman:100000,durationDays:365,scope:{system:'cardiovascular',exam:'nursing-masters',year:'1404'}})
 const receipt=await request('/api/question-subscriptions/receipt','POST',{system:plan.system,trackingCode:'123456789'},studentToken);assert.deepEqual(receipt.order.subscriptionScope,plan.scope)
 await request('/api/orders/'+receipt.order.id+'/verify-receipt','PATCH',{decision:'approved'});
 const available=await request('/api/questions?collection='+plan.system,'GET',undefined,studentToken);assert.ok(available.items.some((q:any)=>q.id===question.id));
 await request('/api/user/study/plan','PUT',{dailyGoal:10,targetDate:'',studyDays:[0,1,2,3,4,5,6],scope:{year:'1404'}},studentToken);
 await request('/api/user/study/marks/'+question.id,'PUT',{bookmarked:true,note:'Fixture note'},studentToken);
 const exam=await request('/api/user/exams/start','POST',{count:1,minutes:2,penalty:1/3,collection:plan.system},studentToken);assert.equal('answer' in exam.questions[0],false);
 await request('/api/user/exams/'+exam.id+'/answer','PUT',{questionId:question.id,selected:0},studentToken);
 const result=await request('/api/user/exams/'+exam.id+'/submit','POST',undefined,studentToken);assert.equal(result.wrong,1);
 const overview=await request('/api/user/study/overview','GET',undefined,studentToken);assert.equal(overview.summary.today,1);assert.equal(overview.summary.bookmarks,1);
 const products=await request('/api/products');assert.equal(products[0].price,100000);assert.ok(!products[0].fileUrl);assert.equal((await fetch(base+'/uploads/full.pdf')).status,403);assert.equal((await fetch(base+'/uploads/sample.pdf')).status,200);
 const productOrder=await request('/api/user/products/smoke-product/order','POST',{trackingCode:'999777888'},studentToken);assert.equal(productOrder.order.taxRatePercent,10);assert.equal(productOrder.order.amount,1100000);
 assert.equal((await fetch(base+'/api/user/products/smoke-product/download',{headers:{Authorization:`Bearer ${studentToken}`}})).status,403);
 await request('/api/orders/'+productOrder.order.id+'/verify-receipt','PATCH',{decision:'approved'});
 assert.equal((await fetch(base+'/api/user/products/smoke-product/download',{headers:{Authorization:`Bearer ${studentToken}`}})).status,200);
 await request('/api/admin/users/smoke-student/limits','PUT',{mode:'readonly',reason:'fixture',until:new Date(Date.now()+60000).toISOString()})
 const denied=await fetch(base+'/api/attendance/check-in',{method:'POST',headers:{Authorization:`Bearer ${studentToken}`,'Content-Type':'application/json'},body:JSON.stringify({token:qr.token})});assert.equal(denied.status,403)
 console.log('PASS: real server startup, monitoring, command center, ten sessions, QR identity binding, report/CSV, research editing, scoped purchase snapshot, readonly enforcement.')
}finally{child.kill('SIGTERM');await new Promise<void>(r=>child.once('exit',()=>r()));fs.rmSync(temp,{recursive:true,force:true})}
