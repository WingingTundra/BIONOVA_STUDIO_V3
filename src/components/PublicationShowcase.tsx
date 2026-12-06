import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiJson } from '@/lib/api'
import './publication.css'

type Publication = { title: string; kind: string; coverUrl?: string }
export function PublicationShowcase({ shop = false }: { shop?: boolean }) {
  const [book, setBook] = useState<Publication>()
  const [turned, setTurned] = useState(false)
  useEffect(() => {
    let active = true
    apiJson<Publication[]>('/api/products').then(items => {
      if (active) setBook(items.find(item => item.kind === 'pamphlet'))
    }).catch(() => {})
    return () => { active = false }
  }, [])
  return <section className="pub-show" dir="rtl">
    <div><h2>پمفلت‌ها و بنرهای آموزشی</h2>
      <p>کتابچه‌های آموزش بیمار، فایل‌های قابل چاپ و بنرهای بالینی</p>
      {shop ? <a href="#publication-list">مشاهدهٔ محصولات ←</a> : <Link to="/departments/shop">مشاهدهٔ فروشگاه ←</Link>}
    </div>
    <button className="pub-stage" aria-label="چرخاندن پیش‌نمایش پمفلت" aria-pressed={turned} onClick={() => setTurned(!turned)}>
      <span className="pub-cover" style={{transform:turned?'rotateY(24deg) rotateZ(3deg)':undefined}}>
        {book?.coverUrl && <img src={book.coverUrl} alt="" />}
        <small>BioNOVA</small><strong>{book?.title || 'پمفلت آموزش بیمار'}</strong>
      </span><span>{book ? 'چرخاندن جلد' : 'نمونهٔ جلد · برای چرخاندن لمس کنید'}</span>
    </button>
  </section>
}
