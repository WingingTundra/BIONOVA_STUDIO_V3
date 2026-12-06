export const TEAM_GROUPS = {
 founder:'بنیان‌گذار', faculty:'هیئت علمی', managers:'تیم راهبری و مدیران',
 board:'هیئت مدیره', inspectors:'بازرسان', deputies:'معاونان', researchers:'پژوهشگران',
 instructors:'استادها و مدرسان', advisors:'مشاوران', it:'فناوری اطلاعات', chair:'رئیس هیئت مدیره'
} as const
export const CHART_GROUPS = {
 founder:'بنیان‌گذار', chair:'رئیس هیئت مدیره', faculty:'هیئت علمی', it:'فناوری اطلاعات',
 board:'هیئت مدیره', inspectors:'بازرسان', managers:'تیم راهبری و مدیران',
 deputies:'معاونان', researchers:'پژوهشگران', instructors:'استادها و مدرسان', advisors:'مشاوران', other:'سایر همکاران'
} as const
export type ChartGroup = keyof typeof CHART_GROUPS
export interface TeamMember {
 id:string; name:string; role:string; group?:string; tier?:number; order?:number
 imageUrl?:string; image?:string; bio?:string; education?:string; city?:string
 focalPoint?:'auto'|'top'|'center'|'bottom'; isActive?:boolean; chartGroups?:ChartGroup[]
}
export function sortTeam<T extends TeamMember>(members:T[]):T[]{
 const rank=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>0?value:Number.MAX_SAFE_INTEGER
 return members.map((member,index)=>({member,index})).sort((a,b)=>rank(a.member.order)-rank(b.member.order)||a.index-b.index).map(row=>row.member)
}
export function chartGroupsFor(member:TeamMember):ChartGroup[]{
 const explicit=Array.isArray(member.chartGroups)?member.chartGroups.filter(g=>Object.hasOwn(CHART_GROUPS,g)):[]
 if(explicit.length)return [...new Set(explicit)]
 return [Object.hasOwn(CHART_GROUPS,member.group||'')?member.group as ChartGroup:'other']
}
export const groupLabel=(group?:string)=>TEAM_GROUPS[group as keyof typeof TEAM_GROUPS]||group||'بدون گروه'
