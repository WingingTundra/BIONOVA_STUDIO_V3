// Explicitly migrate only the local V4 runtime into V5. Stop V5 first.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {DatabaseSync,backup} from 'node:sqlite'
import {parse} from 'dotenv'
import {openCore,sealCore} from '../backend/v3Vault.ts'
const source=path.resolve(process.argv[2]||''),target=path.resolve(process.argv[3]||'')
if(!process.argv[2]||!process.argv[3]||source===target)throw Error('Pass distinct V4 and V5 directories.')
const sourceEnv=parse(fs.readFileSync(path.join(source,'.env'))),targetEnv=parse(fs.readFileSync(path.join(target,'.env')))
if(!sourceEnv.DATA_ENCRYPTION_KEY||!targetEnv.DATA_ENCRYPTION_KEY)throw Error('Both encryption keys are required.')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bn-v4-snapshot-')),stamp=new Date().toISOString().replace(/[:.]/g,'-'),save=path.join(path.dirname(target),'v5-runtime-before-v4-'+stamp)
try{
 process.env.DATA_ENCRYPTION_KEY=sourceEnv.DATA_ENCRYPTION_KEY
 const before=fs.statSync(path.join(source,'runtime/data/db.json'))
 const core=openCore(JSON.parse(fs.readFileSync(path.join(source,'runtime/data/db.json'),'utf8')))
 for(const name of ['questions.sqlite','questions.sqlite-wal','questions.sqlite-shm']){const file=path.join(source,'runtime/data',name);if(fs.existsSync(file))fs.copyFileSync(file,path.join(temp,name))}
 const sqlite=new DatabaseSync(path.join(temp,'questions.sqlite'));if(sqlite.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok')throw Error('Source SQLite integrity failed.')
 const expectedQuestions=Number(sqlite.prepare('SELECT COUNT(*) n FROM questions').get()?.n)
 fs.mkdirSync(path.join(temp,'ready/data'),{recursive:true});fs.mkdirSync(path.join(temp,'ready/uploads'),{recursive:true})
 await backup(sqlite,path.join(temp,'ready/data/questions.sqlite'));sqlite.close()
 const after=fs.statSync(path.join(source,'runtime/data/db.json'));if(before.mtimeMs!==after.mtimeMs||before.size!==after.size)throw Error('V4 changed while taking snapshot. Stop it first.')
 core.sessions=[];core.emailChallenges=[]
 process.env.DATA_ENCRYPTION_KEY=targetEnv.DATA_ENCRYPTION_KEY
 fs.writeFileSync(path.join(temp,'ready/data/db.json'),JSON.stringify(sealCore(core)),{mode:0o600})
 for(const name of ['private-message-files','legacy-external-files.json','questions-legacy-original.json']){const file=path.join(source,'runtime/data',name);if(fs.existsSync(file))fs.cpSync(file,path.join(temp,'ready/data',name),{recursive:true})}
 if(fs.existsSync(path.join(source,'runtime/uploads')))fs.cpSync(path.join(source,'runtime/uploads'),path.join(temp,'ready/uploads'),{recursive:true})
 fs.mkdirSync(save,{mode:0o700});fs.copyFileSync(path.join(target,'.env'),path.join(save,'.env'));fs.chmodSync(path.join(save,'.env'),0o600)
 if(fs.existsSync(path.join(target,'runtime')))fs.renameSync(path.join(target,'runtime'),path.join(save,'runtime'))
 try{fs.cpSync(path.join(temp,'ready'),path.join(target,'runtime'),{recursive:true})}catch(error){fs.rmSync(path.join(target,'runtime'),{recursive:true,force:true});if(fs.existsSync(path.join(save,'runtime')))fs.renameSync(path.join(save,'runtime'),path.join(target,'runtime'));throw error}
 const verified=openCore(JSON.parse(fs.readFileSync(path.join(target,'runtime/data/db.json'),'utf8'))),check=new DatabaseSync(path.join(target,'runtime/data/questions.sqlite'))
 if(check.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok'||Number(check.prepare('SELECT COUNT(*) n FROM questions').get()?.n)!==expectedQuestions)throw Error('Destination SQLite verification failed.')
 check.close()
 const counts=Object.fromEntries(['users','courses','orders','researchArticles','podcasts','educationalProducts'].map(k=>[k,verified[k]?.length||0]))
 const report={source,snapshotModifiedAt:before.mtime.toISOString(),backup:save,counts,questionRows:expectedQuestions,sessions:'cleared',encryption:'V5 key retained; V4 source unchanged',at:new Date().toISOString()}
 fs.writeFileSync(path.join(target,'V4-DATA-IMPORT.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
}finally{fs.rmSync(temp,{recursive:true,force:true})}
