import fs from 'node:fs'
import path from 'node:path'
import {localAsset} from './storage.ts'
import {RESEARCH_COVER_GUIDE,validResearchCoverDimensions} from '../src/lib/researchEditorial.ts'

function exifOrientation(bytes:Buffer):number {
 try {
  if(bytes.subarray(0,6).toString()!=='Exif\0\0')return 1
  const offset=6, little=bytes.toString('ascii',offset,offset+2)==='II'
  const u16=(i:number)=>little?bytes.readUInt16LE(i):bytes.readUInt16BE(i)
  const u32=(i:number)=>little?bytes.readUInt32LE(i):bytes.readUInt32BE(i)
  const directory=offset+u32(offset+4), count=u16(directory)
  for(let i=0;i<Math.min(count,200);i++){
   const entry=directory+2+i*12
   if(u16(entry)===0x112&&u16(entry+2)===3&&u32(entry+4)===1)return u16(entry+8)
  }
 }catch{}
 return 1
}
export function researchImageDimensions(b:Buffer):{width:number;height:number}|null {
 try {
  if(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR')return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)}
  if(b.length>=30&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){
   const kind=b.toString('ascii',12,16)
   if(kind==='VP8X')return {width:1+b.readUIntLE(24,3),height:1+b.readUIntLE(27,3)}
   if(kind==='VP8 '&&b[23]===0x9d&&b[24]===1&&b[25]===0x2a)return {width:b.readUInt16LE(26)&0x3fff,height:b.readUInt16LE(28)&0x3fff}
   if(kind==='VP8L'&&b[20]===0x2f){const bits=b.readUInt32LE(21);return {width:1+(bits&0x3fff),height:1+((bits>>>14)&0x3fff)}}
  }
  if(b[0]===0xff&&b[1]===0xd8){
   let at=2,orientation=1,dimensions:null|{width:number;height:number}=null
   while(at+3<b.length){
    if(b[at++]!==0xff)break
    while(b[at]===0xff)at++
    const marker=b[at++]
    if(marker===0xda||marker===0xd9)break
    if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue
    const length=b.readUInt16BE(at)
    if(length<2||at+length>b.length)break
    if(marker===0xe1)orientation=exifOrientation(b.subarray(at+2,at+length))
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8)dimensions={width:b.readUInt16BE(at+5),height:b.readUInt16BE(at+3)}
    at+=length
   }
   if(dimensions&&orientation>=5&&orientation<=8)return {width:dimensions.height,height:dimensions.width}
   return dimensions
  }
 }catch{}
 return null
}
export function researchCoverBytesError(bytes:Buffer):string {
 const size=researchImageDimensions(bytes)
 return size&&validResearchCoverDimensions(size.width,size.height)?'':RESEARCH_COVER_GUIDE
}
export function researchCoverError(root:string,article:any):string {
 const url=article.coverUrl??article.coverImage
 if(!url)return ''
 if(!localAsset(root,url)||! /\.(png|jpe?g|webp)$/i.test(url))return RESEARCH_COVER_GUIDE
 let handle:number|undefined
 try {
  const file=path.resolve(root,'public','.'+url)
  handle=fs.openSync(file,'r');const header=Buffer.alloc(Math.min(fs.fstatSync(handle).size,4*1024*1024));fs.readSync(handle,header,0,header.length,0)
  return researchCoverBytesError(header)
 }catch{return RESEARCH_COVER_GUIDE}finally{if(handle!==undefined)fs.closeSync(handle)}
}
