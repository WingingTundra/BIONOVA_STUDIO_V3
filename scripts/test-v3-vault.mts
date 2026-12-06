import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import {sealCore,openCore} from '../backend/v3Vault.ts'
process.env.DATA_ENCRYPTION_KEY=crypto.randomBytes(32).toString('hex')
test('AES-GCM protects member data and message text on disk',()=>{const value={users:[{name:'Private Member',email:'secret@example.test'}],directMessages:[{text:'confidential message'}]},sealed=sealCore(value);assert.ok(!JSON.stringify(sealed).includes('confidential'));assert.ok(!JSON.stringify(sealed).includes('Private Member'));assert.deepEqual(openCore(sealed),value);assert.notEqual(sealCore(value).data,sealed.data)})
test('wrong key and ciphertext changes fail closed',()=>{const saved=process.env.DATA_ENCRYPTION_KEY,sealed=sealCore({text:'secret'});const changed={...sealed,tag:Buffer.alloc(16).toString('base64')};assert.throws(()=>openCore(changed));process.env.DATA_ENCRYPTION_KEY=crypto.randomBytes(32).toString('hex');assert.throws(()=>openCore(sealed));process.env.DATA_ENCRYPTION_KEY=saved})
test('missing key cannot write plaintext as fallback',()=>{const saved=process.env.DATA_ENCRYPTION_KEY;delete process.env.DATA_ENCRYPTION_KEY;assert.throws(()=>sealCore({secret:'no plaintext fallback'}));process.env.DATA_ENCRYPTION_KEY=saved})
