import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import {LearningStore,registerLearning} from '../backend/learning.ts'
import {QuestionStore} from '../backend/questionStore.ts'
test('wrong-answer persistence, duplicate retries, mastery and reopening',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nova-learning-')),file=path.join(dir,'q.sqlite');let db=new DatabaseSync(file),s=new LearningStore(db)
 s.answer('alice','q',2,false,'event1',0);s.answer('alice','q',2,false,'event1',0);assert.equal(s.queue('alice')[0].wrong_count,1);assert.equal(s.queue('bob').length,0)
 db.close();db=new DatabaseSync(file);s=new LearningStore(db);assert.equal(s.queue('alice').length,1)
 s.answer('alice','q',1,true,'event2');assert.equal(s.queue('alice').length,1);s.answer('alice','q',1,true,'event3');assert.equal(s.queue('alice').length,0)
 s.answer('alice','q',0,false,'event4');assert.equal(s.queue('alice')[0].wrong_count,2);assert.equal(s.queue('alice')[0].streak,0)
 db.close();fs.rmSync(dir,{recursive:true,force:true})
})
test('learning routes preserve account isolation, subscription rules and deleted-question privacy',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nova-routes-')),store=new QuestionStore(path.join(dir,'q.sqlite'))
 const q={id:'preview',q:'Fixture',answer:1,options:['a','b','c'],bodySystems:['cardiovascular'],published:true,freePreview:true}
 for(const value of [q,{...q,id:'locked',freePreview:false},{...q,id:'deleted',deletedAt:'now',freePreview:false}])store.db.prepare('INSERT INTO questions(id,payload,version,published,updated) VALUES(?,?,1,1,?)').run(value.id,JSON.stringify(value),'2026-01-01')
 const app=express();app.use(express.json());registerLearning(app,{store,readDb:()=>({orders:[]}),getAuthUser:(req:any)=>req.headers['x-test-user']?{id:req.headers['x-test-user'],role:'student'}:null,rateLimiter:()=> (_req:any,_res:any,next:any)=>next()})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base=`http://127.0.0.1:${(server.address() as any).port}`
 const call=(route:string,method='GET',data?:any,user='alice')=>fetch(base+'/api/user/learning/'+route,{method,headers:{'Content-Type':'application/json',...user?{'x-test-user':user}:{}},body:data?JSON.stringify(data):undefined})
 const eventId=crypto.randomUUID()
 try{
  assert.equal((await call('reviews','GET',undefined,'')).status,401)
  for(const id of ['locked','deleted','missing'])assert.equal((await call('answers','POST',{questionId:id,selected:0,eventId})).status,403)
  assert.equal((await call('answers','POST',{questionId:'preview',selected:90,eventId})).status,400)
  assert.equal((await call('answers','POST',{questionId:'preview',selected:0,eventId})).status,200)
  assert.equal((await (await call('reviews')).json()).total,1);assert.equal((await (await call('reviews','GET',undefined,'bob')).json()).total,0)
  for(const method of ['GET','POST','PUT','DELETE'])assert.equal((await call('tutor',method,method==='POST'?{questionId:'preview',message:'why'}:undefined)).status,410)
  store.db.prepare('UPDATE questions SET deleted=1,payload=? WHERE id=?').run(JSON.stringify({...q,deletedAt:'now'}),'preview');assert.equal((await (await call('reviews')).json()).total,0)
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.db.close();fs.rmSync(dir,{recursive:true,force:true})}
})

import {registerCommerceV3} from '../backend/commerceV3.ts'
test('educational catalog exposes prices without private file and validates digital receipt orders',async()=>{
 const app=express();app.use(express.json());let writes=0
 registerCommerceV3(app,{readDb:()=>({orders:[],educationalProducts:[{id:'p',title:'Fixture',published:true,price:150,printPrice:20,deliveryFee:5,fileUrl:'fixture.pdf'}]}),writeDb:()=>writes++,getAuthUser:()=>({id:'test',role:'student'}),root:os.tmpdir()})
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base=`http://127.0.0.1:${(server.address() as any).port}`
 try{const rows=await (await fetch(base+'/api/products')).json();assert.equal(rows.length,1);assert.equal(rows[0].price,150);assert.equal('fileUrl' in rows[0],false);assert.equal((await fetch(base+'/api/user/products/p/order',{method:'POST'})).status,400);assert.equal(writes,0);const receipt=await fetch(base+'/api/user/products/p/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({trackingCode:'12345678',price:1,amount:1})});assert.equal(receipt.status,201);const createdOrder=(await receipt.json()).order;assert.equal(createdOrder.amount,1650);assert.equal(createdOrder.taxRatePercent,10);assert.equal(createdOrder.taxAmountToman,15);assert.equal(writes,1)}finally{await new Promise<void>(r=>server.close(()=>r()))}
})
