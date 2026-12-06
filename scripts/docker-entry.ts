import {sealCore} from '../backend/v3Vault.ts'
import fs from 'node:fs'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..'),data=path.join(root,'data'),uploads=path.join(root,'public/uploads')
// Docker bind mounts already exist: merge directories, but never overwrite files.
function copyInitialFiles(source:string,destination:string){
 fs.mkdirSync(destination,{recursive:true})
 for(const entry of fs.readdirSync(source,{withFileTypes:true})){
  const from=path.join(source,entry.name),to=path.join(destination,entry.name)
  if(entry.isSymbolicLink())throw Error('Symlink in initial data is not permitted.')
  if(fs.existsSync(to)&&fs.lstatSync(to).isSymbolicLink())throw Error('Symlink in persistent storage is not permitted.')
  if(entry.isDirectory())copyInitialFiles(from,to)
  else fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL)
 }
}
process.umask(0o077)
sealCore({}) // Validate the persistent key before initializing any data files.
fs.mkdirSync(data,{recursive:true});fs.mkdirSync(uploads,{recursive:true})
const core=fs.existsSync(path.join(data,'db.json')),questions=fs.existsSync(path.join(data,'questions.sqlite'))
if(core!==questions)throw Error('Incomplete database volume. Restore db.json and questions.sqlite together; existing data was not replaced.')
if(!core){
 const seed=path.join(root,'seed/data');if(!fs.existsSync(path.join(seed,'db.json'))||!fs.existsSync(path.join(seed,'questions.sqlite')))throw Error('Initial release data missing.')
 copyInitialFiles(seed,data)
 const coreFile=path.join(data,'db.json'),initial=JSON.parse(fs.readFileSync(coreFile,'utf8'));fs.writeFileSync(coreFile,JSON.stringify(sealCore(initial)),{mode:0o600})
 if(fs.existsSync(path.join(root,'seed/uploads')))copyInitialFiles(path.join(root,'seed/uploads'),uploads)
}
function ownership(dir:string){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isSymbolicLink())throw Error('Symlink in persistent storage is not permitted.');if(e.isDirectory())ownership(p);fs.chownSync(p,1000,1000)}fs.chownSync(dir,1000,1000)}
if(process.getuid?.()===0){ownership(data);ownership(uploads);process.setgid!(1000);process.setuid!(1000);process.env.HOME='/home/node';process.env.USER='node'}
await import('../server.ts')
