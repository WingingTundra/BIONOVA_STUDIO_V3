import crypto from 'node:crypto'
import {hashPassword,digestToken,verifyPassword,verifyPasswordConstantTime} from './security.ts'
import {validPassword,validEmail,requestIp,OFFICIAL_COMPANY_NAME,configuredOwnerEmail,isBootstrapClaimAvailable} from './productionV2.ts'
import {resolveEffectiveEmailEnv,resolveEffectiveSmsEnv,isPublicHost} from './integrationsConfig.ts'
import {smsLoginConfig,smsPhone,sendMeliSms} from './smsTransport.ts'

const COMPANY_NAME=OFFICIAL_COMPANY_NAME||'آینده‌سازان زیست‌پژوه'

function safeEqualHex(a:string,b:string){
 try{
  const left=Buffer.from(a,'hex'),right=Buffer.from(b,'hex')
  return left.length>0&&left.length===right.length&&crypto.timingSafeEqual(left,right)
 }catch{return false}
}

export function emailTransportConfig(env:any=process.env){
 const from=String(env.EMAIL_FROM||'').trim()
 const apiUrl=String(env.EMAIL_API_URL||'').trim()
 const apiKey=String(env.EMAIL_API_KEY||'').trim()
 const smtpHost=String(env.SMTP_HOST||'').trim()
 const smtpPort=Number(env.SMTP_PORT||587)
 const smtpUser=String(env.SMTP_USER||'').trim()
 const smtpPass=String(env.SMTP_PASSWORD||'').trim()
 const emailLoginRequired=env.EMAIL_LOGIN_REQUIRED==='true'

 let validApiUrl=false
 if(apiUrl){
  try{
   const parsed=new URL(apiUrl)
   validApiUrl=['https:','http:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password
  }catch{validApiUrl=false}
 }

 const hasFrom=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)||/<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>/.test(from)
 if(apiUrl||apiKey){
  const missingVars:string[]=[]
  if(!validApiUrl)missingVars.push('EMAIL_API_URL')
  if(!apiKey)missingVars.push('EMAIL_API_KEY')
  if(!hasFrom)missingVars.push('EMAIL_FROM')
  return {
   configured:missingVars.length===0,
   transport:'api' as const,
   missingVars,
   emailLoginRequired,
   hasFrom,
   fromDomain:hasFrom?(from.match(/@([^\s@<>]+)/)?.[1]||''):'',
   smtpPort:null
  }
 }
 if(smtpHost){
  const missingVars:string[]=[]
  if(!hasFrom)missingVars.push('EMAIL_FROM')
  if(!Number.isInteger(smtpPort)||smtpPort<1||smtpPort>65535)missingVars.push('SMTP_PORT')
  if(smtpUser&&!smtpPass)missingVars.push('SMTP_PASSWORD')
  return {
   configured:missingVars.length===0,
   transport:'smtp' as const,
   missingVars,
   emailLoginRequired,
   hasFrom,
   fromDomain:hasFrom?(from.match(/@([^\s@<>]+)/)?.[1]||''):'',
   smtpPort
  }
 }
 return {
  configured:false,
  transport:'none' as const,
  missingVars:['EMAIL_FROM','SMTP_HOST (یا EMAIL_API_URL و EMAIL_API_KEY)'],
  emailLoginRequired,
  hasFrom,
  fromDomain:hasFrom?(from.match(/@([^\s@<>]+)/)?.[1]||''):'',
  smtpPort:null
 }
}

