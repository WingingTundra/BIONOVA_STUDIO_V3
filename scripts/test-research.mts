import test from 'node:test'
import assert from 'node:assert/strict'
import {countResearchWords,researchEditorialError,parseResearchReferences,withResearchAuthor,researchAuthor,referenceUrl} from '../src/lib/researchEditorial.ts'
const body=Array(700).fill('پژوهش‌های').join(' ')
test('Persian half-spaces stay inside words; only body counts',()=>{
 assert.equal(countResearchWords('پژوهش‌های سلامت، بررسی شد.'),4)
 assert.match(researchEditorialError({body:body.split(' ').slice(1).join(' '),summary:body,sourceUrl:'https://doi.org/10.1234/test'}),/۷۰۰/)
 assert.equal(researchEditorialError({body,sourceUrl:'https://doi.org/10.1234/test'}),'')
})
test('publication requires a usable reference, without fake defaults',()=>{
 assert.match(researchEditorialError({body,references:[]}),/منبع/)
 assert.match(researchEditorialError({body,references:[{text:'unsourced claim',url:'javascript:alert(1)'}]}),/منبع/)
 assert.equal(researchEditorialError({body,references:parseResearchReferences('نام مقاله | https://example.org/paper')}),'')
 assert.equal(referenceUrl('10.1234/example'),'https://doi.org/10.1234/example')
})
test('author portraits follow current account by ID and never stored stock photos',()=>{
 const original={submittedBy:'writer-1',authorName:'نام قدیمی',submittedByEmail:'private@example.test',authorAvatar:'/team/Sina.png',authorAvatarUrl:'/team/Sina.png'}
 const users=[{id:'writer-1',name:'نویسنده',avatarUrl:'/uploads/profile-new.jpg',email:'private@example.org',passwordHash:'private'}]
 const resolved=withResearchAuthor(original,users)
 assert.equal(resolved.authorAvatar,'/uploads/profile-new.jpg')
 assert.equal(resolved.authorName,'نویسنده')
 assert.equal('submittedByEmail' in resolved,false)
 assert.equal('email' in resolved,false)
 assert.equal('passwordHash' in resolved,false)
 assert.equal(original.authorAvatar,'/team/Sina.png')
 users[0].avatarUrl='/uploads/profile-changed.jpg'
 assert.equal(withResearchAuthor(original,users).authorAvatar,'/uploads/profile-changed.jpg')
 assert.equal(withResearchAuthor(original,[]).authorAvatar,'')
 assert.equal(researchAuthor(original).avatar,'')
})

import {researchKeywords,researchKeywordError,researchKeywordFacets,validResearchCoverDimensions} from '../src/lib/researchEditorial.ts'
import {researchImageDimensions,researchCoverBytesError} from '../backend/researchImages.ts'
test('keyword counts deduplicate each article and Persian spelling variants',()=>{
 assert.deepEqual(researchKeywords('سرطان، سرطان, قلب'),['سرطان','قلب'])
 const facets=researchKeywordFacets([{tags:['سرطان','سرطان']},{tags:['سرطان','قلب']},{tags:['قلب']}])
 assert.equal(facets.find(f=>f.label==='سرطان')?.count,2)
 assert.equal(facets.find(f=>f.label==='قلب')?.count,2)
 assert.equal(researchKeywordFacets([{tags:['ديابت','دیابت']},{tags:['دیابت']}])[0].count,2)
 assert.ok(researchKeywordError([]));assert.equal(researchKeywordError(['سرطان']),'')
})
test('only landscape 16:9 cover images pass; invalid or truncated headers fail safely',()=>{
 assert.equal(validResearchCoverDimensions(1600,900),true)
 assert.equal(validResearchCoverDimensions(1280,720),true)
 assert.equal(validResearchCoverDimensions(900,1600),false)
 assert.equal(validResearchCoverDimensions(1000,1000),false)
 assert.equal(validResearchCoverDimensions(1200,800),false)
 const png=Buffer.alloc(24);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.write('IHDR',12);png.writeUInt32BE(1600,16);png.writeUInt32BE(900,20)
 assert.deepEqual(researchImageDimensions(png),{width:1600,height:900});assert.equal(researchCoverBytesError(png),'')
 png.writeUInt32BE(1600,20);assert.ok(researchCoverBytesError(png))
 assert.equal(researchImageDimensions(Buffer.from([255,216,255])),null)
})
test('JPEG EXIF rotation changes the displayed aspect ratio',()=>{
 const exif=Buffer.alloc(32);exif.write('Exif\0\0');exif.write('II',6);exif.writeUInt16LE(42,8);exif.writeUInt32LE(8,10);exif.writeUInt16LE(1,14);exif.writeUInt16LE(0x112,16);exif.writeUInt16LE(3,18);exif.writeUInt32LE(1,20);exif.writeUInt16LE(6,24)
 const app=Buffer.from([255,225,0,34]),sof=Buffer.from([255,192,0,8,8,3,132,6,64,1])
 const jpeg=Buffer.concat([Buffer.from([255,216]),app,exif,sof,Buffer.from([255,217])])
 assert.deepEqual(researchImageDimensions(jpeg),{width:900,height:1600});assert.ok(researchCoverBytesError(jpeg))
})
