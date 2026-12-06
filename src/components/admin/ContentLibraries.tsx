import {podcastDuration} from '@/lib/mediaPresentation'
import {ResearchCover, validateResearchCoverFile, researchCoverUrlError} from '@/components/ResearchCover'
import {Link} from 'react-router-dom'
import {countResearchWords, parseResearchReferences, researchEditorialError, researchKeywords, researchKeywordError} from '@/lib/researchEditorial'
import {calculateResearchArticleReadTime} from '@/lib/readTime'
import {useEffect,useState} from 'react'
import {toast} from 'sonner'
import {AssetUpload} from '@/components/AssetUpload'
import {apiJson} from '@/lib/api'
import {useContent} from '@/context/ContentContext'
import {confirmAction} from '@/components/ui/ConfirmDialog'
const input='w-full rounded-xl border p-3 text-sm bg-white dark:bg-slate-900'
const button='rounded-xl border px-4 py-2.5 text-xs font-bold disabled:opacity-50'
export function PodcastManager(){
 const {reloadCms}=useContent();const [items,setItems]=useState<any[]>([]);const [revision,setRevision]=useState(0);const [busy,setBusy]=useState(false);const [error,setError]=useState('')
 const empty={id:'',title:'',description:'',category:'',season:'فصل اول',presenter:'',durationMinutes:0,coverUrl:'',episodeNumber:1,podcastKind:'educational',audioUrl:'',published:false,fileName:'',fileSize:0}
 const [form,setForm]=useState<any>(empty)
 useEffect(()=>{apiJson('/api/cms/podcasts').then(setItems).catch(e=>setError(e.message))},[revision])
 return <section className="space-y-5" dir="rtl"><header><h2 className="text-xl font-extrabold">مدیریت پادکست‌ها</h2><p className="text-xs leading-7 mt-2 text-muted-foreground">فایل MP3 یا OGG را آپلود کنید؛ فایل در فضای پایدار سرور ذخیره می‌شود. این بخش مستقل از ریسرچ‌الر‌ت است.</p></header><div className="grid lg:grid-cols-2 gap-5"><form className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-4" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await apiJson(`/api/cms/podcasts${form.id?`/${form.id}`:''}`,{method:form.id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,deletedAt:null,type:'podcast'})});setForm(r.item);setRevision(v=>v+1);await reloadCms();toast.success('پادکست ذخیره شد.')}catch(e:any){setError(e.message)}finally{setBusy(false)}}}>
 <label className="block text-xs">گوینده<input className={input} required value={form.presenter||''} onChange={e=>setForm({...form,presenter:e.target.value})}/></label><label className="block text-xs">مدت پادکست به دقیقه<input className={input} type="number" min="0.1" max="1440" step="0.1" required value={form.durationMinutes||''} onChange={e=>setForm({...form,durationMinutes:Number(e.target.value)})}/></label><label className="block text-xs">شماره قسمت<input type="number" min="1" step="1" className={input} required value={form.episodeNumber||1} onChange={e=>setForm({...form,episodeNumber:Number(e.target.value)})}/></label><p className="text-xs">تصویر فصل یا قسمت</p><AssetUpload accept=".png,.jpg,.jpeg,.webp" onUploaded={f=>setForm({...form,coverUrl:f.url})}/>{form.coverUrl&&<img src={form.coverUrl} className="w-32 h-24 object-cover rounded-xl" alt="تصویر فصل"/>}
 <label className="block text-xs space-y-2"><span>عنوان پادکست</span><input required className={input} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label className="block text-xs space-y-2"><span>توضیح اپیزود</span><textarea className={input} rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="grid grid-cols-2 gap-3"><label className="text-xs">فصل<input className={input} value={form.season} onChange={e=>setForm({...form,season:e.target.value})}/></label><label className="text-xs">نوع<select className={input} value={form.podcastKind} onChange={e=>setForm({...form,podcastKind:e.target.value})}><option value="educational">آموزشی</option><option value="research">پژوهشی</option></select></label></div><label className="block text-xs">دسته‌بندی<input className={input} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label><AssetUpload accept=".mp3,.ogg,audio/mpeg,audio/ogg" onUploaded={f=>setForm({...form,audioUrl:f.url,fileName:f.fileName,fileSize:f.fileSize})}/>{form.audioUrl&&<div><p className="text-xs mb-2">فایل ذخیره‌شده: {form.fileName||form.audioUrl.split('/').pop()}</p><audio controls src={form.audioUrl} className="w-full"/></div>}<label className="flex gap-2 text-xs"><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/>انتشار در صفحه پادکست‌ها</label>{error&&<p role="alert" className="text-rose-600 text-xs">{error}</p>}<div className="flex gap-2"><button disabled={busy} className={`${button} bg-primary text-white`}>ذخیره پادکست</button><button type="button" className={button} onClick={()=>setForm(empty)}>اپیزود جدید</button></div></form>
 <div className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-3"><h3 className="font-bold">آرشیو پادکست‌ها</h3>{items.map(p=><article className="border rounded-xl p-4 space-y-2" key={p.id}><h4 className="font-bold text-sm">{p.title}</h4><p className="text-xs text-muted-foreground">{p.deletedAt?'آرشیوشده':p.published?'منتشرشده':'پیش‌نویس'} · {p.podcastKind==='educational'?'آموزشی':'پژوهشی'} · {p.season}</p><button className={`${button} text-primary`} onClick={()=>setForm({...empty,...p})}>ویرایش / بازیابی</button>{!p.deletedAt&&<button className={`${button} text-rose-600 mr-2`} onClick={async()=>{try{await apiJson(`/api/cms/podcasts/${p.id}`,{method:'DELETE'});setRevision(v=>v+1);await reloadCms();toast.success('اپیزود از انتشار خارج و آرشیو شد؛ فایل حفظ شد.')}catch(e:any){toast.error(e.message)}}}>آرشیو</button>}</article>)}</div></div></section>
}
export function ResearchAlertManager() {
 const {reloadCms}=useContent()
 const [items,setItems]=useState<any[]>([]), [revision,setRevision]=useState(0)
 const [error,setError]=useState(''), [busy,setBusy]=useState(false), [filter,setFilter]=useState('all')
 const [rejectTarget,setRejectTarget]=useState<any|null>(null)
 const [rejectNotes,setRejectNotes]=useState('')
 const [rejectError,setRejectError]=useState('')
 const empty={id:'',title:'',subtitle:'',summary:'',fileUrl:'',body:'',keywordsText:'',sourceJournal:'',sourceUrl:'',coverUrl:'',referencesText:'',status:'draft'}
 const [form,setForm]=useState<any>(empty)
 const statusLabels:Record<string,string>={published:'منتشرشده',pending_review:'در انتظار داوری',draft:'پیش‌نویس',rejected:'نیازمند اصلاح',archived:'آرشیوشده'}
 useEffect(()=>{apiJson('/api/research/articles?status=all').then(setItems).catch(e=>setError(e.message))},[revision])
 const words=countResearchWords(form.body)
 async function publicationIssue(article:any){return researchEditorialError(article)||researchKeywordError(article.tags)||await researchCoverUrlError(article.coverUrl||article.coverImage||'')}
 async function refresh(){setRevision(v=>v+1);await reloadCms()}
 async function save(e:React.FormEvent) {
  e.preventDefault();setError('');setBusy(true)
  try {
   const references=parseResearchReferences(form.referencesText),tags=researchKeywords(form.keywordsText)
   const payload={...form,tags,category:tags[0]||'',references,statusRequest:form.status}
   const issue=form.status==='published'?await publicationIssue(payload):await researchCoverUrlError(form.coverUrl)
   if(issue)throw Error(issue)
   const result=await apiJson(`/api/research/articles${form.id?`/${form.id}`:''}`,{method:form.id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
   if(form.id)await apiJson(`/api/research/articles/${form.id}/publish`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({publish:form.status==='published'})})
   setForm({...form,id:result.article.id});await refresh();toast.success('مقاله ذخیره شد.')
  } catch(e:any){setError(e.message)} finally{setBusy(false)}
 }
 async function review(article:any,decision:'approve'|'reject',notes=''){
  const reviewNotes=notes.trim()
  if(decision==='reject'&&!reviewNotes){
   setRejectError('نوشتن دلیل نیاز به اصلاح برای نویسنده الزامی است.')
   return
  }
  setBusy(true);setError('');setRejectError('')
  try{
   if(decision==='approve'){
    const detail=await apiJson(`/api/research/articles/${article.id}`),issue=await publicationIssue(detail)
    if(issue)throw Error(issue)
   }
   const route=article.status==='pending_review'||decision==='reject'?'moderate':'publish'
   await apiJson(`/api/research/articles/${article.id}/${route}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(route==='moderate'?{decision,reviewNotes}:{publish:true})})
   if(decision==='reject'){setRejectTarget(null);setRejectNotes('')}
   await refresh();toast.success(decision==='approve'?'خبر تأیید و منتشر شد.':'خبر برای اصلاح به نویسنده بازگردانده شد.')
  }catch(e:any){setError(e.message);toast.error(e.message)}finally{setBusy(false)}
 }
 async function remove(article:any){
  if(!(await confirmAction(`خبر «${article.title}» حذف شود؟`,{title:'حذف خبر ریسرچ الرت',confirmLabel:'بله، حذف شود'})))return
  setBusy(true);setError('')
  try{await apiJson(`/api/research/articles/${article.id}`,{method:'DELETE'});if(form.id===article.id)setForm(empty);await refresh();toast.success('خبر حذف شد.')}catch(e:any){setError(e.message);toast.error(e.message)}finally{setBusy(false)}
 }
 const visibleItems=items.filter(a=>filter==='all'||a.status===filter)
 return <section className="space-y-5">
  <h2 className="text-xl font-extrabold">مدیریت و داوری ریسرچ الرت</h2>
  {error&&<p role="alert" className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-rose-700 dark:text-rose-300 text-sm">{error}</p>}
  <div className="grid lg:grid-cols-2 gap-5">
   <form className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4" onSubmit={save}>
    {[['title','عنوان مقاله'],['summary','چکیده'],['sourceJournal','ژورنال منبع'],['sourceUrl','لینک منبع یا DOI']].map(([key,label])=><label className="block text-xs space-y-2" key={key}><span>{label}</span><input required={key==='title'} className={input} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
    <label className="block text-xs space-y-2"><span>کلیدواژه‌ها؛ با ویرگول جدا کنید</span><input className={input} value={form.keywordsText} onChange={e=>setForm({...form,keywordsText:e.target.value})} placeholder="سرطان، قلب، پرستاری"/><span className="block text-slate-500 dark:text-slate-400">۱ تا ۱۰ کلیدواژه؛ کلیدواژه جدید خودکار در فیلتر خبرها قرار می‌گیرد.</span></label>
    <label className="block text-xs space-y-2"><span>متن خبر؛ حداقل ۷۰۰ کلمه برای انتشار</span><textarea className={input} rows={14} value={form.body} onChange={e=>setForm({...form,body:e.target.value})} placeholder="مقدمه، شرح خبر، یافته‌ها، محدودیت‌ها و جمع‌بندی را با پاراگراف‌های جدا بنویسید."/></label>
    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums" aria-live="polite">{words.toLocaleString('fa-IR')} از حداقل ۷۰۰ کلمه؛ زمان تقریبی مطالعه: {calculateResearchArticleReadTime(form).toLocaleString('fa-IR')} دقیقه.</p>
    <label className="block text-xs space-y-2"><span>منابع؛ هر خط: عنوان منبع | لینک مقاله یا DOI</span><textarea className={input} rows={4} value={form.referencesText} onChange={e=>setForm({...form,referencesText:e.target.value})} placeholder="نام نویسنده، عنوان، ژورنال و سال | https://doi.org/..."/></label>
    <p className="text-sm">فایل PDF پیوست</p><AssetUpload accept=".pdf" onUploaded={f=>setForm({...form,fileUrl:f.url})}/>{form.fileUrl&&<a href={form.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline">فایل فعلی</a>}<AssetUpload purpose="research-cover" validateFile={validateResearchCoverFile} accept=".png,.jpg,.jpeg,.webp" onUploaded={file=>setForm({...form,coverUrl:file.url})}/>
    <p className="text-xs text-slate-500 dark:text-slate-400">فقط تصویر افقی ۱۶:۹؛ در اندازه ۱۶۰۰×۹۰۰ یا ۱۲۸۰×۷۲۰ طراحی کنید. تصویر عمودی یا مربعی پذیرفته نمی‌شود.</p>
    {form.coverUrl&&<><ResearchCover className="aspect-video w-full rounded-xl" src={form.coverUrl} alt="تصویر مقاله"/><button type="button" className="text-xs text-rose-600 dark:text-rose-400" onClick={()=>setForm({...form,coverUrl:'',coverImage:''})}>برداشتن تصویر از خبر</button></>}
    <p className="text-xs text-slate-500 dark:text-slate-400">نام و عکس نویسنده از حساب ثبت‌کننده خبر نمایش داده می‌شود.</p>
    <label className="block text-xs">وضعیت<select className={input} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">پیش‌نویس</option><option value="published">منتشرشده</option></select></label>
    <div className="flex flex-wrap gap-2"><button disabled={busy} className={`${button} bg-primary text-white`}>ذخیره مقاله</button><button type="button" className={button} onClick={()=>{setForm(empty);setError('')}}>مقاله جدید</button>{form.id&&<button type="button" disabled={busy} className={`${button} text-rose-600 dark:text-rose-400`} onClick={()=>remove(form)}>حذف خبر</button>}</div>
   </form>
   <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
    <label className="block text-xs">فیلتر وضعیت<select className={input} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">همه خبرها ({items.length.toLocaleString('fa-IR')})</option>{Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label} ({items.filter(a=>a.status===key).length.toLocaleString('fa-IR')})</option>)}</select></label>
    {visibleItems.length===0&&<p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">مقاله‌ای در این وضعیت ثبت نشده است.</p>}
    {visibleItems.map(article=><article key={article.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
     <h3 className="text-sm font-bold">{article.title}</h3><p className="text-xs text-muted-foreground">{statusLabels[article.status]||article.status} · {article.authorName||article.author||'نویسنده'} · {calculateResearchArticleReadTime(article).toLocaleString('fa-IR')} دقیقه مطالعه</p>
     <p className="text-xs text-primary">{researchKeywords(article.tags).join('، ')||'کلیدواژه ثبت نشده'}</p>
     {article.reviewNotes&&<p className="text-xs text-amber-700 dark:text-amber-400">یادداشت داوری: {article.reviewNotes}</p>}
     <div className="flex flex-wrap gap-2">
      <Link className={button} to={`/research/${article.id}`}>مشاهده خبر</Link>
      <button type="button" disabled={busy} className={button} onClick={()=>{setError('');setForm({...empty,...article,body:article.body||article.content||'',keywordsText:researchKeywords(article.tags).join('، '),coverUrl:article.coverUrl||article.coverImage||'',referencesText:(article.references||[]).map((ref:any)=>ref.url&&!String(ref.text||'').includes(ref.url)?`${ref.text||''} | ${ref.url}`:ref.text||ref.url||'').join('\n'),status:article.status==='published'?'published':'draft'})}}>ویرایش</button>
      {article.status!=='published'&&<button type="button" disabled={busy} className={`${button} text-emerald-700 dark:text-emerald-400`} onClick={()=>review(article,'approve')}>تأیید و انتشار</button>}
      {article.status==='pending_review'&&<button type="button" disabled={busy} className={`${button} text-amber-700 dark:text-amber-400`} onClick={()=>{setRejectTarget(article);setRejectNotes(article.reviewNotes||'');setRejectError('')}}>درخواست اصلاح</button>}
      <button type="button" disabled={busy} className={`${button} text-rose-600 dark:text-rose-400`} onClick={()=>remove(article)}>حذف خبر</button>
     </div>
     {rejectTarget?.id===article.id&&(
      <div className="mt-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-3.5 space-y-2.5">
       <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 space-y-1.5">
        <span>دلیل نیاز به اصلاح (برای نمایش به نویسنده)</span>
        <textarea
         rows={3}
         className={input}
         value={rejectNotes}
         onChange={e=>{setRejectNotes(e.target.value);if(rejectError)setRejectError('')}}
         placeholder="موارد نیازمند بازبینی علمی یا نگارشی را بنویسید..."
        />
       </label>
       {rejectError&&<p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{rejectError}</p>}
       <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={()=>review(article,'reject',rejectNotes)} className={`${button} bg-amber-600 text-white border-amber-600 hover:bg-amber-700`}>ثبت درخواست اصلاح</button>
        <button type="button" disabled={busy} onClick={()=>{setRejectTarget(null);setRejectNotes('');setRejectError('')}} className={button}>انصراف</button>
       </div>
      </div>
     )}
    </article>)}
   </div>
  </div>
 </section>
}
export function RecordingsManager(){
 const {content,reloadCms}=useContent();const [courseId,setCourseId]=useState(content.courses[0]?.id||'');const [title,setTitle]=useState('');const [url,setUrl]=useState('');const [busy,setBusy]=useState(false);const course=content.courses.find(c=>c.id===courseId)
 const removeRecording=async(recId:string,recTitle:string)=>{
  if(!(await confirmAction(`فایل ضبط‌شده «${recTitle}» از این دوره حذف شود؟`,{title:'حذف فایل ضبط‌شده',confirmLabel:'بله، حذف شود'})))return
  setBusy(true)
  try{
   await apiJson(`/api/admin/events/${courseId}/recordings/${recId}`,{method:'DELETE'})
   await reloadCms()
   toast.success('فایل ضبط‌شده از دوره حذف شد.')
  }catch(e:any){toast.error(e.message||'حذف فایل ضبط‌شده انجام نشد.')}finally{setBusy(false)}
 }
 const detectPlatform=(raw:string)=>{
  const lower=raw.toLowerCase()
  if(lower.includes('aparat.com'))return 'aparat'
  if(lower.includes('youtube.com')||lower.includes('youtu.be'))return 'youtube'
  if(lower.includes('vimeo.com'))return 'vimeo'
  if(lower.includes('drive.google.com'))return 'drive'
  if(lower.startsWith('https://'))return 'external'
  return 'server'
 }
 return <section className="space-y-5" dir="rtl"><h2 className="text-xl font-extrabold">فایل‌ها و لینک‌های ضبط‌شده جلسات</h2><form className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 bg-white dark:bg-slate-900" onSubmit={async e=>{e.preventDefault();if(!url.trim())return toast.error('ابتدا لینک خارجی را وارد کنید یا فایل را آپلود نمایید.');setBusy(true);try{const cleanUrl=url.trim();await apiJson(`/api/admin/events/${courseId}/recordings`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,url:cleanUrl,platform:detectPlatform(cleanUrl)})});await reloadCms();setTitle('');setUrl('');toast.success('ویدئو یا فایل ضبط به دوره متصل شد.')}catch(e:any){toast.error(e.message)}finally{setBusy(false)}}}><label className="text-xs block space-y-1"><span>دوره</span><select className={input} value={courseId} onChange={e=>setCourseId(e.target.value)}>{content.courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="block text-xs space-y-1"><span>عنوان جلسه ضبط‌شده</span><input required className={input} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="block text-xs space-y-1"><span>لینک امن HTTPS ویدئو (پیشنهادی بدون اشغال حافظه سرور: آپارات، گوگل درایو، یوتیوب یا CDN)</span><input type="url" dir="ltr" placeholder="https://www.aparat.com/v/... یا https://drive.google.com/file/d/.../view" className={`${input} font-mono text-xs`} value={url} onChange={e=>setUrl(e.target.value)}/></label><div className="pt-1"><p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">یا در صورت نیاز فایل مستقیم را آپلود کنید:</p><AssetUpload accept=".mp4,.mp3,.wav,.m4a,.ogg" onUploaded={f=>setUrl(f.url)}/></div>{url&&<p className="text-xs text-emerald-700 dark:text-emerald-400">{url.startsWith('https://')?'لینک پخش آنلاین خارجی ثبت شد (بدون اشغال فضای دیسک).':'فایل روی سرور ذخیره شد.'}</p>}<button disabled={busy||!courseId||!url.trim()} className={`${button} bg-primary text-white`}>افزودن ضبط جلسه</button></form><div className="space-y-3">{(!course?.recordings||course.recordings.length===0)?<p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">برای این دوره هنوز فایل ضبط‌شده‌ای ثبت نشده است.</p>:course.recordings.map((r:any)=><article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm flex flex-wrap items-center justify-between gap-3" key={r.id}><div><strong>{r.title}</strong> <span className="text-[11px] text-slate-500 mr-2">({r.platform||'سرور'})</span>{r.url?<a className="mr-4 text-xs text-primary hover:underline" href={r.url} target="_blank" rel="noreferrer">مشاهده / باز کردن لینک</a>:<p className="mt-1 text-amber-700 dark:text-amber-400 text-xs">فایل موجود نیست؛ نسخه اصلی را از فرم بالا ثبت کنید.</p>}</div><button type="button" disabled={busy} onClick={()=>void removeRecording(r.id,r.title)} className={`${button} text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/30`}>حذف ضبط</button></article>)}</div></section>
}
