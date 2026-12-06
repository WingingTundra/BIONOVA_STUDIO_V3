export function persianDateLabel(value?:string,withYear=false){
 if(!value)return 'تاریخ به‌زودی اعلام می‌شود'
 const d=new Date(value)
 return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long',...(withYear?{year:'numeric' as const}:{}),timeZone:'Asia/Tehran'}).format(d):'تاریخ به‌زودی اعلام می‌شود'
}
export function podcastDuration(item:any){const n=Number(item?.durationMinutes);return Number.isFinite(n)&&n>0?`${n.toLocaleString('fa-IR')} دقیقه`:item?.duration||''}
export async function validateSquareFile(file:File){const url=URL.createObjectURL(file);try{return await new Promise<string>(resolve=>{const img=new Image();img.onload=()=>resolve(img.naturalWidth===img.naturalHeight&&img.naturalWidth>0?'':'تصویر باید مربعی با نسبت ۱:۱ باشد؛ برای نمونه ۱۰۰۰×۱۰۰۰ پیکسل.');img.onerror=()=>resolve('تصویر خوانا نیست.');img.src=url})}finally{URL.revokeObjectURL(url)}}
