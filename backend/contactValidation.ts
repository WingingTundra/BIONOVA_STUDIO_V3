import {validEmail} from './productionV2.ts'
export function validContactMessage(body: unknown): boolean {
  if(!body || typeof body!=='object' || Array.isArray(body)) return false
  const {name,email,message,phone,subject}=body as Record<string,unknown>
  return typeof name==='string' && !!name.trim() && name.length<=120 &&
    typeof email==='string' && email.length<=254 && validEmail(email.trim()) &&
    typeof message==='string' && !!message.trim() && message.length<=5000 &&
    (phone===undefined || typeof phone==='string' && phone.length<=32) &&
    (subject===undefined || typeof subject==='string' && subject.length<=200)
}
