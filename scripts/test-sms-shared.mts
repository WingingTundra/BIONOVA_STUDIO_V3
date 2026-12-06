import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {registerAuthV5} from '../backend/authV5.ts'
import {resolveEffectiveSmsEnv} from '../backend/integrationsConfig.ts'
import {smsLoginConfig} from '../backend/smsTransport.ts'
import {smsConfig,sendMeliSms,registerSms} from '../backend/sms.ts'
import {captureNotificationSms,createNotificationSmsWorker,automaticSmsEnabled} from '../backend/notificationSms.ts'

// All credentials, phones, database objects and provider responses are fixtures.
const env={SMS_ENABLED:'true',SMS_AUTO_NOTIFICATIONS:'true',MELIPAYAMAK_MODE:'shared',MELIPAYAMAK_API_KEY:'fixture-shared-key',MELIPAYAMAK_BODY_ID:'123',MELIPAYAMAK_PATTERN_ARGS:'["{message}","{siteUrl}"]',SMS_SITE_URL:'https://example.org/#/dashboard'}
const config=smsConfig(env),phone='09123456789',other='09901234567'
const reply=(id:number|string)=>new Response(JSON.stringify({recId:id,status:''}))
test('shared mode requires an explicitly configured approved pattern and args, not a sender line',()=>{
 assert.equal(config.enabled,true);assert.equal(config.from,'');assert.equal(config.bodyId,123)
 for(const extra of [{MELIPAYAMAK_API_KEY:''},{MELIPAYAMAK_MODE:'other'},{MELIPAYAMAK_BODY_ID:''},{MELIPAYAMAK_BODY_ID:'-1'},{MELIPAYAMAK_BODY_ID:'9007199254740993'},{MELIPAYAMAK_PATTERN_ARGS:''},{MELIPAYAMAK_PATTERN_ARGS:'[1]'},{MELIPAYAMAK_PATTERN_ARGS:'["{unknown}"]'},{SMS_SITE_URL:''},{SMS_SITE_URL:'javascript:alert(1)'},{SMS_SITE_URL:'https://secret@example.org'}]){
  assert.equal(smsConfig({...env,...extra}).enabled,false,JSON.stringify(extra));assert.equal(automaticSmsEnabled({...env,...extra}),false)
 }
 assert.equal(smsConfig({...env,MELIPAYAMAK_PATTERN_ARGS:'[]',SMS_SITE_URL:''}).enabled,true)
 assert.equal(smsConfig({...env,MELIPAYAMAK_PATTERN_ARGS:'["{message}"]',SMS_SITE_URL:''}).enabled,true)
 assert.equal(smsConfig({SMS_ENABLED:'true',MELIPAYAMAK_API_KEY:'fixture',MELIPAYAMAK_FROM:'50001234'}).mode,'advanced')
})
test('shared provider sends one POST per phone, preserving argument order and exact Unicode text',async()=>{
 const calls:any[]=[],text='پیام فارسی 🧬\nجزئیات {siteUrl}'
 const result=await sendMeliSms(config,[phone,other],text,async(url:any,options:any)=>{
  calls.push({url,options});assert.equal(url,'https://console.melipayamak.com/api/send/shared/fixture-shared-key');assert.equal(options.method,'POST');assert.equal(options.headers['Content-Type'],'application/json');assert.equal(options.redirect,'error')
  const body=JSON.parse(options.body);assert.equal(typeof body.to,'string');assert.equal(body.bodyId,123);assert.deepEqual(body.args,[text,env.SMS_SITE_URL]);assert.equal('from' in body,false);assert.equal('text' in body,false)
  return reply(body.to===phone?111:222)
 })
 assert.equal(calls.length,2);assert.deepEqual(calls.map(c=>JSON.parse(c.options.body).to).sort(),[phone,other].sort());assert.equal(result.status,'accepted');assert.equal(result.acceptedCount,2);assert.deepEqual(result.providerIds,['111','222'])
})
test('shared tracking IDs keep full precision and errors cannot expose a secret or provider response',async()=>{
 const large=await sendMeliSms(config,[phone],'نمونه',async()=>new Response('{"recId":9007199254740993,"status":""}'))
 assert.deepEqual(large.providerIds,['9007199254740993'])
 for(const fetcher of [async()=>new Response('{"recId":-1,"status":"fixture-shared-key private"}'),async()=>new Response('{"recId":[123]}'),async()=>new Response('<html>fixture-shared-key</html>'),async()=>{throw Error('https://console.melipayamak.com/private/fixture-shared-key')},async()=>new Response('{"recId":123}',{status:500})]){
  const result=await sendMeliSms(config,[phone],'نمونه',fetcher as any);assert.equal(result.status,'unknown');assert.equal(result.acceptedCount,0);assert.equal(JSON.stringify(result).includes('fixture-shared-key'),false)
 }
})
test('partial shared acceptance is uncertain, counts accepted recipients and never retries failures',async()=>{
 let calls=0
 const result=await sendMeliSms(config,[phone,other],'نمونه',async(_url:any,options:any)=>{calls++;return JSON.parse(options.body).to===phone?reply(123):new Response('{"recId":-1}')})
 assert.equal(calls,2);assert.equal(result.status,'unknown');assert.equal(result.acceptedCount,1);assert.deepEqual(result.providerIds,['123'])
})
test('shared requests use bounded concurrency and retain IDs in input order',async()=>{
 const phones=Array.from({length:12},(_,i)=>'0912'+String(i).padStart(7,'0'));let active=0,peak=0
 const result=await sendMeliSms(config,phones,'نمونه',async(_url:any,options:any)=>{
  active++;peak=Math.max(peak,active);const index=phones.indexOf(JSON.parse(options.body).to)
  await new Promise(resolve=>setTimeout(resolve,(12-index)%4));active--;return reply(index+1)
 })
 assert.equal(peak,4);assert.equal(result.acceptedCount,12);assert.deepEqual(result.providerIds,phones.map((_,i)=>String(i+1)))
})
test('shared provider never calls network with missing configuration or invalid recipient batches',async()=>{
 let calls=0;const fetcher:any=async()=>{calls++;return reply(1)}
 for(const recipients of [[],[phone,phone],['invalid'],Array(101).fill(phone)])await assert.rejects(sendMeliSms(config,recipients,'نمونه',fetcher))
 await assert.rejects(sendMeliSms(smsConfig({...env,MELIPAYAMAK_BODY_ID:''}),[phone],'نمونه',fetcher));assert.equal(calls,0)
})
test('automatic notification queue supports shared patterns, correct audiences and one attempt per recipient',async()=>{
 let db:any={users:[{id:'a',phone},{id:'b',phone:other}],notifications:[]},calls=0
 const readDb=()=>structuredClone(db),writeDb=(next:any,options?:any)=>{captureNotificationSms(next,db,env,options?.notificationSmsWorker===true);db=structuredClone(next)}
 const worker=createNotificationSmsWorker({readDb,writeDb,env,delayMs:100000,fetcher:async(_url:any,options:any)=>{calls++;assert.equal(db.notificationSmsOutbox.find((j:any)=>j.status==='sending')?.status,'sending');assert.equal(JSON.parse(options.body).to,phone);return reply(77)}})
 try{
  const next=readDb();next.notifications.push({id:'private',userId:'a',type:'ticket_reply',title:'پاسخ',message:'متن خصوصی'});writeDb(next);assert.equal(db.notificationSmsOutbox.length,1)
  await worker.flush();assert.equal(calls,1);assert.equal(db.notificationSmsOutbox[0].status,'accepted');assert.equal(db.notificationSmsOutbox[0].text,undefined)
  await worker.flush();assert.equal(calls,1)
 }finally{worker.stop()}
})
test('manual shared sending preserves idempotency and status exposes no credentials or argument values',async()=>{
 let db:any={users:[{id:'a',phone},{id:'b',phone:other}],notifications:[]},calls=0
 const app=express();app.use(express.json());registerSms(app,{readDb:()=>structuredClone(db),writeDb:(next:any)=>{db=structuredClone(next)},getAuthUser:(req:any)=>req.headers.authorization?{id:'owner',role:'superadmin',name:'Owner'}:null,env,fetcher:async()=>{calls++;return reply(calls)}})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));const address=server.address() as any,base=`http://127.0.0.1:${address.port}`
 const call=(path:string,body?:any,auth=true)=>fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(auth?{Authorization:'fixture'}:{})},...(body?{body:JSON.stringify(body)}:{})})
 try{
  assert.equal((await call('/api/admin/messages/status',undefined,false)).status,401)
  const response=await (await call('/api/admin/messages/status')).json();assert.equal(response.enabled,true);assert.equal(response.mode,'shared');assert.equal(response.bodyId,123);assert.equal(response.argsCount,2);const redacted=JSON.stringify(response);for(const secret of ['fixture-shared-key','example.org','{message}','patternArgs'])assert.equal(redacted.includes(secret),false)
  const body={requestId:'shared-fixture-request-123',recipientType:'all',channel:'both',content:'آزمون',confirmSms:true}
  const first=await (await call('/api/admin/messages/send',body)).json();assert.equal(first.record.status,'accepted');assert.equal(calls,2);assert.equal(db.notifications.length,2);assert.ok(db.notifications.every((n:any)=>n.smsHandledExternally))
  await call('/api/admin/messages/send',body);assert.equal(calls,2)
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()))}
})

