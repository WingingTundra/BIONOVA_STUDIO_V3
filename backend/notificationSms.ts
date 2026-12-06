import {canSeeNotification} from './notificationAudience.ts'
import crypto from 'node:crypto'
import {canAdmin} from '../src/lib/adminPermissions.ts'
import {sendMeliSms,smsConfig,smsPhone} from './sms.ts'
import {resolveEffectiveSmsEnv} from './integrationsConfig.ts'
import {serviceStatusSmsMode, serviceStatusSmsValue} from './serviceStatusSms.ts'

export function automaticSmsEnabled(env:any=process.env,db?:any){const eff=db?resolveEffectiveSmsEnv(db,env):env;return eff.SMS_AUTO_NOTIFICATIONS==='true'&&smsConfig(eff).enabled}
export function notificationSmsText(notification:any,env:any=process.env){
 const segments=Math.max(1,Math.min(5,Number.parseInt(env.SMS_NOTIFICATION_MAX_SEGMENTS||'2',10)||2))
 const max=segments===1?70:segments*67
 const text='بایونوا\n'+[notification.title,notification.message].filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim()).join(' — ')
 if(text.length<=max)return text
 let short='';for(const char of text){if(short.length+char.length>max-1)break;short+=char}return short.trimEnd()+'…'
}
function jobsOf(db:any):any[]{return Array.isArray(db?.notificationSmsOutbox)?db.notificationSmsOutbox:[]}
function seenOf(db:any):any[]{return Array.isArray(db?.notificationSmsSeen)?db.notificationSmsSeen:[]}
function compactJobs(jobs:any[]){
 const completed=jobs.filter(j=>!['pending','sending'].includes(j.status)).slice(-500)
 const keep=new Set(completed.map(j=>j.id))
 return jobs.filter(j=>['pending','sending'].includes(j.status)||keep.has(j.id))
}
function clearPayload(job:any){delete job.targets;delete job.text}
function activeUser(user:any){return user&&!user.disabled&&user.smsOptOut!==true}

// Called in the same atomic write as new notifications. There is no network request here.
// Ordinary stale writes cannot overwrite delivery progress maintained by the worker.
export function captureNotificationSms(next:any,previous:any,env:any=process.env,workerWrite=false){
 if(previous){
  if(Array.isArray(previous.notificationSmsOutbox)&&!workerWrite)next.notificationSmsOutbox=structuredClone(previous.notificationSmsOutbox)
  if(Array.isArray(previous.notificationSmsSeen))next.notificationSmsSeen=structuredClone(previous.notificationSmsSeen)
 }
 const eff=resolveEffectiveSmsEnv(next,env)
 if(!previous||!automaticSmsEnabled(eff))return 0
 const seen=new Set([...((previous?.notifications)||[]).map((n:any)=>n.id),...seenOf(next).map((n:any)=>n.id),...(previous?.recycleBin||[]).filter((r:any)=>r.kind==='notifications').map((r:any)=>r.recordId)])
 const statusOnly = serviceStatusSmsMode(eff)
 const users=(next.users||[]).filter(activeUser),groups=new Map<string,any>(),journal=seenOf(next),createdAt=new Date().toISOString()
 for(const notification of next.notifications||[]){
  if(!notification||typeof notification.id!=='string'||seen.has(notification.id))continue
  seen.add(notification.id)
  const entry:any={id:notification.id,createdAt};journal.push(entry)
  if(notification.smsHandledExternally){entry.reason='manual_sms';continue}
  if(![notification.title,notification.message].some(v=>typeof v==='string'&&v.trim())){entry.reason='empty';continue}
  const recipients=users.filter((user:any)=>canSeeNotification(notification,user,next))
  const text = statusOnly
   ? notification.type === 'service_request' && notification.userId !== 'all'
     ? serviceStatusSmsValue(notification.requestStatus)
     : undefined
   : notificationSmsText(notification,eff)
  if (!text) { entry.reason = 'not_service_status'; continue }
  let group=groups.get(text);if(!group){group={text,title:String(notification.title||'اعلان بایونوا').slice(0,200),notificationIds:[],targets:new Map<string,Set<string>>()};groups.set(text,group)}
  group.notificationIds.push(notification.id)
  for(const user of recipients){const phone=smsPhone(user.phone);if(!phone)continue;const ids=group.targets.get(phone)||new Set<string>();ids.add(user.id);group.targets.set(phone,ids)}
  entry.reason='queued'
 }
 let added=0;const outbox=jobsOf(next)
 for(const group of groups.values()){
  const targets=[...group.targets.entries()].map(([phone,ids]:any)=>({phone,userIds:[...ids]}))
  for(let offset=0;offset<targets.length;offset+=100){
   const batch=targets.slice(offset,offset+100)
   outbox.push({id:crypto.randomUUID(),source:'notification',statusOnly,notificationIds:group.notificationIds,text:group.text,title:group.title,targets:batch,recipientCount:batch.length,status:'pending',acceptedCount:0,createdAt});added++
  }
  if(!targets.length)for(const entry of journal)if(group.notificationIds.includes(entry.id))entry.reason='no_valid_phone'
 }
 next.notificationSmsSeen=journal;next.notificationSmsOutbox=compactJobs(outbox)
 return added
}

