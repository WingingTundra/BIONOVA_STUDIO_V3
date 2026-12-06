import {matchesScope} from './accessV5.ts'
import type {DatabaseSync} from 'node:sqlite'
import type {Express} from 'express'
import {questionAccess} from './questionAccess.ts'
export class LearningStore {
 constructor(public db:DatabaseSync){db.exec(`CREATE TABLE IF NOT EXISTS study_activity_v5(id TEXT NOT NULL,user_id TEXT NOT NULL,question_id TEXT NOT NULL,correct INTEGER NOT NULL,source TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(user_id,id)); CREATE INDEX IF NOT EXISTS study_activity_user_time ON study_activity_v5(user_id,at);CREATE TABLE IF NOT EXISTS learner_progress(user_id TEXT NOT NULL,question_id TEXT NOT NULL,wrong_count INTEGER NOT NULL DEFAULT 0,streak INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL,last_answer INTEGER NOT NULL,due_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(user_id,question_id)); CREATE INDEX IF NOT EXISTS learner_queue ON learner_progress(user_id,status,due_at); CREATE TABLE IF NOT EXISTS learner_events(user_id TEXT NOT NULL,event_id TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(user_id,event_id));`)}
 answer(user:string,q:string,selected:number,correct:boolean,event:string,now=Date.now()){
  this.db.exec('BEGIN IMMEDIATE')
  try{
   if(this.db.prepare('SELECT 1 FROM learner_events WHERE user_id=? AND event_id=?').get(user,event)){this.db.exec('COMMIT');return this.db.prepare('SELECT * FROM learner_progress WHERE user_id=? AND question_id=?').get(user,q)}
   const old=this.db.prepare('SELECT * FROM learner_progress WHERE user_id=? AND question_id=?').get(user,q),wrong=Number(old?.wrong_count||0)+(correct?0:1),streak=correct?Number(old?.streak||0)+1:0
   const status=wrong===0||streak>=2?'mastered':'pending',at=new Date(now).toISOString(),due=new Date(now+(correct?3:1)*86400000).toISOString()
   this.db.prepare(`INSERT INTO learner_progress VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET wrong_count=excluded.wrong_count,streak=excluded.streak,status=excluded.status,last_answer=excluded.last_answer,due_at=excluded.due_at,updated_at=excluded.updated_at`).run(user,q,wrong,streak,status,selected,due,at)
   this.db.prepare('INSERT OR IGNORE INTO study_activity_v5 VALUES(?,?,?,?,?,?)').run(event,user,q,+correct,event.startsWith('exam:')?'exam':'practice',at)
   this.db.prepare('INSERT INTO learner_events VALUES(?,?,?)').run(user,event,at)
   this.db.prepare("DELETE FROM learner_events WHERE user_id=? AND created_at<?").run(user,new Date(now-30*86400000).toISOString())
   this.db.exec('COMMIT');return {wrong_count:wrong,streak,status,due_at:due}
  }catch(e){this.db.exec('ROLLBACK');throw e}
 }
 queue(user:string){return this.db.prepare("SELECT * FROM learner_progress WHERE user_id=? AND status='pending' ORDER BY due_at,updated_at LIMIT 500").all(user)}
}
export function registerLearning(app:Express,{store,readDb,getAuthUser,rateLimiter}:any){
 const learning=new LearningStore(store.db)
 const auth=(req:any,res:any,next:any)=>{const user=getAuthUser(req);if(!user)return res.status(401).json({error:'برای ذخیره مرور وارد حساب شوید.'});req.user=user;next()}
 function allowed(req:any,id:string){const q=store.get(id);if(!q||q.deletedAt||!q.published)return null;const access=questionAccess(readDb(),req.user);const preview=store.db.prepare("SELECT id FROM questions WHERE deleted=0 AND published=1 AND json_extract(payload,'$.freePreview')=1 ORDER BY id LIMIT 10").all().some((r:any)=>r.id===id);return access.staff||preview||access.scopes.some(s=>matchesScope(q,s))?q:null}
 app.get('/api/user/learning/reviews',auth,(req:any,res)=>{try{const rows=learning.queue(req.user.id).map((r:any)=>({...r,question:allowed(req,r.question_id)})).filter((r:any)=>r.question);const page=Math.max(1,Math.floor(Number(req.query.page)||1));res.json({items:rows.slice((page-1)*20,page*20),total:rows.length,page,pages:Math.ceil(rows.length/20)})}catch{res.status(500).json({error:'دریافت مرورها ناموفق بود.'})}})
 app.post('/api/user/learning/answers',auth,rateLimiter('learning-answer',120,60000),(req:any,res)=>{try{const {questionId,selected,eventId}=req.body||{},q=typeof questionId==='string'?allowed(req,questionId):null;if(!q)return res.status(403).json({error:'سؤال در دسترس نیست.'});if(!Number.isInteger(selected)||selected<0||selected>=q.options.length||typeof eventId!=='string'||!/^[0-9a-f-]{36}$/i.test(eventId))return res.status(400).json({error:'پاسخ معتبر نیست.'});res.json({correct:selected===q.answer,progress:learning.answer(req.user.id,q.id,selected,selected===q.answer,eventId)})}catch{res.status(500).json({error:'ذخیره پاسخ انجام نشد؛ دوباره تلاش کنید.'})}})
 // Reject old clients locally; no external model requests are made.
 app.use('/api/user/learning/tutor',(_req,res)=>res.status(410).json({error:'گفت‌وگوی هوش مصنوعی حذف شده است؛ از راهنمای پاسخ‌نامه و مرور شخصی استفاده کنید.'}))
}