test('dedicated login pattern sends only six digits and leaves the announcement pattern intact', async () => {
 const ownerSettings = { updatedAt: '2026-12-05', mode: 'shared', bodyId: '', loginBodyId: '608292' }
 let db: any = { users: [{ id: 'student', email: 'student@example.org', phone }], integrations: { sms: ownerSettings } }
 const settings = { ...env, SMS_AUTO_NOTIFICATIONS: 'false' }
 const effective = resolveEffectiveSmsEnv(db, settings)
 assert.equal(smsConfig(effective).enabled, false)
 assert.equal(smsLoginConfig(effective).bodyId, 608292)
 assert.equal(smsLoginConfig({ ...effective, SMS_ENABLED: 'false' }).enabled, false)
 assert.equal(smsLoginConfig(env).dedicatedPattern, false)
 assert.equal(smsConfig(resolveEffectiveSmsEnv({ integrations: { sms: { ...ownerSettings, bodyId: '582401' } } }, settings)).bodyId, 582401)

 const sent: { text?: string } = {}
 const app = express()
 app.use(express.json())
 registerAuthV5(app, {
  env: settings,
  readDb: () => structuredClone(db),
  writeDb: (next: any) => { db = next },
  rateLimiter: () => (_req: any, _res: any, next: any) => next(),
  createSession: () => 'fixture-session',
  smsFetcher: async (url: string, options: RequestInit) => {
   assert.equal(url, 'https://console.melipayamak.com/api/send/shared/fixture-shared-key')
   const payload = JSON.parse(String(options.body))
   assert.equal(payload.bodyId, 608292)
   assert.equal(payload.to, phone)
   assert.equal(payload.args.length, 1)
   assert.match(payload.args[0], /^[0-9]{6}$/)
   sent.text = payload.args[0]
   return reply(123)
  },
 })
 const server = app.listen(0, '127.0.0.1')
 await new Promise<void>((resolve) => server.once('listening', resolve))
 const base = `http://127.0.0.1:${(server.address() as any).port}`
 const post = (path: string, body: object) => fetch(base + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
 })
 try {
  const challenge = await (await fetch(base + '/api/auth/captcha')).json()
  const svg = Buffer.from(challenge.image.split(',')[1], 'base64').toString()
  const captcha = [...svg.matchAll(/>([0-9])<\/text>/g)].map((match) => match[1]).join('')
  assert.equal((await post('/api/auth/otp/request', { phone, captchaId: challenge.id, captcha })).status, 200)
  assert(sent.text)
  const verified = await post('/api/auth/otp/verify', { phone, code: sent.text })
  assert.equal(verified.status, 200)
  assert.equal((await verified.json()).token, 'fixture-session')
  assert.equal((await post('/api/auth/otp/verify', { phone, code: sent.text })).status, 401)
 } finally {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
 }
})

