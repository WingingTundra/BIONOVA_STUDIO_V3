import crypto from 'node:crypto'
import {CHART_GROUPS,TEAM_GROUPS,sortTeam} from '../src/lib/team.ts'
const has=(o:any,key:string)=>Object.hasOwn(o,key)
function memberFields(input:any,existing:any={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('اطلاعات عضو معتبر نیست.')
 const out={...existing}
 for(const [key,max] of Object.entries({name:160,role:240,bio:3000,education:400,city:100})){
  if(has(input,key)){if(typeof input[key]!=='string'||input[key].length>max)throw Error('طول یا نوع اطلاعات عضو معتبر نیست.');out[key]=input[key].trim()}
 }
 if(!out.name||!out.role)throw Error('نام و سمت عضو الزامی است.')
 if(has(input,'group')){if(typeof input.group!=='string'||!Object.hasOwn(TEAM_GROUPS,input.group)&&input.group!==existing.group)throw Error('گروه عضو معتبر نیست.');out.group=input.group}
 out.group||='managers'
 if(has(input,'imageUrl')){
  if(typeof input.imageUrl!=='string'||input.imageUrl.length>2048)throw Error('آدرس تصویر معتبر نیست.')
  const image=input.imageUrl.trim()
  if(image&&!/^\/(?!\/)[^\x00-\x20<>]*$/.test(encodeURI(image))&&!/^https:\/\//i.test(image))throw Error('تصویر باید فایل سایت یا آدرس HTTPS باشد.')
  if(image&&/^https:/i.test(image)){try{const url=new URL(image);if(url.username||url.password)throw Error()}catch{throw Error('آدرس تصویر معتبر نیست.')}}
  out.imageUrl=image;out.image=image
 }
 if(has(input,'focalPoint')){if(!['auto','top','center','bottom'].includes(input.focalPoint))throw Error('برش تصویر معتبر نیست.');out.focalPoint=input.focalPoint}
 if(has(input,'isActive')){if(typeof input.isActive!=='boolean')throw Error('وضعیت نمایش معتبر نیست.');out.isActive=input.isActive}
 if(has(input,'chartGroups')){
  if(!Array.isArray(input.chartGroups)||input.chartGroups.length>12||input.chartGroups.some((g:any)=>typeof g!=='string'||!Object.hasOwn(CHART_GROUPS,g)))throw Error('جایگاه عضو در چارت معتبر نیست.')
  out.chartGroups=[...new Set(input.chartGroups)]
 }
 if(has(input,'order')&&(!Number.isSafeInteger(input.order)||input.order<1||input.order>10000))throw Error('ترتیب نمایش باید عدد صحیح مثبت باشد.')
 return out
}
const sequenced=(rows:any[])=>rows.map((row,index)=>({...row,order:index+1}))
export function registerTeamCms(app:any,{readDb,writeDb,getAuthUser,addAuditLog=()=>{}}:any){
 const owner=(req:any,res:any,next:any)=>{const user=getAuthUser(req);if(!user)return res.status(401).json({error:'ابتدا وارد حساب شوید.'});if(user.role!=='superadmin'||user.disabled||user.mustChangePassword)return res.status(403).json({error:'مدیریت اعضای تیم فقط برای مدیرکل مجاز است.'});req.user=user;next()}
 const save=(req:any,res:any,db:any,action:string,member?:any)=>{writeDb(db);addAuditLog(action,req.user.name,member?.name||`${db.team.length} عضو تیم`,req);res.json({success:true,team:sortTeam(db.team),...(member?{member}: {})})}
 const action=(fn:any)=>(req:any,res:any)=>{try{fn(req,res)}catch(error:any){res.status(400).json({error:error.message||'ذخیره عضو انجام نشد.'})}}
 app.get('/api/cms/team',(req:any,res:any)=>{const owner=getAuthUser(req)?.role==='superadmin';res.set('Cache-Control','no-store');res.json(sortTeam((readDb().team||[]).filter((m:any)=>owner||m.isActive!==false)))})
 app.post('/api/cms/team',owner,action((req:any,res:any)=>{
  const db=readDb(),rows=sortTeam(db.team||[])
  const member={...memberFields(req.body),id:'team-'+crypto.randomUUID(),isActive:req.body.isActive!==false}
  rows.splice(Math.min((req.body.order||rows.length+1)-1,rows.length),0,member);db.team=sequenced(rows)
  save(req,res,db,'ADD_TEAM_MEMBER',db.team.find((m:any)=>m.id===member.id))
 }))
 // The specific reorder path is intentionally registered before the member path.
 app.put('/api/cms/team/reorder',owner,action((req:any,res:any)=>{
  const db=readDb(),rows=sortTeam(db.team||[]),ids=rows.map((m:any)=>m.id),incoming=req.body.orderedIds
  if(!Array.isArray(incoming)||incoming.length!==ids.length||incoming.some((id:any)=>typeof id!=='string'||!ids.includes(id))||new Set(incoming).size!==ids.length)return res.status(400).json({error:'ترتیب باید همه اعضا را دقیقاً یک‌بار شامل شود.'})
  if(req.body.expectedIds!==undefined&&JSON.stringify(req.body.expectedIds)!==JSON.stringify(ids))return res.status(409).json({error:'فهرست اعضا تغییر کرده است؛ ابتدا به‌روزرسانی کنید و دوباره ترتیب را مشخص کنید.'})
  const byId=new Map(rows.map((m:any)=>[m.id,m]));db.team=sequenced(incoming.map((id:string)=>byId.get(id)));save(req,res,db,'REORDER_TEAM_MEMBERS')
 }))
 app.put('/api/cms/team/:id',owner,action((req:any,res:any)=>{
  const db=readDb(),rows=sortTeam(db.team||[]),index=rows.findIndex((m:any)=>m.id===req.params.id)
  if(index<0)return res.status(404).json({error:'عضو تیم یافت نشد.'})
  const member=memberFields(req.body,rows[index]);rows.splice(index,1)
  rows.splice(has(req.body,'order')?Math.min(req.body.order-1,rows.length):index,0,member);db.team=sequenced(rows)
  save(req,res,db,'UPDATE_TEAM_MEMBER',db.team.find((m:any)=>m.id===member.id))
 }))
 // Retained for clients using the existing full-list editor.
 app.put('/api/cms/team',owner,action((req:any,res:any)=>{
  if(!Array.isArray(req.body)||req.body.length>1000)return res.status(400).json({error:'فهرست اعضا معتبر نیست.'})
  const db=readDb(),ids=new Set(),byId=new Map((db.team||[]).map((m:any)=>[m.id,m]))
  const rows=req.body.map((m:any)=>{if(!m||typeof m.id!=='string'||!m.id.trim()||m.id.length>100||ids.has(m.id))throw Error('شناسه اعضا باید معتبر و یکتا باشد.');ids.add(m.id);return {...memberFields(m,byId.get(m.id)||{}),id:m.id}})
  db.team=sequenced(sortTeam(rows));save(req,res,db,'CMS_UPDATE_TEAM')
 }))
 app.delete('/api/cms/team/:id',owner,action((req:any,res:any)=>{
  const db=readDb(),target=(db.team||[]).find((m:any)=>m.id===req.params.id)
  if(!target)return res.status(404).json({error:'عضو تیم یافت نشد.'})
  db.team=sequenced(sortTeam(db.team).filter((m:any)=>m.id!==target.id));save(req,res,db,'DELETE_TEAM_MEMBER',target)
 }))
}
