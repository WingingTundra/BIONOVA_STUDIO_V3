import {useState} from 'react'
import {RESEARCH_COVER_GUIDE,validResearchCoverDimensions} from '@/lib/researchEditorial'
export function ResearchCover({src,alt,className='',onValidity}:{src?:string;alt:string;className?:string;onValidity?:(valid:boolean)=>void}) {
 const [status,setStatus]=useState<{src:string;valid:boolean}|null>(null)
 const valid=!!status&&status.src===src&&status.valid
 if(!src)return <div className={`flex items-center justify-center text-xs text-slate-500 ${className}`}>تصویر خبر</div>
 return <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
  {status&&status.src===src&&!status.valid&&<div className="absolute inset-0 flex items-center justify-center p-5 text-center text-xs leading-6 text-slate-500" role="status">تصویر خبر باید با قالب افقی ۱۶:۹ جایگزین شود.</div>}
  <img src={src} alt={alt} className={`h-full w-full object-cover ${valid?'':'invisible'}`} onLoad={e=>{const img=e.currentTarget,ok=validResearchCoverDimensions(img.naturalWidth,img.naturalHeight);setStatus({src,valid:ok});onValidity?.(ok)}} onError={()=>{setStatus({src,valid:false});onValidity?.(false)}}/>
 </div>
}
export async function validateResearchCoverFile(file:File):Promise<string> {
 try {
  const image=await createImageBitmap(file)
  const valid=validResearchCoverDimensions(image.width,image.height);image.close()
  return valid?'':RESEARCH_COVER_GUIDE
 }catch{return 'این تصویر خوانده نمی‌شود. یک فایل سالم PNG، JPEG یا WebP با نسبت افقی ۱۶:۹ انتخاب کنید.'}
}
export async function researchCoverUrlError(url:string):Promise<string> {
 if(!url)return ''
 return new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(validResearchCoverDimensions(image.naturalWidth,image.naturalHeight)?'':RESEARCH_COVER_GUIDE);image.onerror=()=>resolve('تصویر خبر خوانده نمی‌شود؛ دوباره آن را بارگذاری کنید.');image.src=url})
}