export function buildRecoveryEmail(code:string,purpose:string){
 const isReset=purpose==='reset'
 const safeCode=String(code).replace(/[^0-9A-Za-z-]/g,'')
 const subject=isReset
  ?'بازیابی رمز عبور حساب کاربری بایونوا'
  :'کد یک‌بارمصرف تأیید ورود به بایونوا'
 const heading=isReset
  ?'درخواست بازیابی رمز عبور'
  :'کد تأیید ورود به حساب کاربری'
 const intro=isReset
  ?'درخواستی برای بازنشانی رمز عبور حساب کاربری شما در سامانه بایونوا ثبت شده است. برای تعیین رمز عبور جدید، کد یک‌بارمصرف زیر را در صفحه بازیابی وارد کنید:'
  :'برای تکمیل ورود ایمن به حساب کاربری خود در سامانه بایونوا، کد تأیید یک‌بارمصرف زیر را وارد کنید:'
 const unintended=isReset
  ?'اگر شما درخواست بازیابی رمز عبور را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید؛ هیچ تغییری در رمز عبور حساب شما ایجاد نخواهد شد.'
  :'اگر شما قصد ورود به حساب خود را نداشته‌اید، این ایمیل را نادیده بگیرید و در صورت نیاز رمز عبور خود را تغییر دهید.'

 const text=[
  `بایونوا — شرکت ${COMPANY_NAME}`,
  subject,
  '',
  intro,
  '',
  `کد یک‌بارمصرف شما: ${safeCode}`,
  'مدت اعتبار: ۱۰ دقیقه (این کد فقط یک‌بار قابل استفاده است).',
  'هشدار امنیتی: این کد را در اختیار هیچ فرد دیگری، حتی تحت عنوان پشتیبانی، قرار ندهید.',
  '',
  unintended,
  '',
  `با احترام، تیم امنیت و پشتیبانی بایونوا (شرکت ${COMPANY_NAME})`
 ].join('\n')

 const html=`<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;text-align:right;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0f172a;padding:24px 28px;color:#ffffff;">
        <div style="font-size:20px;font-weight:700;letter-spacing:0.3px;">بایونوا | BioNOVA</div>
        <div style="font-size:12px;color:#cbd5e1;margin-top:6px;">شرکت ${COMPANY_NAME}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">${heading}</h1>
        <p style="margin:0 0 20px 0;font-size:14px;line-height:1.9;color:#334155;">${intro}</p>
        <div style="background:#f1f5f9;border:1px dashed #64748b;border-radius:12px;padding:18px;text-align:center;margin:20px 0;">
          <div style="font-size:12px;color:#475569;margin-bottom:8px;">کد تأیید یک‌بارمصرف</div>
          <div style="font-size:30px;font-weight:700;letter-spacing:8px;color:#0f172a;font-family:monospace;direction:ltr;">${safeCode}</div>
        </div>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;margin:18px 0;font-size:13px;line-height:1.8;color:#92400e;">
          <strong>نکات امنیتی مهم:</strong><br />
          • اعتبار این کد دقیقاً <strong>۱۰ دقیقه</strong> است و تنها یک‌بار قابل استفاده می‌باشد.<br />
          • این کد را به هیچ عنوان در اختیار فرد دیگری قرار ندهید.
        </div>
        <p style="margin:18px 0 0 0;font-size:13px;line-height:1.8;color:#475569;">${unintended}</p>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;font-size:12px;color:#64748b;">
        این پیام به‌صورت خودکار توسط سامانه رسمی بایونوا (شرکت ${COMPANY_NAME}) ارسال شده است.
      </td>
    </tr>
  </table>
</body>
</html>`

 return {subject,text,html}
}