test('Bionova request-status pattern receives only the workflow status label', async () => {
 const settings = { ...env, MELIPAYAMAK_BODY_ID: '582401' }
 let db: any = { users: [{ id: 'a', phone }], notifications: [], notificationSmsOutbox: [{
  id: 'previous-format', notificationIds: ['old'], text: 'Old full message', status: 'pending', recipientCount: 1,
 }] }
 const readDb = () => structuredClone(db)
 const writeDb = (next: any, options?: { notificationSmsWorker?: boolean }) => {
  captureNotificationSms(next, db, settings, options?.notificationSmsWorker)
  db = structuredClone(next)
 }
 let calls = 0
 const worker = createNotificationSmsWorker({
  readDb, writeDb, env: settings, delayMs: 100000,
  fetcher: async (_url: string, options: RequestInit) => {
   calls++
   assert.deepEqual(JSON.parse(String(options.body)), { bodyId: 582401, to: phone, args: ['نیاز به اطلاعات تکمیلی'] })
   return reply(123)
  },
 })
 try {
  const next = readDb()
  next.notifications.push(
   { id: 'status', userId: 'a', type: 'service_request', requestStatus: 'needs_info', title: 'وضعیت درخواست', message: 'یادداشت خصوصی و لینک https://example.org/' },
   { id: 'unrelated', userId: 'a', type: 'ticket_reply', title: 'اعلان', message: 'این پیام نباید ارسال شود' },
  )
  writeDb(next)
  await worker.flush()
  assert.equal(db.notificationSmsOutbox[0].status, 'cancelled')
  await worker.flush()
  assert.equal(db.notificationSmsOutbox[1].status, 'accepted')
  assert.equal(calls, 1)
 } finally { worker.stop() }
})
