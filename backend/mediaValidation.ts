import fs from 'node:fs'
import path from 'node:path'
import {localAsset} from './storage.ts'
import {researchImageDimensions} from './researchImages.ts'
export function squareImageError(root:string,url:unknown){if(!localAsset(root,url)||typeof url!=='string'||! /\.(png|jpe?g|webp)$/i.test(url))return 'تصویر مربعی ۱:۱ لازم است؛ مانند ۱۰۰۰×۱۰۰۰ پیکسل.';const fd=fs.openSync(path.resolve(root,'public','.'+url),'r');try{const bytes=Buffer.alloc(Math.min(fs.fstatSync(fd).size,4*1024*1024));fs.readSync(fd,bytes,0,bytes.length,0);const d=researchImageDimensions(bytes);return d&&d.width>0&&d.width===d.height?'':'تصویر باید مربعی ۱:۱ باشد؛ مانند ۱۰۰۰×۱۰۰۰ پیکسل.'}finally{fs.closeSync(fd)}}
export function podcastDurationError(p:any){return p.durationMinutes!==undefined&&(!Number.isFinite(Number(p.durationMinutes))||Number(p.durationMinutes)<=0||Number(p.durationMinutes)>1440)?'مدت پادکست باید بیشتر از صفر و حداکثر ۱۴۴۰ دقیقه باشد.':''}

export function squareBytesError(bytes:Buffer){const d=researchImageDimensions(bytes);return d&&d.width>0&&d.width===d.height?'':'تصویر باید مربعی ۱:۱ باشد؛ مانند ۱۰۰۰×۱۰۰۰ پیکسل.'}