export interface EmailAttachmentInput {
 filename: string;
 path?: string;
 content?: Buffer | string;
 contentType?: string;
}

 export async function sendCustomEmail(
 {
  to,
  subject,
  text,
  html,
  replyTo,
  attachments,
 }:{
  to:string,
  subject:string,
  text:string,
  html:string,
  replyTo?:string,
  attachments?:EmailAttachmentInput[],
 },
 env:any=process.env,
 fetcher:typeof fetch=fetch,
 smtpSendMail?:(transportOpts:any,mailOpts:any)=>Promise<any>
){
 const cfg=emailTransportConfig(env)
 if(!cfg.configured)throw Error('email unconfigured')
 const from=String(env.EMAIL_FROM).trim()
 const replyAddr=String(replyTo||env.EMAIL_REPLY_TO||'').trim()
 const provider=String(env.EMAIL_API_PROVIDER||'').trim().toLowerCase()
 const normalizedAttachments=Array.isArray(attachments)?attachments.filter((a)=>a&&a.filename&&(a.path||a.content)):[]

 if(cfg.transport==='api'){
  const apiUrl=String(env.EMAIL_API_URL).trim()
  const parsedApiUrl=new URL(apiUrl)
  if(fetcher===fetch&&(!['https:','http:'].includes(parsedApiUrl.protocol)||!isPublicHost(parsedApiUrl.hostname))){
   throw Error('email host blocked')
  }
  const apiKey=String(env.EMAIL_API_KEY).trim()
  const isBrevo=provider==='brevo'||apiUrl.includes('brevo.com')||apiUrl.includes('sendinblue.com')
  const fromMatch=from.match(/^(.+?)\s*<([^>]+)>$/)
  const fromEmail=fromMatch?fromMatch[2].trim():from
  const fromName=fromMatch?fromMatch[1].trim():'بایونوا | BioNOVA'
  const headers:Record<string,string>=isBrevo
   ?{'api-key':apiKey,'Content-Type':'application/json'}
   :{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'}

  const fs=await import('node:fs')
  const encodedAttachments=normalizedAttachments.map((att)=>{
   let b64=''
   if(Buffer.isBuffer(att.content)){
    b64=att.content.toString('base64')
   }else if(typeof att.content==='string'){
    b64=Buffer.from(att.content,'utf8').toString('base64')
   }else if(att.path&&fs.existsSync(att.path)){
    b64=fs.readFileSync(att.path).toString('base64')
   }
   return b64?{filename:att.filename,b64,contentType:att.contentType||'application/pdf'}:null
  }).filter(Boolean) as Array<{filename:string,b64:string,contentType:string}>

  const payload=isBrevo
   ?{
     sender:{name:fromName,email:fromEmail},
     to:[{email:to}],
     subject,
     textContent:text,
     htmlContent:html,
     ...(replyAddr?{replyTo:{email:replyAddr}}:{}),
     ...(encodedAttachments.length?{attachment:encodedAttachments.map((a)=>({name:a.filename,content:a.b64}))}:{}),
    }
   :{
     from,
     to,
     subject,
     text,
     html,
     ...(replyAddr?{reply_to:replyAddr}:{}),
     ...(encodedAttachments.length?{attachments:encodedAttachments.map((a)=>({filename:a.filename,content:a.b64,content_type:a.contentType}))}:{}),
    }
  const r=await fetcher(apiUrl,{
   method:'POST',
   headers,
   body:JSON.stringify(payload),
   signal:AbortSignal.timeout(15000),
   redirect:'error'
  })
  if(!r.ok)throw Error('email unavailable')
  let messageId:string|undefined
  try{
   const body:any=await r.json()
   messageId=body?.id||body?.messageId||undefined
  }catch{}
  return {transport:cfg.transport,messageId}
 }
 if(cfg.transport==='smtp'){
  const smtpHost=String(env.SMTP_HOST).trim()
  if(!isPublicHost(smtpHost))throw Error('smtp host blocked')
  const nodemailer=await import('nodemailer')
  const port=Number(env.SMTP_PORT||587)
  const secure=env.SMTP_SECURE==='true'||port===465
  const auth=env.SMTP_USER?{user:String(env.SMTP_USER),pass:String(env.SMTP_PASSWORD||'')}:undefined
  const mailAttachments=normalizedAttachments.map((att)=>({
   filename:att.filename,
   ...(att.path?{path:att.path}:{}),
   ...(att.content!==undefined?{content:att.content}:{}),
   ...(att.contentType?{contentType:att.contentType}:{}),
  }))
  const transportOpts={
   host:smtpHost,
   port,
   secure,
   ...(auth?{auth}:{}),
   connectionTimeout:15000
  }
  const mailOpts={
   from,
   to,
   subject,
   text,
   html,
   ...(replyAddr?{replyTo:replyAddr}:{}),
   ...(mailAttachments.length?{attachments:mailAttachments}:{}),
  }
  const info:any=smtpSendMail
   ?await smtpSendMail(transportOpts,mailOpts)
   :await nodemailer.default.createTransport(transportOpts).sendMail(mailOpts)
  return {transport:cfg.transport,messageId:info?.messageId||undefined}
 }
 throw Error('email unconfigured')
}

export async function deliverEmail(to:string,code:string,purpose:string,env:any=process.env,fetcher:typeof fetch=fetch){
 const {subject,text,html}=buildRecoveryEmail(code,purpose)
 await sendCustomEmail({to,subject,text,html},env,fetcher)
}

export async function deliverTestEmail(to:string,env:any=process.env,fetcher:typeof fetch=fetch){
 const cfg=emailTransportConfig(env)
 if(!cfg.configured)throw Error('email unconfigured')
 const subject='ایمیل آزمایشی سامانه بایونوا'
 const text=`این یک ایمیل آزمایشی از سامانه بایونوا (شرکت ${COMPANY_NAME}) جهت بررسی صحت پیکربندی سرویس ایمیل است.\nزمان ارسال: ${new Date().toISOString()}`
 const html=`<!doctype html><html lang="fa" dir="rtl"><body style="font-family:Tahoma,Arial,sans-serif;padding:24px;background:#f8fafc;color:#0f172a;direction:rtl"><div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:24px"><h2 style="margin-top:0;color:#0f172a">تأیید صحت سرویس ایمیل بایونوا</h2><p style="line-height:1.8;color:#334155">سرویس ارسال ایمیل سامانه بایونوا (شرکت ${COMPANY_NAME}) با موفقیت متصل و آزمایش شد.</p><p style="font-size:12px;color:#64748b">روش ارسال: ${cfg.transport.toUpperCase()}</p></div></body></html>`
 return sendCustomEmail({to,subject,text,html},env,fetcher)
}

const normalizeDigits=(s:string)=>String(s||'').replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x06f0)).replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x0660)).trim()