export function automaticSmsStatus(db:any,env:any=process.env){
 const eff=resolveEffectiveSmsEnv(db,env)
 const jobs=jobsOf(db),counts:Record<string,number>={pending:0,sending:0,accepted:0,unknown:0,cancelled:0}
 for(const job of jobs)counts[job.status]=(counts[job.status]||0)+1
 return {requested:eff.SMS_AUTO_NOTIFICATIONS==='true',enabled:automaticSmsEnabled(eff),configurationError:smsConfig(eff).configurationError,mode:smsConfig(eff).mode,noPhoneNotifications:seenOf(db).filter(entry=>entry.reason==='no_valid_phone').length,maxSegments:Math.max(1,Math.min(5,parseInt(eff.SMS_NOTIFICATION_MAX_SEGMENTS||'2',10)||2)),counts,history:jobs.slice(-40).reverse().map(({id,title,status,recipientCount,acceptedCount,skippedCount,createdAt,finishedAt,error}:any)=>({id,title,status,recipientCount,acceptedCount,skippedCount,createdAt,finishedAt,error}))}
}
export function registerAutomaticSms(app:any,{readDb,getAuthUser,env=process.env}:any){
 app.get('/api/admin/messages/automatic',(req:any,res:any)=>{const user=getAuthUser(req);if(!canAdmin(user,'messaging'))return res.status(user?403:401).json({error:'مجوز مشاهده پیامک‌ها را ندارید.'});res.set('Cache-Control','no-store');res.json(automaticSmsStatus(readDb(),env))})
}

export function createNotificationSmsWorker({readDb,writeDb,env=process.env,fetcher=fetch,delayMs=1000,onError=()=>console.error('Automatic SMS worker paused after a persistence error.')}:any){
 let timer:ReturnType<typeof setTimeout>|undefined,busy=false,stopped=false
 const currentEnv=()=>{try{return resolveEffectiveSmsEnv(readDb(),env)}catch{return env}}
 const persist=(db:any)=>writeDb(db,{notificationSmsWorker:true})
 const schedule=(delay=delayMs)=>{if(stopped||timer||busy||!automaticSmsEnabled(currentEnv()))return;timer=setTimeout(()=>{timer=undefined;void drain()},delay);timer.unref?.()}
 const drain=async()=>{
  const activeEnv=currentEnv()
  if(busy||stopped||!automaticSmsEnabled(activeEnv))return
  busy=true;let retryDelay=delayMs
  try{
   const db=readDb(),job=jobsOf(db).find((job:any)=>job.status==='pending')
   if(!job)return
   if (Boolean(job.statusOnly) !== serviceStatusSmsMode(activeEnv)) {
    job.status = 'cancelled'
    job.finishedAt = new Date().toISOString()
    clearPayload(job)
    persist(db)
    return
   }
   const notifications=(db.notifications||[]).filter((n:any)=>job.notificationIds.includes(n.id))
   const users=db.users||[]
   // Check account state, ownership and the registered phone again before sending.
   const phones=(job.targets||[]).filter((target:any)=>target.userIds.some((id:string)=>{
    const user=users.find((u:any)=>u.id===id)
    return activeUser(user)&&smsPhone(user.phone)===target.phone&&notifications.some((n:any)=>canSeeNotification(n,user,db)&&!n.hiddenFor?.includes(id))
   })).map((target:any)=>target.phone)
   const unique=[...new Set(phones)] as string[]
   job.skippedCount=job.recipientCount-unique.length
   if(!unique.length){job.status='cancelled';job.finishedAt=new Date().toISOString();clearPayload(job);persist(db);return}
   job.status='sending';job.attemptedAt=new Date().toISOString();job.attemptedCount=unique.length
   // A crash after this write is treated as uncertain, never automatically retried.
   persist(db)
   const result=await sendMeliSms(smsConfig(activeEnv),unique,job.text,fetcher)
   const latest=readDb(),current=jobsOf(latest).find((entry:any)=>entry.id===job.id)
   if(current){Object.assign(current,result,{finishedAt:new Date().toISOString()});clearPayload(current);persist(latest)}
  }catch{retryDelay=15000;onError()}
  finally{busy=false;if(!stopped&&automaticSmsEnabled(currentEnv()))try{if(jobsOf(readDb()).some((job:any)=>job.status==='pending'))schedule(retryDelay)}catch{onError()}}
 }
 return {
  start(){
   if(!automaticSmsEnabled(currentEnv()))return
   try{const db=readDb();let changed=false
   for(const job of jobsOf(db))if(job.status==='sending'){job.status='unknown';job.error='ارسال پیش از راه‌اندازی مجدد شروع شده بود؛ پیش از تکرار، گزارش ملی‌پیامک را بررسی کنید.';job.finishedAt=new Date().toISOString();clearPayload(job);changed=true}
   if(changed)persist(db)
   schedule()}catch{onError()}
  },
  kick(){schedule()},
  stop(){stopped=true;if(timer)clearTimeout(timer);timer=undefined},
  // Used by isolated tests; production processing is driven by new queued work.
  flush:drain
 }
}
