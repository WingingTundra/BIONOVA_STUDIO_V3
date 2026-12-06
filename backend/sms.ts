import crypto from 'node:crypto'
import {canAdmin} from '../src/lib/adminPermissions.ts'
import {analyzeSmsMessage} from '../src/lib/smsEncoding.ts'
import {smsConfig,smsPhone,sendMeliSms} from './smsTransport.ts'
import {resolveEffectiveSmsEnv} from './integrationsConfig.ts'
import {serviceStatusSmsMode, serviceStatusSmsValue} from './serviceStatusSms.ts'
export {smsConfig,smsPhone,sendMeliSms} from './smsTransport.ts'
export function registerSms(app:any,{readDb,writeDb,getAuthUser,env=process.env,fetcher=fetch}:any){
 const auth=(req:any,res:any)=>{const u=getAuthUser(req);if(!canAdmin(u,'messaging')){res.status(u?403:401).json({error:'مجوز ارسال پیام ندارید.'});return null}return u}
 const effEnv=()=>resolveEffectiveSmsEnv(readDb?.(),env)
 app.get('/api/admin/messages/status',(req:any,res:any)=>{
  if(!auth(req,res))return
  const activeEnv=effEnv(),c=smsConfig(activeEnv)
  res.set('Cache-Control','no-store')
  res.json({
   enabled:c.enabled,
   smsEnabledFlag:c.smsEnabledFlag,
   autoNotificationsEnabled:activeEnv.SMS_AUTO_NOTIFICATIONS==='true'&&c.enabled,
   provider:'ملی‌پیامک، کنسول جدید',
   mode:c.mode,
   bodyId:c.mode==='shared'&&Number.isSafeInteger(c.bodyId)&&Number(c.bodyId)>0?c.bodyId:null,
   argsCount:c.mode==='shared'?c.patternArgs.length:0,
   configurationError:c.configurationError,
   missingVars:c.missingVars,
   diagnostics:c.diagnostics,
   from:c.mode==='advanced'&&c.from?`…${c.from.slice(-4)}`:'',
   maxRecipients:100
  })
 })

 // Authorized single-number test SMS endpoint (never sends bulk, enforces explicit paid confirmation & idempotency)
 app.post('/api/admin/messages/test-sms',async(req:any,res:any)=>{
  const actor=auth(req,res);if(!actor)return
  const phone=smsPhone(req.body?.phone)
  const requestId=req.body?.requestId
  const effective = effEnv()
  const statusOnly = serviceStatusSmsMode(effective)
  const content = statusOnly
   ? serviceStatusSmsValue('submitted')
   : String(req.body?.content || 'پیامک آزمایشی سامانه بایونوا (شرکت آینده‌سازان زیست‌پژوه)').trim()
  const config=smsConfig(effective)
  if(!phone)return res.status(400).json({error:'یک شماره موبایل معتبر ایران (مانند 09123456789) وارد کنید.'})
  if(!content||content.length>300)return res.status(400).json({error:'متن پیامک آزمایشی باید کوتاه (حداکثر ۳۰۰ کاراکتر) باشد.'})
  if(typeof requestId!=='string'||!/^[-a-zA-Z0-9]{16,80}$/.test(requestId))return res.status(400).json({error:'شناسه درخواست معتبر لازم است.'})
  const metrics=analyzeSmsMessage(content)
  if(metrics.segmentCount>2)return res.status(400).json({error:'پیامک آزمایشی باید حداکثر ۲ بخش (پارت) باشد.'})
  if(!config.enabled)return res.status(503).json({error:config.configurationError||'پیامک فعال نیست؛ تنظیمات ملی‌پیامک را در سرور تکمیل کنید.',missingVars:config.missingVars})
  if(req.body?.confirmSms!==true)return res.status(400).json({error:'ارسال پیامک آزمایشی از اعتبار ملی‌پیامک هزینه دارد؛ تأیید صریح ارسال لازم است.'})
  const signature=crypto.createHash('sha256').update(JSON.stringify({test:true,phone,content})).digest('hex')
  const db=readDb()
  const prior=(db.messageRequests||[]).find((r:any)=>r.actorId===actor.id&&r.requestId===requestId)
  if(prior){
   if(prior.signature!==signature)return res.status(409).json({error:'شناسه درخواست تکراری است.'})
   const record=(db.dispatchedMessages||[]).find((r:any)=>r.id===prior.recordId)||(db.recycleBin||[]).find((r:any)=>r.kind==='messages'&&r.recordId===prior.recordId)?.payload
   return res.json({success:true,record,metrics,message:'این درخواست آزمایشی قبلاً ثبت شده؛ دوباره ارسال نشد.'})
  }
  const maskedPhone=`${phone.slice(0,4)}***${phone.slice(-3)}`
  const record:any={
   id:crypto.randomUUID(),
   recipientType:'custom',
   recipientName:`تست مجاز (${maskedPhone})`,
   channel:'sms',
   content,
   charCount:metrics.charCount,
   segmentCount:metrics.segmentCount,
   status:'pending',
   recipientCount:1,
   deliveredCount:0,
   acceptedCount:0,
   isTest:true,
   createdAt:new Date().toISOString(),
   dispatchedBy:actor.name,
   isDemo:false
  }
  db.dispatchedMessages||=[];db.dispatchedMessages.unshift(record)
  db.messageRequests||=[];db.messageRequests.push({requestId,actorId:actor.id,signature,recordId:record.id})
  writeDb(db)
  const outcome=await sendMeliSms(config,[phone],content,fetcher)
  const latest=readDb()
  const current=(latest.dispatchedMessages||[]).find((r:any)=>r.id===record.id)||(latest.recycleBin||[]).find((r:any)=>r.kind==='messages'&&r.recordId===record.id)?.payload
  if(current){Object.assign(current,outcome);writeDb(latest);Object.assign(record,outcome)}
  return res.json({
   success:true,
   record,
   metrics,
   message:record.status==='accepted'
    ?'درخواست پیامک آزمایشی توسط ملی‌پیامک پذیرفته شد؛ تحویل نهایی به گوشی را بررسی کنید.'
    :(record.error||'وضعیت پیامک آزمایشی نامشخص است؛ کنسول ملی‌پیامک را بررسی کنید.')
  })
 })

 app.post('/api/admin/messages/send',async(req:any,res:any)=>{
  const actor=auth(req,res);if(!actor)return
  const effective = effEnv()
  const {recipientType,recipientId,recipientPhone,courseId,channel='sms',requestId}=req.body,content=String(req.body.content||'').trim(),config=smsConfig(effective)
  if (channel !== 'notification' && serviceStatusSmsMode(effective)) {
   return res.status(400).json({error:'الگوی پیامک وضعیت درخواست برای ارسال خودکار وضعیت پرونده است. برای پیام دلخواه، اعلان داخل سامانه را انتخاب کنید.'})
  }
  if(!content||content.length>10000||!['sms','notification','both'].includes(channel)||!['all','course','custom'].includes(recipientType)||typeof requestId!=='string'||!/^[-a-zA-Z0-9]{16,80}$/.test(requestId))return res.status(400).json({error:'متن، نوع مخاطب و شناسه درخواست معتبر لازم است.'})
  const metrics=analyzeSmsMessage(content),external=channel!=='notification'
  if(external&&metrics.segmentCount>5)return res.status(400).json({error:'پیامک باید حداکثر پنج بخش باشد.'})
  const signature=crypto.createHash('sha256').update(JSON.stringify({recipientType,recipientId,recipientPhone,courseId,channel,content})).digest('hex'),db=readDb()
  const prior=(db.messageRequests||[]).find((r:any)=>r.actorId===actor.id&&r.requestId===requestId)
  if(prior){if(prior.signature!==signature)return res.status(409).json({error:'شناسه درخواست تکراری است.'});const record=(db.dispatchedMessages||[]).find((r:any)=>r.id===prior.recordId)||(db.recycleBin||[]).find((r:any)=>r.kind==='messages'&&r.recordId===prior.recordId)?.payload;return res.json({success:true,record,metrics,message:'این درخواست قبلاً ثبت شده؛ دوباره ارسال نشد.'})}
  if(external&&!config.enabled)return res.status(503).json({error:'پیامک فعال نیست؛ تنظیمات ملی‌پیامک را در سرور تکمیل کنید.'})
  if(external&&req.body.confirmSms!==true)return res.status(400).json({error:'ارسال پیامک هزینه دارد؛ تأیید ارسال لازم است.'})
  let recipients=(db.users||[]).filter((u:any)=>!u.disabled)
  if(recipientType==='course'){
   if(!(db.courses||[]).some((c:any)=>c.id===courseId))return res.status(400).json({error:'دوره را انتخاب کنید.'})
   const ids=new Set((db.orders||[]).filter((o:any)=>o.serviceId===courseId&&['تأیید و پرداخت شد','تکمیل شده'].includes(o.status)).map((o:any)=>o.userId));recipients=recipients.filter((u:any)=>ids.has(u.id))
  }else if(recipientType==='custom'){
   if(!recipientId&&!smsPhone(recipientPhone))return res.status(400).json({error:'شماره موبایل ایران معتبر وارد کنید.'})
   recipients=recipients.filter((u:any)=>recipientId?u.id===recipientId:smsPhone(u.phone)===smsPhone(recipientPhone))
   if(channel==='notification'&&!recipients.length)return res.status(400).json({error:'حسابی برای مخاطب پیدا نشد.'})
  }
  // Honor smsOptOut consistently for both bulk/course and user-matched SMS dispatches.
  const smsEligibleRecipients=recipients.filter((u:any)=>u.smsOptOut!==true)
  const optOutSkippedCount=recipients.length-smsEligibleRecipients.length
  const customOptedOut=recipientType==='custom'&&recipientPhone&&(db.users||[]).some((u:any)=>!u.disabled&&u.smsOptOut===true&&smsPhone(u.phone)===smsPhone(recipientPhone))
  const phones=customOptedOut
   ?[]
   :[...new Set((recipientType==='custom'&&recipientPhone?[smsPhone(recipientPhone)]:smsEligibleRecipients.map((u:any)=>smsPhone(u.phone))).filter(Boolean))] as string[]
  if(external&&customOptedOut)return res.status(400).json({error:'این کاربر دریافت پیامک را غیرفعال (لغو اشتراک) کرده است.'})
  if(external&&(!phones.length||phones.length>100))return res.status(400).json({error:'هر ارسال باید بین ۱ تا ۱۰۰ شماره معتبر (دارای رضایت دریافت پیامک) داشته باشد؛ گروه کوچک‌تری انتخاب کنید.'})
  if(!external&&!recipients.length)return res.status(400).json({error:'مخاطبی پیدا نشد.'})
  const record:any={id:crypto.randomUUID(),recipientType,recipientName:recipientType==='course'?db.courses.find((c:any)=>c.id===courseId)?.title:recipientType==='all'?'تمام کاربران':recipientPhone||recipientId,channel,courseId,content,charCount:metrics.charCount,segmentCount:metrics.segmentCount,status:external?'pending':'delivered',recipientCount:external?phones.length:recipients.length,optOutSkippedCount,deliveredCount:0,acceptedCount:0,createdAt:new Date().toISOString(),dispatchedBy:actor.name,isDemo:false}
  db.dispatchedMessages||=[];db.dispatchedMessages.unshift(record);db.messageRequests||=[];db.messageRequests.push({requestId,actorId:actor.id,signature,recordId:record.id})
  if(['notification','both'].includes(channel)){
   db.notifications||=[];for(const u of recipients)db.notifications.unshift({id:crypto.randomUUID(),userId:u.id,title:'پیام مدیریت بایونوا',message:content,type:'admin_direct',smsHandledExternally:external,link:'/dashboard',read:false,createdAt:record.createdAt});record.deliveredCount=recipients.length
  }
  // Persist the intent before the paid request. A network retry cannot send a second batch.
  writeDb(db)
  if(external){
   const outcome=await sendMeliSms(config,phones,content,fetcher),latest=readDb()
   const current=(latest.dispatchedMessages||[]).find((r:any)=>r.id===record.id)||(latest.recycleBin||[]).find((r:any)=>r.kind==='messages'&&r.recordId===record.id)?.payload
   if(current){Object.assign(current,outcome);writeDb(latest);Object.assign(record,outcome)}
  }
  return res.json({success:true,record,metrics,message:!external?'اعلان‌ها در حساب اعضا ثبت شدند.':record.status==='accepted'?'درخواست پیامک پذیرفته شد؛ تحویل نهایی را در کنسول ملی‌پیامک بررسی کنید.':record.error})
 })
}
