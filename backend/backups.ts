import {sealCore} from './v3Vault.ts'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const exec=promisify(execFile)
export class FullBackups{
 busy=false;lastError='';lastSuccess='';directory:string
 constructor(private root:string,private readCore:()=>any,private sqlite:any){this.directory=path.join(root,'data/full-backups');fs.mkdirSync(this.directory,{recursive:true,mode:0o700})}
 list(){return fs.readdirSync(this.directory).filter(f=>/^bionova-.*\.tar\.gz$/.test(f)).map(name=>({name,bytes:fs.statSync(path.join(this.directory,name)).size,createdAt:fs.statSync(path.join(this.directory,name)).mtime.toISOString()})).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))}
 async create(){
  if(this.busy)throw Error('پشتیبان‌گیری دیگری در حال انجام است.')
  this.busy=true;const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bionova-backup-'));fs.chmodSync(temp,0o700)
  try{
   const dataDir=path.join(temp,'runtime/data'),uploads=path.join(temp,'runtime/uploads');fs.mkdirSync(dataDir,{recursive:true});fs.mkdirSync(uploads,{recursive:true})
   const core=this.readCore();core.sessions=[];fs.writeFileSync(path.join(dataDir,'db.json'),JSON.stringify(sealCore(core)),{mode:0o600})
   if(fs.existsSync(path.join(this.root,'data/private-message-files')))fs.cpSync(path.join(this.root,'data/private-message-files'),path.join(dataDir,'private-message-files'),{recursive:true});
   const dest=path.join(dataDir,'questions.sqlite');this.sqlite.exec(`VACUUM INTO '${dest.replaceAll("'","''")}'`);fs.chmodSync(dest,0o600)
   for(const file of ['legacy-external-files.json','questions-legacy-original.json'])if(fs.existsSync(path.join(this.root,'data',file)))fs.copyFileSync(path.join(this.root,'data',file),path.join(dataDir,file))
   if(fs.existsSync(path.join(this.root,'public/uploads')))fs.cpSync(path.join(this.root,'public/uploads'),uploads,{recursive:true,filter:p=>!p.endsWith('.tmp')})
   fs.writeFileSync(path.join(temp,'BACKUP-MANIFEST.json'),JSON.stringify({format:'bionova-full-backup',version:1,createdAt:new Date().toISOString(),contents:['runtime/data','runtime/uploads'],sessions:'cleared on restore',staticAssets:'Included in the application release, not duplicated in database backup.'},null,2))
   const name=`bionova-${new Date().toISOString().replace(/[:.]/g,'-')}.tar.gz`,final=path.join(this.directory,name)
   await exec('tar',['-czf',final+'.tmp','-C',temp,'runtime','BACKUP-MANIFEST.json'],{maxBuffer:1024*1024});fs.chmodSync(final+'.tmp',0o600);fs.renameSync(final+'.tmp',final)
   this.lastSuccess=new Date().toISOString();this.lastError='';return {name,path:final}
  }catch(e:any){this.lastError=e.message;throw e}finally{fs.rmSync(temp,{recursive:true,force:true});this.busy=false}
 }
 async daily(){
  const today=new Date().toISOString().slice(0,10)
  if(!this.list().some(b=>b.createdAt.startsWith(today))){await this.create()}
  const days=Math.max(7,Math.min(365,Number(process.env.BACKUP_RETENTION_DAYS)||7));for(const b of this.list())if(Date.parse(b.createdAt)<Date.now()-days*86400000)fs.unlinkSync(path.join(this.directory,b.name))
 }
}
