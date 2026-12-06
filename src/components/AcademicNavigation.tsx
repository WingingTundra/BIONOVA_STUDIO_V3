import {Link,useLocation} from 'react-router-dom'
import {ArrowLeft,ArrowUp,BookOpen,HeartPulse,Microscope} from 'lucide-react'
import {useEffect,useState} from 'react'
const paths=[{to:'/patient-education',label:'آموزش سلامت',note:'برای بیمار و خانواده',Icon:HeartPulse},{to:'/departments',label:'دانش و مهارت بالینی',note:'برای دانشجویان و کادر درمان',Icon:BookOpen},{to:'/research-education',label:'مسیر پژوهش',note:'برای پژوهشگران علوم پزشکی',Icon:Microscope}]
export function AcademicNavigation(){const {pathname}=useLocation();const [scrolled,setScrolled]=useState(false)
 useEffect(()=>{const onScroll=()=>setScrolled(window.scrollY>700);window.addEventListener('scroll',onScroll,{passive:true});onScroll();return()=>window.removeEventListener('scroll',onScroll)},[pathname])
 return <><aside className="academic-next container-x" aria-label="مسیرهای یادگیری بایونوا"><div className="academic-next-heading"><span lang="en" dir="ltr">CONTINUE YOUR JOURNEY</span><h2>فصل بعدی یادگیری شما</h2><p>مسیرهای دیگر بایونوا را کشف کنید.</p></div><nav className="academic-next-grid">{paths.map(({to,label,note,Icon})=><Link to={to} key={to} aria-current={pathname.startsWith(to)?'page':undefined}><Icon size={20} strokeWidth={1.5}/><div><strong>{label}</strong><small>{note}</small></div><ArrowLeft size={17}/></Link>)}</nav></aside>{scrolled&&<button className="academic-back-top" aria-label="بازگشت به ابتدای صفحه" onClick={()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}><ArrowUp size={19}/></button>}</>
}