export function registerAuthV5(app:any,{readDb,writeDb,rateLimiter,deliver=deliverEmail,env=process.env,createSession,systemLogger,smsFetcher=fetch}:any){
 const MAX_CHALLENGES=50000,MAX_ATTEMPTS=100000
 const challenges=new Map<string,{hash:string,expires:number}>(),attempts=new Map<string,{count:number,until:number}>()
 const evictIfNeeded=<V>(map:Map<string,V>,limit:number)=>{
  if(map.size<limit)return
  const drop=Math.max(1,Math.floor(limit*0.1))
  let n=0
  for(const k of map.keys()){map.delete(k);if(++n>=drop)break}
 }
 const recordFailure=(k:string)=>{
  const now=Date.now()
  const old=attempts.get(k)
  const nextCount=(old&&old.until>now?old.count:0)+1
  // Progressive brute-force lockout: 5 -> 15m, 10 -> 1h, 15+ -> 6h
  const lockMs=nextCount>=15?6*3600000:nextCount>=10?3600000:900000
  if(!old)evictIfNeeded(attempts,MAX_ATTEMPTS)
  attempts.set(k,{count:nextCount,until:now+lockMs})
  return {count:nextCount,lockSec:Math.ceil(lockMs/1000)}
 }
 const tidy=setInterval(()=>{const now=Date.now();for(const [k,v] of challenges)if(v.expires<now)challenges.delete(k);for(const [k,v] of attempts)if(v.until<now)attempts.delete(k)},60000);tidy.unref()
 const effectiveEmailEnv=()=>resolveEffectiveEmailEnv(readDb?.(),env)
 const isTransportReady=()=>deliver!==deliverEmail||emailTransportConfig(effectiveEmailEnv()).configured

 // Superadmin read-only email transport readiness check (never exposes credentials)
 app.get('/api/admin/security/email-status',(req:any,res:any)=>{
  const user=req.user
  if(!user||user.role!=='superadmin')return res.status(user?403:401).json({error:'مجوز مشاهده وضعیت ایمیل را ندارید.'})
  res.set('Cache-Control','no-store')
  return res.json(emailTransportConfig(effectiveEmailEnv()))
 })

 // Superadmin live test email sender
 app.post('/api/admin/security/email-test',rateLimiter('email-test',5,900000),async(req:any,res:any)=>{
  const user=req.user
  if(!user||user.role!=='superadmin')return res.status(user?403:401).json({error:'فقط مدیر کل مجاز به ارسال ایمیل آزمایشی است.'})
  const to=String(req.body?.to||user.email||'').trim().toLowerCase()
  if(!validEmail(to))return res.status(400).json({error:'نشانی ایمیل گیرنده معتبر نیست.'})
  const eff=effectiveEmailEnv()
  const cfg=emailTransportConfig(eff)
  if(!cfg.configured)return res.status(503).json({error:'سرویس ایمیل هنوز پیکربندی نشده است.',missingVars:cfg.missingVars})
  try{
   const result=await deliverTestEmail(to,eff)
   return res.json({success:true,message:`ایمیل آزمایشی با موفقیت به ${to} ارسال شد.`,transport:result.transport})
  }catch{
   return res.status(502).json({error:'ارسال ایمیل آزمایشی ناموفق بود؛ تنظیمات SMTP یا API را بررسی کنید.'})
  }
 })

 // First-run superadmin setup status (locked automatically once claimed or when SUPERADMIN_PASSWORD env is set)
 app.get('/api/auth/bootstrap-status',(_req:any,res:any)=>{
  const db=readDb()
  const ownerEmail=configuredOwnerEmail(env)
  const claimAvailable=isBootstrapClaimAvailable(db,env)
  res.set('Cache-Control','no-store')
  return res.json({claimAvailable,ownerEmail:claimAvailable?ownerEmail:''})
 })

 app.get('/api/auth/captcha',rateLimiter('captcha',60,60000),(_req:any,res:any)=>{evictIfNeeded(challenges,MAX_CHALLENGES);const id=crypto.randomBytes(24).toString('hex'),code=String(crypto.randomInt(10000,100000));challenges.set(id,{hash:digestToken(code),expires:Date.now()+300000});const digits=code.split('').map((c,i)=>`<text x="${18+i*30}" y="40" transform="rotate(${i%2?12:-9} ${18+i*30} 40)">${c}</text>`).join('');res.set('Cache-Control','no-store').json({id,image:`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="60"><rect width="180" height="60" fill="#eef2ff"/><path d="M0 15L180 45M0 48L180 10" stroke="#a5b4fc"/><g fill="#172554" font-size="28" font-family="monospace">${digits}</g></svg>`).toString('base64')}`})})
 app.use(['/api/auth/login','/api/auth/register','/api/auth/forgot-password','/api/auth/bootstrap-claim','/api/auth/otp/request'],(req:any,res:any,next:any)=>{if(req.method!=='POST')return next();const c=challenges.get(req.body?.captchaId);challenges.delete(req.body?.captchaId);const normalizedCaptcha=normalizeDigits(req.body?.captcha||'');if(!c||c.expires<Date.now()||!safeEqualHex(c.hash,digestToken(normalizedCaptcha))){systemLogger?.log({requestId:req.requestId,level:'warn',category:'security',event:'CAPTCHA_FAILED',message:'کد امنیتی نامعتبر یا منقضی‌شده در مسیر احراز هویت',ip:requestIp(req),method:req.method,route:req.path,status:400,userAgent:String(req.headers['user-agent']||'')});return res.status(400).json({error:'کد امنیتی صحیح نیست یا منقضی شده است.'})}next()})

 app.post('/api/auth/bootstrap-claim',rateLimiter('bootstrap-claim',5,900000),(req:any,res:any)=>{
  const db=readDb()
  if(!isBootstrapClaimAvailable(db,env)){
   return res.status(403).json({error:'راه‌اندازی اولیه حساب مدیر کل قبلاً انجام شده یا از طریق تنظیمات سرور قفل شده است.'})
  }
  const ownerEmail=configuredOwnerEmail(env)
  const requestedEmail=String(req.body?.email||ownerEmail).trim().toLowerCase()
  if(!validEmail(requestedEmail))return res.status(400).json({error:'نشانی ایمیل معتبر وارد کنید.'})
  if(!validPassword(req.body?.password)){
   return res.status(400).json({error:'رمز عبور باید حداقل ۸ کاراکتر و شامل یک حرف بزرگ انگلیسی (A–Z)، یک عدد (0–9) و یک نشانه خاص مانند !@#$% باشد.'})
  }
  let owner=(db.users||[]).find((u:any)=>u.role==='superadmin'&&!u.disabled&&(u.email?.toLowerCase()===ownerEmail||u.id===db.staffProvisioned?.[ownerEmail]?.id))
  if(requestedEmail!==ownerEmail&&db.users.some((u:any)=>u.id!==owner?.id&&u.email?.toLowerCase()===requestedEmail)){
   return res.status(400).json({error:'این ایمیل قبلاً در حساب دیگری ثبت شده است.'})
  }
  const passwordHash=hashPassword(req.body.password)
  if(!owner){
   owner={id:crypto.randomUUID(),name:String(req.body?.name||'آرش آماده طاهری').trim().slice(0,150)||'مدیر کل',email:requestedEmail,role:'superadmin',title:'مدیرعامل',phone:'',isStaff:true,interests:[],progress:{},avatarUrl:'/team/Arash.jpg',passwordHash,mustChangePassword:false,bootstrapClaimed:true,createdAt:new Date().toISOString()}
   db.users.push(owner)
  } else {
   owner.email=requestedEmail
   owner.passwordHash=passwordHash
   owner.mustChangePassword=false
   owner.bootstrapClaimed=true
   delete owner.temporaryPasswordExpiresAt
  }
  db.staffProvisioned ||= {}
  db.staffProvisioned[ownerEmail]={role:'superadmin',id:owner.id}
  db.staffProvisioned[requestedEmail]={role:'superadmin',id:owner.id}
  db.sessions=(db.sessions||[]).filter((s:any)=>s.userId!==owner.id)
  writeDb(db)
  const token=typeof createSession==='function'?createSession(owner,res):''
  const {passwordHash:_h,...safeOwner}=owner
  return res.json({success:true,email:owner.email,user:safeOwner,token,message:'رمز عبور مدیر کل با موفقیت ثبت شد و وارد پنل مدیریت شدید.'})
 })

 app.use('/api/auth/login',(req:any,res:any,next:any)=>{if(req.method!=='POST')return next();const email=String(req.body.email||'').trim().toLowerCase(),key=digestToken(email),ip=requestIp(req),ipKey='ip:'+ip,now=Date.now();for(const k of [key,ipKey]){const rec=attempts.get(k);if((rec?.count||0)>=(k===key?5:30)&&rec!.until>now){const retrySec=Math.max(60,Math.ceil((rec!.until-now)/1000));systemLogger?.log({requestId:req.requestId,level:'warn',category:'security',event:'BRUTE_FORCE_LOCKOUT',message:`قفل موقت ورود پس از ${rec!.count} تلاش ناموفق`,userEmail:email||null,ip,method:req.method,route:req.path,status:429,userAgent:String(req.headers['user-agent']||''),metadata:{scope:k===key?'account':'ip',attempts:rec!.count,retrySec}});return res.status(429).set('Retry-After',String(retrySec)).json({error:'ورود موقتاً محدود شد؛ ۱۵ دقیقه بعد تلاش کنید.'})}}res.once('finish',()=>{for(const k of [key,ipKey])if(res.statusCode===401)recordFailure(k);else if(res.statusCode===200)attempts.delete(k)});next()})

 const issue=async(email:string,purpose:string)=>{
  // Prevent account enumeration: verify transport readiness BEFORE looking up the user.
  if(!isTransportReady())throw Error('email unconfigured')
  const db=readDb(),user=db.users.find((u:any)=>u.email.toLowerCase()===email&&!u.disabled&&!(u.accessLimit==='suspended'&&(!u.limitUntil||u.limitUntil>Date.now())))
  if(!user)return
  const code=String(crypto.randomInt(100000,1000000)),id=crypto.randomUUID()
  db.emailChallenges=(db.emailChallenges||[]).filter((c:any)=>c.expires>Date.now()&&!(c.userId===user.id&&c.purpose===purpose))
  db.emailChallenges.push({id,userId:user.id,purpose,hash:digestToken(code),expires:Date.now()+600000,attempts:0})
  writeDb(db)
  try{
   if(deliver===deliverEmail){
    await deliverEmail(email,code,purpose,effectiveEmailEnv())
   } else {
    await deliver(email,code,purpose)
   }
  }catch{
   const latest=readDb()
   latest.emailChallenges=(latest.emailChallenges||[]).filter((c:any)=>c.id!==id)
   writeDb(latest)
   throw Error('email unavailable')
  }
 }

 app.post('/api/auth/forgot-password',rateLimiter('forgot',5,900000),async(req:any,res:any)=>{
  const email=String(req.body?.email||'').trim().toLowerCase()
  if(!email||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
   return res.status(400).json({error:'نشانی ایمیل معتبر وارد کنید.'})
  }
  if(!isTransportReady()){
   return res.status(503).json({error:'سرویس ارسال ایمیل هنوز در سرور پیکربندی نشده است؛ لطفاً با پشتیبانی تماس بگیرید.'})
  }
  try{
   await issue(email,'reset')
   return res.json({message:'اگر حساب فعالی با این ایمیل وجود داشته باشد، کد یک‌بارمصرف بازیابی به مدت ۱۰ دقیقه ارسال می‌شود.'})
  }catch{
   // Do not leak whether the requested email exists if upstream delivery fails.
   return res.status(503).json({error:'ارسال ایمیل در دسترس نیست؛ لطفاً دقایقی بعد دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.'})
  }
 })

 app.post('/api/auth/email-code',rateLimiter('email-code',5,900000),async(req:any,res:any)=>{
  const email=String(req.body?.email||'').trim().toLowerCase(),key=digestToken(email),ip=requestIp(req),ipKey='ip:'+ip,now=Date.now()
  for(const k of [key,ipKey]){
   const rec=attempts.get(k)
   if((rec?.count||0)>=(k===key?5:30)&&rec!.until>now){
    const retrySec=Math.max(60,Math.ceil((rec!.until-now)/1000))
    systemLogger?.log({requestId:req.requestId,level:'warn',category:'security',event:'BRUTE_FORCE_LOCKOUT',message:`قفل موقت دریافت کد ورود پس از ${rec!.count} تلاش ناموفق`,userEmail:email||null,ip,method:req.method,route:req.path,status:429,userAgent:String(req.headers['user-agent']||''),metadata:{scope:k===key?'account':'ip',attempts:rec!.count,retrySec}})
    return res.status(429).set('Retry-After',String(retrySec)).json({error:'ورود موقتاً محدود شد؛ دقایقی بعد تلاش کنید.'})
   }
  }
  const db=readDb(),u=db.users.find((u:any)=>u.email.toLowerCase()===email)
  const validPass=verifyPasswordConstantTime(String(req.body?.password||''),u?.passwordHash)
  if(!u||u.disabled||!validPass){
   recordFailure(key);recordFailure(ipKey)
   systemLogger?.log({requestId:req.requestId,level:'warn',category:'auth',event:'EMAIL_CODE_AUTH_FAILED',message:'تلاش ناموفق برای دریافت کد ورود ایمیلی',userEmail:email||null,ip,method:req.method,route:req.path,status:401})
   return res.status(401).json({error:'ایمیل یا رمز عبور نامعتبر است.'})
  }
  try{
   await issue(u.email,'login')
   res.json({message:'کد تأیید ایمیل ارسال شد.'})
  }catch{
   res.status(503).json({error:'ارسال ایمیل ممکن نشد؛ سرویس ایمیل هنوز آماده نیست.'})
  }
 })

 function consume(body:any,purpose:string){
  const db=readDb()
  const u=db.users.find((u:any)=>u.email.toLowerCase()===String(body.email||'').trim().toLowerCase())
  const c=(db.emailChallenges||[]).find((c:any)=>c.userId===u?.id&&c.purpose===purpose&&c.expires>Date.now())
  if(!c||c.attempts>=5)return null
  c.attempts++
  const ok=safeEqualHex(c.hash,digestToken(String(body.code||'').trim()))
  if(ok||c.attempts>=5){
   db.emailChallenges=db.emailChallenges.filter((x:any)=>x.id!==c.id)
  }
  writeDb(db)
  return ok?u:null
 }

 app.post('/api/auth/reset-password',rateLimiter('reset',10,900000),(req:any,res:any)=>{
  if(!validPassword(req.body.password))return res.status(400).json({error:'رمز جدید باید حداقل ۸ کاراکتر و شامل یک حرف بزرگ انگلیسی (A–Z)، یک عدد (0–9) و یک نشانه خاص مانند !@#$% باشد.'})
  const u=consume(req.body,'reset')
  if(!u||u.disabled)return res.status(400).json({error:'کد معتبر نیست یا منقضی شده است.'})
  const db=readDb(),target=db.users.find((v:any)=>v.id===u.id)
  target.passwordHash=hashPassword(req.body.password)
  target.mustChangePassword=false
  delete target.temporaryPasswordExpiresAt
  db.sessions=(db.sessions||[]).filter((s:any)=>s.userId!==u.id)
  writeDb(db)
  res.clearCookie?.('bionova_session_v3')
  res.json({message:'رمز عبور با موفقیت تغییر کرد؛ اکنون با رمز جدید وارد شوید.'})
 })

 app.use('/api/auth/login',(req:any,res:any,next:any)=>{
  if(req.method!=='POST'||effectiveEmailEnv().EMAIL_LOGIN_REQUIRED!=='true')return next()
  const db=readDb(),u=db.users.find((u:any)=>u.email.toLowerCase()===String(req.body.email||'').trim().toLowerCase())
  if(!u||!verifyPassword(req.body.password||'',u.passwordHash))return next()
  const verified=consume(req.body,'login')
  if(!verified)return res.status(403).json({error:'کد تأیید ایمیل را درخواست و وارد کنید.',code:'EMAIL_VERIFICATION_REQUIRED'})
  const latest=readDb()
  latest.users.find((v:any)=>v.id===u.id).emailVerifiedAt=new Date().toISOString()
  writeDb(latest)
  next()
 })

 app.post('/api/auth/otp/request',rateLimiter('sms-otp-req',5,900000),async(req:any,res:any)=>{
  const phone=smsPhone(req.body?.phone)
  if(!phone)return res.status(400).json({error:'شماره موبایل معتبر ایران (مانند 09123456789) وارد کنید.'})
  const db=readDb()
  const cfg=smsLoginConfig(resolveEffectiveSmsEnv(db,env))
  if(!cfg.enabled)return res.status(503).json({error:'سرویس ارسال پیامک هنوز در تنظیمات سرور فعال نیست؛ لطفاً با ایمیل و رمز عبور وارد شوید.'})
  const phoneHash=digestToken('sms:'+phone),ip=requestIp(req),ipKey='ip:'+ip,now=Date.now()
  for(const k of [phoneHash,ipKey]){
   const rec=attempts.get(k)
   if((rec?.count||0)>=(k===phoneHash?5:25)&&rec!.until>now){
    const retrySec=Math.max(60,Math.ceil((rec!.until-now)/1000))
    return res.status(429).set('Retry-After',String(retrySec)).json({error:'تعداد درخواست‌های کد پیامکی بیش از حد مجاز بود؛ دقایقی بعد تلاش کنید.'})
   }
  }
  const matching=(db.users||[]).filter((u:any)=>!u.disabled&&!(u.accessLimit==='suspended'&&(!u.limitUntil||u.limitUntil>now))&&smsPhone(u.phone)===phone)
  if(matching.length>1){
   return res.status(409).json({error:'چند حساب با این شماره ثبت شده است؛ لطفاً با ایمیل و رمز عبور وارد شوید.'})
  }
  if(matching.length===0){
   return res.json({message:'اگر حساب فعالی با این شماره موبایل وجود داشته باشد، کد تأیید ۶ رقمی پیامک می‌شود.'})
  }
  const target=matching[0]
  const code=String(crypto.randomInt(100000,1000000)),id=crypto.randomUUID()
  db.smsChallenges=(db.smsChallenges||[]).filter((c:any)=>c.expires>now&&c.phoneHash!==phoneHash)
  db.smsChallenges.push({id,userId:target.id,phoneHash,hash:digestToken(code),expires:now+600000,attempts:0})
  writeDb(db)
  try{
   const message = cfg.dedicatedPattern ? code : `کد ورود به بایونوا: ${code} (اعتبار ۱۰ دقیقه)`
   const outcome = await sendMeliSms(cfg, [phone], message, smsFetcher)
   if(outcome.status!=='accepted')throw Error('sms failed')
   return res.json({message:'کد تأیید ۶ رقمی به شماره موبایل شما ارسال شد (اعتبار ۱۰ دقیقه).'})
  }catch{
   const latest=readDb()
   latest.smsChallenges=(latest.smsChallenges||[]).filter((c:any)=>c.id!==id)
   writeDb(latest)
   return res.status(503).json({error:'ارسال پیامک کد ورود ناموفق بود؛ دقایقی بعد دوباره تلاش کنید یا با ایمیل وارد شوید.'})
  }
 })

 app.post('/api/auth/otp/verify',rateLimiter('sms-otp-verify',10,900000),(req:any,res:any)=>{
  const phone=smsPhone(req.body?.phone)
  const code=normalizeDigits(String(req.body?.code||''))
  if(!phone||!/^\d{6}$/.test(code))return res.status(400).json({error:'شماره موبایل و کد تأیید ۶ رقمی معتبر وارد کنید.'})
  const phoneHash=digestToken('sms:'+phone),ip=requestIp(req),ipKey='ip:'+ip,now=Date.now()
  for(const k of [phoneHash,ipKey]){
   const rec=attempts.get(k)
   if((rec?.count||0)>=(k===phoneHash?5:25)&&rec!.until>now){
    const retrySec=Math.max(60,Math.ceil((rec!.until-now)/1000))
    return res.status(429).set('Retry-After',String(retrySec)).json({error:'ورود با کد پیامکی موقتاً محدود شد؛ ۱۵ دقیقه بعد تلاش کنید.'})
   }
  }
  const db=readDb()
  const c=(db.smsChallenges||[]).find((item:any)=>item.phoneHash===phoneHash&&item.expires>now)
  if(!c||c.attempts>=5){
   recordFailure(phoneHash);recordFailure(ipKey)
   return res.status(401).json({error:'کد تأیید معتبر نیست یا منقضی شده است.'})
  }
  c.attempts++
  const ok=safeEqualHex(c.hash,digestToken(code))
  if(ok||c.attempts>=5){
   db.smsChallenges=(db.smsChallenges||[]).filter((x:any)=>x.id!==c.id)
  }
  if(!ok){
   writeDb(db)
   recordFailure(phoneHash);recordFailure(ipKey)
   return res.status(401).json({error:'کد تأیید اشتباه یا منقضی شده است.'})
  }
  const u=(db.users||[]).find((user:any)=>user.id===c.userId&&!user.disabled&&!(user.accessLimit==='suspended'&&(!user.limitUntil||user.limitUntil>now)))
  if(!u){
   writeDb(db)
   return res.status(401).json({error:'حساب کاربری یافت نشد یا مسدود شده است.'})
  }
  u.lastLoginAt=new Date().toISOString()
  writeDb(db)
  attempts.delete(phoneHash);attempts.delete(ipKey)
  const token=typeof createSession==='function'?createSession(u,res):''
  const {passwordHash:_h,...safeUser}=u
  systemLogger?.log({requestId:req.requestId,level:'info',category:'auth',event:'OTP_LOGIN_SUCCESS',message:`ورود موفق با کد پیامکی: ${u.email||phone}`,userId:u.id,userEmail:u.email,ip,method:req.method,route:req.path,status:200})
  return res.json({user:safeUser,token})
 })
}
