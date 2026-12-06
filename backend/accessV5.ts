import {paidStatuses} from './questionAccess.ts'
import {normalizeText} from '../src/lib/questionBank.ts'
export type Scope={system?:string|string[];exam?:string|string[];year?:string|string[];department?:string|string[];tag?:string|string[];tagMode?:'all'|'any'}
export const scopeValues=(v:unknown):string[]=>Array.isArray(v)?v as string[]:typeof v==='string'?[v]:[]
export function normalizeScope(raw:any):Scope|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['system','exam','year','department','tag','tagMode'].includes(k)))return null
 const out:any={}
 for(const key of ['system','exam','year','department','tag'])if(raw[key]!==undefined){const values=scopeValues(raw[key]);if(!values.length||values.length>50||values.some(v=>typeof v!=='string'||!v.trim()||v.length>150))return null;const clean=[...new Set(values.map(v=>key==='tag'||key==='year'?normalizeText(v):v.trim()))].sort();if(key==='year'&&clean.some(v=>(!/^1[345][0-9]{2}$/.test(v)||Number(v)>1500)))return null;out[key]=clean.length===1?clean[0]:clean}
 if(!Object.keys(out).length)return null
 if(raw.tagMode!==undefined){if(!out.tag||!['all','any'].includes(raw.tagMode))return null;out.tagMode=raw.tagMode}
 return out
}
export function scopesFor(db:any,user:any,now=Date.now()):Scope[]{return (db.orders||[]).filter((o:any)=>user&&o.userId===user.id&&o.serviceType==='question_subscription'&&paidStatuses.includes(o.status)&&Date.parse(o.subscriptionStartsAt)<=now&&Date.parse(o.subscriptionExpiresAt)>now).map((o:any)=>normalizeScope(o.subscriptionScope||{system:o.subscriptionSystem})).filter(Boolean)}
export function matchesScope(q:any,raw:Scope){const s=normalizeScope(raw);if(!s)return false;const has=(key:'system'|'department',values:string[])=>!s[key]||scopeValues(s[key]).some(v=>values.includes(v));if(!has('system',q.bodySystems||[])||!has('department',q.departments||[]))return false;const tags=(q.tags||[]).map(normalizeText),years=scopeValues(s.year),exams=scopeValues(s.exam),sources=q.examSources||[];if(exams.length&&!sources.some((e:any)=>exams.includes(e.examId)&&(!years.length||years.includes(String(e.year))||!sources.some((x:any)=>x.year)&&tags.some((t:string)=>years.includes(t)))))return false;if(!exams.length&&years.length&&!sources.some((e:any)=>years.includes(String(e.year)))&&(sources.some((e:any)=>e.year)||!tags.some((t:string)=>years.includes(t))))return false;const selected=scopeValues(s.tag);return !selected.length||(s.tagMode==='any'?selected.some(t=>tags.includes(t)):selected.every(t=>tags.includes(t)))}
export function scopeSql(scopes:Scope[],alias='q'){
 if(!Array.isArray(scopes))return {sql:'0',args:[]}
 const args:any[]=[],parts=scopes.map(raw=>{const s=normalizeScope(raw);if(!s)return '0';const terms:string[]=[],marks=(v:string[])=>v.map(()=>'?').join(',');for(const [key,kind] of [['system','system'],['department','department']] as const){const v=scopeValues(s[key]);if(v.length){terms.push(`EXISTS (SELECT 1 FROM classification z WHERE z.question_id=${alias}.id AND z.kind=? AND z.value IN (${marks(v)}))`);args.push(kind,...v)}}
 const exams=scopeValues(s.exam),years=scopeValues(s.year)
 if(exams.length){let sql=`EXISTS (SELECT 1 FROM classification z WHERE z.question_id=${alias}.id AND z.kind='exam' AND z.value IN (${marks(exams)})`;args.push(...exams);if(years.length){sql+=` AND (z.year IN (${marks(years)}) OR (NOT EXISTS (SELECT 1 FROM classification e WHERE e.question_id=${alias}.id AND e.kind='exam' AND e.year<>'') AND EXISTS (SELECT 1 FROM classification y WHERE y.question_id=${alias}.id AND y.kind='tag' AND y.value IN (${marks(years)}))))`;args.push(...years,...years)}terms.push(sql+')')}
 else if(years.length){terms.push(`(EXISTS (SELECT 1 FROM classification z WHERE z.question_id=${alias}.id AND z.kind='exam' AND z.year IN (${marks(years)})) OR (NOT EXISTS (SELECT 1 FROM classification e WHERE e.question_id=${alias}.id AND e.kind='exam' AND e.year<>'') AND EXISTS (SELECT 1 FROM classification y WHERE y.question_id=${alias}.id AND y.kind='tag' AND y.value IN (${marks(years)}))))`);args.push(...years,...years)}
 const tags=scopeValues(s.tag);if(tags.length){if(s.tagMode==='any'){terms.push(`EXISTS (SELECT 1 FROM classification z WHERE z.question_id=${alias}.id AND z.kind='tag' AND z.value IN (${marks(tags)}))`);args.push(...tags)}else for(const tag of tags){terms.push(`EXISTS (SELECT 1 FROM classification z WHERE z.question_id=${alias}.id AND z.kind='tag' AND z.value=?)`);args.push(tag)}}return '('+terms.join(' AND ')+')'})
 return {sql:parts.length?parts.join(' OR '):'0',args}
}
