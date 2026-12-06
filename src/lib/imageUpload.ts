import {apiJson} from './api'
export async function compressChatImage(file:File):Promise<File>{
 if(!file.type.startsWith('image/'))throw Error('یک تصویر انتخاب کنید.')
 const bitmap=await createImageBitmap(file)
 try{
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('پردازش تصویر در مرورگر ممکن نیست.')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  let blob:Blob|null=null
  for(const quality of [.82,.68,.52,.38]){blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/jpeg',quality));if(blob&&blob.size<=700*1024)break}
  if(!blob)throw Error('فشرده‌سازی تصویر ناموفق بود.')
  if(file.size<blob.size&&['image/png','image/jpeg','image/webp'].includes(file.type))return file
  return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'})
 }finally{bitmap.close()}
}
export async function uploadFile(file:File){return apiJson<{url:string;fileName:string;fileSize:number}>(`/api/uploads/file?name=${encodeURIComponent(file.name)}&purpose=admin-chat`,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file})}
