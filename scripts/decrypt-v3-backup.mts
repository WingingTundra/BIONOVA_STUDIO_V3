import 'dotenv/config'
import fs from 'node:fs'
import crypto from 'node:crypto'
import {pipeline} from 'node:stream/promises'
const [input,output]=process.argv.slice(2)
if(!input||!output)throw Error('Usage: node --import tsx scripts/decrypt-v3-backup.mts input.enc output.tar.gz')
if(fs.existsSync(output)||fs.existsSync(output+'.tmp'))throw Error('Output already exists; nothing overwritten.')
const secret=process.env.DATA_ENCRYPTION_KEY;if(!secret||!/^[a-f0-9]{64}$/i.test(secret))throw Error('Restore original DATA_ENCRYPTION_KEY first.')
const fd=fs.openSync(input,'r'),header=Buffer.alloc(32);fs.readSync(fd,header,0,32,0);fs.closeSync(fd);if(header.subarray(0,4).toString()!=='BNV3')throw Error('Invalid encrypted backup.')
const decipher=crypto.createDecipheriv('aes-256-gcm',Buffer.from(secret,'hex'),header.subarray(4,16));decipher.setAuthTag(header.subarray(16,32))
try{await pipeline(fs.createReadStream(input,{start:32}),decipher,fs.createWriteStream(output+'.tmp',{mode:0o600,flags:'wx'}));fs.renameSync(output+'.tmp',output);console.log('Backup authenticated and decrypted. Keep output private and remove it after restore.')}catch(e){fs.rmSync(output+'.tmp',{force:true});throw e}
