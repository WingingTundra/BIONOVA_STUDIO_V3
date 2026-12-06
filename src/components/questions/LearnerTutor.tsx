import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {BookOpen,BookmarkCheck} from 'lucide-react'
import {apiJson} from '@/lib/api'
import {useAuth} from '@/context/AuthContext'
import type {BankQuestion} from '@/lib/questionBank'
export function LearnerTutor({q,selected}:{q:BankQuestion;selected:number}){
 const {user}=useAuth(),[save,setSave]=useState(''),[failed,setFailed]=useState(false),[request]=useState(()=>crypto.randomUUID()),[retry,setRetry]=useState(0)
 useEffect(()=>{if(!user)return;let live=true;setSave('در حال ذخیره پاسخ…');setFailed(false);apiJson('/api/user/learning/answers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questionId:q.id,selected,eventId:request})}).then(r=>{if(live)setSave(r.progress?.status==='pending'?(r.correct?'در صف مرور باقی ماند؛ مرور بعدی سه روز دیگر.':'در مرورهای شما ذخیره شد؛ مرور بعدی فردا.'):r.progress?.wrong_count?'دو مرور صحیح انجام شد؛ از صف مرور خارج شد.':'پاسخ صحیح در پیشرفت شما ثبت شد.')}).catch(e=>{if(live){setFailed(true);setSave(e.message)}});return()=>{live=false}},[q.id,selected,user?.id,retry,request])
 return <aside className="learner-tutor"><div className="flex items-center gap-3"><BookOpen className="text-primary" size={21}/><div><h3 className="font-bold">راهنمای مرور شما</h3><p className="text-xs text-muted-foreground mt-1">پاسخ غلط، یک فرصت تازه برای یادگیری است.</p></div></div>{user?<p role="status" className="text-xs leading-7 mt-4 flex flex-wrap gap-2 items-center"><BookmarkCheck size={15}/>{save}{failed&&<button onClick={()=>setRetry(v=>v+1)} className="underline text-primary">تلاش دوباره برای ذخیره</button>}<Link className="text-primary underline" to="/departments/questions?mode=reviews">مرورهای من</Link></p>:<p className="text-sm mt-4"><Link className="text-primary underline" to="/login">وارد حساب شوید</Link> تا پاسخ‌های غلط برای مرور بعدی ذخیره شوند.</p>}
 <details className="mt-4"><summary className="text-sm font-semibold cursor-pointer">راهنمای مرور این سؤال</summary><ol className="list-decimal list-inside text-sm leading-8 mt-3 text-muted-foreground"><li>تفاوت گزینهٔ انتخابی و پاسخ درست را با پاسخ‌نامه مقایسه کنید.</li><li>{q.optionExplanations[selected]||q.explanation||'پاسخ تشریحی هنوز کامل نشده؛ از تیم علمی راهنمایی بگیرید.'}</li><li>بدون نگاه‌کردن به پاسخ، دلیل رد گزینه‌ها را برای خودتان توضیح دهید.</li></ol></details>

 </aside>
}
