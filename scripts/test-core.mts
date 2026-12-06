import {openCore} from '../backend/v3Vault.ts'
process.env.DATA_ENCRYPTION_KEY||='01'.repeat(32)
import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs';import os from 'node:os';import path from 'node:path'
import {bootstrapStaff,randomPassword,validPassword,requestIp,canonicalIp} from '../backend/productionV2.ts'
import {verifyPassword} from '../backend/security.ts'
test('generated passwords satisfy policy',()=>{for(let i=0;i<100;i++)assert.ok(validPassword(randomPassword()))})
test('environment accounts generate once and track identity across email change',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bn-v2-env-'));const db:any={users:[],sessions:[]};process.env.STAFF_ACCOUNTS=JSON.stringify([{email:'admin@example.test',name:'Individual admin',role:'admin'}]);assert.equal(bootstrapStaff(db,root),true);assert.equal(db.users.length,2);const admin=db.users.find((u:any)=>u.role==='admin'),hash=admin.passwordHash;const creds=openCore(JSON.parse(fs.readFileSync(path.join(root,'data/INITIAL-STAFF-ACCOUNTS.md.enc'),'utf8'))).text;assert.ok(creds.includes('admin@example.test'));assert.ok(!creds.includes('scrypt$'));assert.equal(bootstrapStaff(db,root),false);assert.equal(admin.passwordHash,hash);admin.email='new@example.test';admin.disabled=true;assert.equal(bootstrapStaff(db,root),false);assert.equal(db.users.length,2);assert.equal(admin.disabled,true);fs.rmSync(root,{recursive:true,force:true})
})
test('direct mode ignores forged proxy headers',()=>{process.env.TRUST_PROXY_MODE='direct';assert.equal(requestIp({headers:{'cf-connecting-ip':'203.0.113.1','cf-ray':'abc-FRA','x-forwarded-for':'203.0.113.1'},socket:{remoteAddress:'::ffff:127.0.0.1'}}),'127.0.0.1')})
test('IPv6 ban identity canonicalization',()=>assert.equal(canonicalIp('2001:0db8:0000:0000:0000:0000:0000:0001'),'2001:db8::1'))
test('oversized password input safely rejected',()=>assert.equal(verifyPassword('x'.repeat(129),'scrypt$salt$hash'),false))
test('new password rules require ASCII digit, capital and ASCII special character',()=>{assert.ok(validPassword('SecurePassword2026!'));assert.equal(validPassword('securepassword2026!'),false);assert.equal(validPassword('SecurePassword2026'),false);assert.equal(validPassword('SecurePassword۱۴۰۴!'),false);assert.equal(validPassword('SecurePassword2026؟'),false)})
