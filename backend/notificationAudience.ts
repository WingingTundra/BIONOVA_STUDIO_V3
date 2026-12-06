import {canAdmin} from '../src/lib/adminPermissions.ts'
const adminTypes:Record<string,'support'|'content'>={contact_inquiry:'support',support_ticket:'support',article_submission:'content'}
const personalTypes=new Set(['order_status','certificate_issued','ticket_reply','article_approved','article_rejected','promo_reward','question_answered','admin_direct','private_message'])
const courseTypes=new Set(['event_link_release','event_materials'])
export function canSeeNotification(notification:any,user:any,db:any={}){
 if(!notification||user?.disabled)return false
 const adminScope=adminTypes[notification.type]
 if(adminScope)return !!user&&(notification.userId==='all'||notification.userId===user.id)&&canAdmin(user,adminScope)
 if(/^\/(?:admin|superadmin)(?:\/|$)/.test(String(notification.link||'')))return !!user&&['admin','superadmin'].includes(user.role)&&(notification.userId==='all'||notification.userId===user.id)
 if(courseTypes.has(notification.type)){
  if(!user)return false
  if(canAdmin(user,'events'))return true
  return !!notification.courseId&&(db.orders||[]).some((o:any)=>o.userId===user.id&&o.serviceId===notification.courseId&&['تأیید و پرداخت شد','تکمیل شده'].includes(o.status))
 }
 if(notification.userId==='all')return !personalTypes.has(notification.type)
 return !!user&&notification.userId===user.id
}
