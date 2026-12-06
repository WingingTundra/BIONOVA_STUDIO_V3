import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {registerTeamCms} from '../backend/teamCms.ts'
import {sortTeam,chartGroupsFor} from '../src/lib/team.ts'
const initial=[{id:'one',name:'عضو اول',role:'مدیر',group:'founder',order:1,imageUrl:'/team/a.jpg',links:{website:'https://example.test'},customMetadata:'keep'},{id:'two',name:'عضو دوم',role:'مدرس',group:'faculty',order:2},{id:'hidden',name:'عضو پنهان',role:'پژوهشگر',group:'researchers',isActive:false,order:3}]
async function fixture(run:(ctx:any)=>Promise<void>,seed:any[]=initial){
 let db:any={team:structuredClone(seed),users:[{id:'untouched'}],orders:[{id:'paid',amount:9000}]},writes=0,audits:any[]=[]
 const app=express();app.use(express.json());registerTeamCms(app,{readDb:()=>structuredClone(db),writeDb:(next:any)=>{db=structuredClone(next);writes++},getAuthUser:(req:any)=>req.headers['x-role']?{id:'test',name:'Fixture',role:req.headers['x-role'],disabled:req.headers['x-disabled']==='true'}:null,addAuditLog:(...args:any[])=>audits.push(args.slice(0,3))})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base=`http://127.0.0.1:${(server.address() as any).port}`
 const call=(path:string,method='GET',body?:any,role='superadmin',extra:any={})=>fetch(base+'/api/cms/team'+path,{method,headers:{'Content-Type':'application/json',...role?{'x-role':role}:{},...extra},body:body===undefined?undefined:JSON.stringify(body)})
 try{await run({call,db:()=>db,writes:()=>writes,audits})}finally{await new Promise<void>(r=>server.close(()=>r()))}
}
test('team edits persist editable fields, preserve identity/metadata and move to a requested position',async()=>fixture(async({call,db,audits}:any)=>{
 const r=await call('/two','PUT',{id:'forged',name:'نام تازه',role:'مدرس ارشد',imageUrl:'/uploads/portrait.png',bio:'معرفی تازه',city:'مشهد',education:'داده آزمایشی',order:1,chartGroups:['faculty','board'],focalPoint:'top',isActive:true});assert.equal(r.status,200)
 const result=await r.json();assert.equal(result.member.id,'two');assert.equal(result.member.name,'نام تازه');assert.deepEqual(result.team.map((m:any)=>m.id),['two','one','hidden']);assert.deepEqual(result.team.map((m:any)=>m.order),[1,2,3]);assert.equal(result.member.image,'/uploads/portrait.png');assert.deepEqual(result.member.chartGroups,['faculty','board'])
 assert.equal(db().team.find((m:any)=>m.id==='one').customMetadata,'keep');assert.equal(db().orders[0].amount,9000);assert.equal(audits[0][0],'UPDATE_TEAM_MEMBER')
 assert.equal((await call('/one','PUT',{bio:'فقط معرفی'})).status,200);assert.equal(db().team.find((m:any)=>m.id==='one').links.website,'https://example.test')
}))
test('reorder requires a complete unique list and rejects a stale order without changing data',async()=>fixture(async({call,db,writes}:any)=>{
 for(const orderedIds of [['one'],['one','one','hidden'],['one','two','missing'],['one','two','hidden','extra']])assert.equal((await call('/reorder','PUT',{orderedIds})).status,400)
 assert.equal(writes(),0)
 assert.equal((await call('/reorder','PUT',{orderedIds:['hidden','one','two'],expectedIds:['two','one','hidden']})).status,409);assert.equal(writes(),0)
 const r=await call('/reorder','PUT',{orderedIds:['hidden','two','one'],expectedIds:['one','two','hidden']});assert.equal(r.status,200);assert.deepEqual(db().team.map((m:any)=>m.id),['hidden','two','one']);assert.deepEqual(db().team.map((m:any)=>m.order),[1,2,3])
}))
test('member creation has a unique server ID and deterministic placement, with no borrowed portrait',async()=>fixture(async({call,db}:any)=>{
 const r=await call('','POST',{id:'one',name:'عضو جدید',role:'پژوهشگر',group:'researchers',order:2,imageUrl:'',chartGroups:['researchers']});assert.equal(r.status,200);const {member,team}=await r.json();assert.notEqual(member.id,'one');assert.equal(team[1].id,member.id);assert.equal(member.imageUrl,'');assert.equal(member.image,'');assert.equal(db().orders.length,1)
 const second=await (await call('','POST',{name:'دوم',role:'مدیر'})).json();assert.notEqual(second.member.id,member.id);assert.equal(second.team.length,5)
}))
test('team validation rejects invalid updates before persistence and unknown fields cannot change member IDs',async()=>fixture(async({call,writes,db}:any)=>{
 for(const body of [{name:''},{role:42},{name:'a'.repeat(161)},{order:0},{order:1.5},{order:'2'},{chartGroups:['invalid']},{chartGroups:'board'},{isActive:'false'},{imageUrl:'javascript:alert(1)'},{imageUrl:'//tracker.invalid/photo'},{focalPoint:'invalid'},{group:'invalid'}])assert.equal((await call('/one','PUT',body)).status,400,JSON.stringify(body))
 assert.equal(writes(),0);assert.equal((await call('/absent','PUT',{name:'X'})).status,404);assert.equal((await call('/one','PUT',{id:'other',order:10000})).status,200);assert.equal(db().team[2].id,'one')
}))
test('team mutations remain owner-only and hidden members never appear in the public feed',async()=>fixture(async({call,writes}:any)=>{
 for(const role of ['','student','admin'])for(const [route,method,body] of [['/one','PUT',{name:'X'}],['/reorder','PUT',{orderedIds:['one','two','hidden']}],['','POST',{name:'X',role:'Y'}],['/one','DELETE',undefined],['','PUT',initial]])assert.equal((await call(route,method,body,role)).status,role?403:401)
 assert.equal((await call('/one','PUT',{name:'X'},'superadmin',{'x-disabled':'true'})).status,403);assert.equal(writes(),0)
 assert.equal((await (await call('','GET',undefined,'')).json()).length,2);assert.equal((await (await call('')).json()).length,3)
}))
test('team list compatibility validates unique IDs and retains unedited metadata',async()=>fixture(async({call,db,writes}:any)=>{
 assert.equal((await call('','PUT',[initial[0],initial[0]])).status,400);assert.equal(writes(),0)
 assert.equal((await call('','PUT',initial.map(m=>({id:m.id,name:m.name,role:m.role,order:m.order})))).status,200);assert.equal(db().team[0].customMetadata,'keep')
}))
test('chart grouping respects explicit multi-section placement and stable saved ordering',()=>{
 const rows=structuredClone(initial);assert.deepEqual(sortTeam([rows[2],rows[0],rows[1]]).map(m=>m.id),['one','two','hidden']);assert.deepEqual(rows.map(m=>m.id),['one','two','hidden'])
 assert.deepEqual(chartGroupsFor({...rows[0],chartGroups:['chair','faculty','chair']}),['chair','faculty']);assert.deepEqual(chartGroupsFor(rows[1]),['faculty']);assert.deepEqual(chartGroupsFor({...rows[0],group:'legacy'}),['other'])
})

test('reading the team keeps saved ranks and never promotes a role or rewrites the database',async()=>{
 const seed=[{id:'founder',name:'Founder',role:'Founder',group:'founder',order:9},{id:'it',name:'IT',role:'IT',group:'it',order:1,chartGroups:['it','board']},{id:'faculty',name:'Faculty',role:'Professor',group:'faculty',order:2},{id:'tie',name:'Tie',role:'Other',group:'managers',order:2},{id:'last',name:'No rank',role:'Other'}]
 await fixture(async({call,db,writes}:any)=>{
  const before=structuredClone(db()),response=await call(''),rows=await response.json()
  assert.equal(response.status,200);assert.deepEqual(rows.map((m:any)=>m.id),['it','faculty','tie','founder','last']);assert.deepEqual(rows.map((m:any)=>m.order),[1,2,2,9,undefined]);assert.equal(rows.filter((m:any)=>m.id==='it').length,1);assert.deepEqual(db(),before);assert.equal(writes(),0)
 },seed)
})
