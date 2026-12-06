import {canSeeNotification} from './notificationAudience.ts'
import crypto from 'node:crypto'
import {ADMIN_SCOPES, canAdmin} from '../src/lib/adminPermissions.ts'
export const ARCHIVE_KINDS = {
 contacts: {collection:'contactMessages',scope:'support',label:'پیام تماس'},
 tickets: {collection:'tickets',scope:'support',label:'تیکت'},
 notifications: {collection:'notifications',scope:'messaging',label:'اعلان'},
 messages: {collection:'dispatchedMessages',scope:'messaging',label:'سابقه ارسال پیام'},
 ledger: {collection:'accountingEntries',scope:'finance',label:'سند حسابداری'},
 expenses: {collection:'operatingExpenses',scope:'finance',label:'هزینه'},
 abandoned: {collection:'abandonedCheckouts',scope:'finance',label:'ثبت‌نام رهاشده'},
 receipts: {collection:'orders',scope:'finance',label:'فیش پرداخت'},
 products: {collection:'educationalProducts',scope:'content',label:'محصول آموزشی'},
 event_questions: {collection:'eventQuestions',scope:'events',label:'پرسش رویداد'}
} as const
export function registerAdminActions(app:any,{readDb,writeDb,getAuthUser}:any){
 const access=(req:any,res:any,scope:any)=>{const u=getAuthUser(req); if(!u || !canAdmin(u,scope)){res.status(u?403:401).json({error:'مجوز این عملیات را ندارید.'});return null}return u}
 app.put('/api/admin/users/:id/permissions',(req:any,res:any)=>{
  const actor=getAuthUser(req);if(actor?.role!=='superadmin'||actor.disabled)return res.sendStatus(403)
  const permissions=req.body.permissions
  if(!Array.isArray(permissions)||permissions.some((s:any)=>typeof s!=='string'||!Object.hasOwn(ADMIN_SCOPES,s)))return res.status(400).json({error:'دسترسی انتخاب‌شده معتبر نیست.'})
  const db=readDb(),u=db.users.find((u:any)=>u.id===req.params.id)
  if(!u)return res.sendStatus(404)
  if(u.role!=='admin')return res.status(400).json({error:'این تنظیم برای حساب ادمین است؛ دسترسی مدیرکل کامل است.'})
  u.adminPermissions=[...new Set(permissions)];writeDb(db);res.json({success:true,permissions:u.adminPermissions})
 })
 app.get('/api/admin/member-notifications',(req:any,res:any)=>{if(!access(req,res,'messaging'))return;res.json(readDb().notifications||[])})
 app.delete('/api/admin/records/:kind/:id',(req:any,res:any)=>{
  const kind=req.params.kind as keyof typeof ARCHIVE_KINDS,config=ARCHIVE_KINDS[kind]
  if(!config)return res.sendStatus(404)
  const actor=access(req,res,config.scope);if(!actor)return
  const db=readDb(),rows=db[config.collection]||[],index=rows.findIndex((r:any)=>r.id===req.params.id)
  if(index<0)return res.sendStatus(404)
  const row=rows[index]
  if(kind==='receipts'&&row.receiptArchived)return res.status(409).json({error:'این فیش قبلاً حذف شده است.'})
  const payload=kind==='receipts'?{receipt:row.receipt,receiptImageUrl:row.receiptImageUrl}:structuredClone(row)
  const archive={id:crypto.randomUUID(),kind,recordId:row.id,label:config.label,title:row.subject||row.title||row.serviceTitle||row.number||row.recipientName||row.name||row.id,payload,deletedAt:new Date().toISOString(),actorId:actor.id}
  db.recycleBin||=[];db.recycleBin.unshift(archive)
  if(kind==='receipts') { row.receiptArchived=true } else rows.splice(index,1)
  writeDb(db);res.json({success:true,archiveId:archive.id})
 })
 app.get('/api/admin/recycle-bin',(req:any,res:any)=>{
  const u=getAuthUser(req);if(!u||!['admin','superadmin'].includes(u.role))return res.sendStatus(403)
  res.json((readDb().recycleBin||[]).filter((r:any)=>{const c=ARCHIVE_KINDS[r.kind as keyof typeof ARCHIVE_KINDS];return c&&canAdmin(u,c.scope)}).map(({payload,...r}:any)=>r))
 })
 app.post('/api/admin/recycle-bin/:id/restore',(req:any,res:any)=>{
  const db=readDb(),archive=(db.recycleBin||[]).find((r:any)=>r.id===req.params.id)
  if(!archive)return res.sendStatus(404)
  const config=ARCHIVE_KINDS[archive.kind as keyof typeof ARCHIVE_KINDS];if(!config)return res.sendStatus(400)
  if(!access(req,res,config.scope))return
  const rows=db[config.collection]||=[]
  const existing=rows.find((r:any)=>r.id===archive.recordId)
  if(archive.kind==='receipts') {
   if(!existing||!existing.receiptArchived)return res.status(409).json({error:'وضعیت فیش تغییر کرده است؛ بازیابی ممکن نیست.'})
   existing.receiptArchived=false
  }else{
   if(existing)return res.status(409).json({error:'رکوردی با این شناسه وجود دارد.'})
   rows.push(archive.payload)
  }
  db.recycleBin=db.recycleBin.filter((r:any)=>r.id!==archive.id);writeDb(db);res.json({success:true})
 })
 app.delete('/api/user/notifications/:id',(req:any,res:any)=>{
  const u=getAuthUser(req);if(!u)return res.sendStatus(401)
  const db=readDb(),n=(db.notifications||[]).find((n:any)=>n.id===req.params.id&&canSeeNotification(n,u,db))
  if(!n)return res.sendStatus(404)
  n.hiddenFor=[...new Set([...(n.hiddenFor||[]),u.id])];writeDb(db);res.json({success:true})
 })
}
