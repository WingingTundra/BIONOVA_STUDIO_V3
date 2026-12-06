import 'dotenv/config'
import fs from 'node:fs'
import {openCore} from '../backend/v3Vault.ts'
const file=fs.existsSync('runtime/data/INITIAL-STAFF-ACCOUNTS.md.enc')?'runtime/data/INITIAL-STAFF-ACCOUNTS.md.enc':'data/INITIAL-STAFF-ACCOUNTS.md.enc'
if(!fs.existsSync(file))throw Error('No initial credential file was generated. Existing account passwords were retained.')
process.stdout.write(openCore(JSON.parse(fs.readFileSync(file,'utf8'))).text)
