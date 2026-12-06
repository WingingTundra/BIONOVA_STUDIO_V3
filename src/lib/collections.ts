import {questionOrgans,questionDepartments,departmentExams} from './questionBank'
export type CollectionScope={system?:string|string[];exam?:string|string[];year?:string|string[];department?:string|string[];tag?:string|string[];tagMode?:'all'|'any'}
export const collectionValues=(v:unknown):string[]=>Array.isArray(v)?v:typeof v==='string'?[v]:[]
export function describeScope(s:CollectionScope={}){return ['department','exam','year','system','tag'].flatMap(k=>collectionValues((s as any)[k]).map(v=>k==='year'?`سال ${v}`:k==='tag'?`#${v}`:k==='system'?questionOrgans.find(i=>i.id===v)?.label||v:k==='department'?questionDepartments.find(i=>i.id===v)?.label||v:departmentExams.find(i=>i.id===v)?.title||v))}
export const faNumber=(n:number)=>Number(n||0).toLocaleString('fa-IR',{useGrouping:false})
