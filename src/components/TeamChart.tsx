import {useEffect,useRef,useState} from 'react'
import {ChartNetwork,Minus,Plus,Maximize2,Pencil,MapPin} from 'lucide-react'
import {CHART_GROUPS,chartGroupsFor,sortTeam,type TeamMember} from '@/lib/team'
import './team-chart.css'

export function TeamPortrait({member,size='normal'}:{member:TeamMember,size?:'normal'|'small'}){
 const [failed,setFailed]=useState(false),image=member.imageUrl??member.image
 useEffect(()=>setFailed(false),[image])
 return <div className={`team-portrait ${size==='small'?'team-portrait-small':''}`}>
  {image&&!failed?<img src={image} alt={`تصویر ${member.name}`} loading="lazy" onError={()=>setFailed(true)} style={{objectPosition:member.focalPoint==='top'?'center top':member.focalPoint==='bottom'?'center bottom':'center'}}/>:<span aria-label={`تصویر ${member.name} موجود نیست`}>{member.name.trim()[0]||'ب'}</span>}
 </div>
}

export function TeamChart({members,includeInactive=false,onEdit}:{members:TeamMember[];includeInactive?:boolean;onEdit?:(member:TeamMember)=>void}){
 const viewport=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null)
 const [width,setWidth]=useState(1000),[height,setHeight]=useState(600),[zoom,setZoom]=useState(1)
 // Saved order is the sole source of placement. Chart labels never regroup or duplicate people.
 const rows=sortTeam(members.filter(member=>includeInactive||member.isActive!==false))
 const canvasWidth=Math.max(240,Math.min(1200,width-32))
 const columns=canvasWidth>=940?3:canvasWidth>=600?2:1
 useEffect(()=>{
  if(!viewport.current||!paper.current)return
  const observer=new ResizeObserver(()=>{setWidth(viewport.current?.clientWidth||1000);setHeight(paper.current?.offsetHeight||600)})
  observer.observe(viewport.current);observer.observe(paper.current)
  return()=>observer.disconnect()
 },[!!rows.length])
 const chunks=Array.from({length:Math.ceil(rows.length/columns)},(_,index)=>rows.slice(index*columns,(index+1)*columns))
 const card=(member:TeamMember,index:number)=>{
  const savedOrder=typeof member.order==='number'&&Number.isSafeInteger(member.order)&&member.order>0?member.order:index+1
  return <article key={member.id} data-member-id={member.id} className={`team-chart-person ${member.isActive===false?'team-chart-inactive':''}`}>
   <div className="team-chart-person-head"><span className="team-chart-position" aria-label={`ترتیب ذخیره‌شده ${savedOrder}`}>{String(savedOrder).padStart(2,'0').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)])}</span>{onEdit&&<button type="button" className="team-chart-edit" aria-label={`ویرایش ${member.name} در چارت`} onClick={()=>onEdit(member)}><Pencil size={14}/><span>ویرایش</span></button>}</div>
   <div className="team-chart-person-main"><TeamPortrait member={member}/><div className="team-chart-person-copy"><h4>{member.name}</h4><p className="team-chart-role">{member.role}</p></div></div>
   {member.education&&<p className="team-chart-education">{member.education}</p>}
   <div className="team-chart-person-foot"><div className="team-chart-labels">{chartGroupsFor(member).map(group=><span key={group}>{CHART_GROUPS[group]}</span>)}</div>{member.city&&<small><MapPin size={11}/>{member.city}</small>}</div>
   {member.isActive===false&&<span className="team-chart-hidden">پنهان از نمایش عمومی</span>}
  </article>
 }
 return <section className="team-chart-shell" dir="rtl" aria-label="چارت اعضای بایونوا">
  <header className="team-chart-toolbar"><div className="team-chart-heading"><span className="team-chart-heading-icon"><ChartNetwork size={21} strokeWidth={1.6}/></span><div><span className="team-chart-kicker">BIONOVA / OUR PEOPLE</span><h2>چارت سازمانی بایونوا</h2><p>{rows.length.toLocaleString('fa-IR')} عضو · به ترتیب ثبت‌شده در فهرست تیم</p></div></div><div className="team-chart-zoom" role="group" aria-label="بزرگ‌نمایی چارت"><button type="button" aria-label="کوچک‌نمایی چارت" disabled={zoom<=.7} onClick={()=>setZoom(Math.max(.7,zoom-.15))}><Minus size={16}/></button><output aria-live="polite">{Math.round(zoom*100).toLocaleString('fa-IR')}٪</output><button type="button" aria-label="بزرگ‌نمایی چارت" disabled={zoom>=1.6} onClick={()=>setZoom(Math.min(1.6,zoom+.15))}><Plus size={16}/></button><button type="button" aria-label="جا دادن چارت در صفحه" title="اندازه متناسب با صفحه" onClick={()=>setZoom(1)}><Maximize2 size={16}/></button></div></header>
  {!rows.length?<p className="team-chart-empty">عضوی برای نمایش در چارت وجود ندارد.</p>:<><div ref={viewport} className="team-chart-viewport" tabIndex={0} aria-label="ناحیه قابل پیمایش چارت"><div className="team-chart-frame" style={{width:canvasWidth*zoom,height:height*zoom}}><div ref={paper} className={`team-chart-paper team-chart-columns-${columns}`} style={{width:canvasWidth,transform:`scale(${zoom})`}}>
   <div className="team-chart-root"><div className="team-chart-root-mark"><ChartNetwork size={23} strokeWidth={1.3}/></div><div><span dir="ltr">BIONOVA</span><h3>دانش، با همراهی آدم‌ها</h3></div><span className="team-chart-root-count">{rows.length.toLocaleString('fa-IR')}<small>همکار</small></span></div>
   <div className="team-chart-flow" aria-label="اعضا به ترتیب ذخیره‌شده">{chunks.map((chunk,rowIndex)=><div className="team-chart-row" key={rowIndex} data-count={chunk.length} style={{gridTemplateColumns:`repeat(${chunk.length},minmax(0,1fr))`,width:chunk.length<columns?((canvasWidth-36-18*(columns-1))/columns*chunk.length+18*(chunk.length-1)):undefined}}>{chunk.map((member,index)=>card(member,rowIndex*columns+index))}</div>)}</div>
  </div></div></div><footer className="team-chart-help"><span className="team-chart-legend-dot"/>ترتیب اعضا از فهرست ذخیره‌شدهٔ تیم پیروی می‌کند.</footer></>}
 </section>
}
