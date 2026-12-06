import {test} from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {retireStudentMessenger} from '../backend/retiredMessenger.ts'

test('retired messenger rejects reads, writes and uploads without reaching database middleware',async()=>{
  const app=express();retireStudentMessenger(app)
  let databaseCalls=0
  app.use((_req,res)=>{databaseCalls++;res.sendStatus(204)})
  const server=app.listen(0,'127.0.0.1')
  await new Promise<void>(resolve=>server.once('listening',resolve))
  const port=(server.address() as any).port
  try {
    for(const route of ['messages/peer','secure-files/peer/file','messenger-keys/peer','messenger-username','people/lookup','conversations','contacts']) {
      for(const method of ['GET','POST','PUT','DELETE']) {
        const response=await fetch(`http://127.0.0.1:${port}/api/user/${route}`,{method})
        assert.equal(response.status,410,`${method} ${route}`)
      }
    }
    assert.equal(databaseCalls,0)
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/user/profile`)).status,204)
    assert.equal(databaseCalls,1)
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()))}
})

import {validContactMessage} from '../backend/contactValidation.ts'
test('contact form rejects malformed and oversized values without throwing',()=>{
 const valid={name:'آرش',email:'arash@example.test',message:'درخواست مشاوره',phone:'09123456789'}
 assert.equal(validContactMessage(valid),true)
 for(const value of [null,[],{}, {...valid,name:'  '},{...valid,email:'invalid'}, {...valid,name:42}, {...valid,phone:{}}, {...valid,message:[]},{...valid,message:'x'.repeat(5001)},{...valid,subject:7}]) assert.equal(validContactMessage(value),false)
})
