import { useState } from 'react'
import { Search, BookOpen, Download, FileText, Eye } from 'lucide-react'
import { useContent } from '@/context/ContentContext'
import { PageHeader } from '@/components/PageHeader'
import { ExternalMediaModal } from '@/components/ExternalMediaModal'

export default function NovaNotes() {
  const { content } = useContent()
  const [kind, setKind] = useState('')
  const [series, setSeries] = useState('')
  const [query, setQuery] = useState('')
  const [viewing, setViewing] = useState<{ title: string; url: string; subtitle?: string } | null>(null)

  const notes = content.notes as any[]
  const kinds = [...new Set(notes.map((n) => n.noteKind || 'جزوه'))]
  const groups = [
    ...new Set(
      notes
        .filter((n) => !kind || (n.noteKind || 'جزوه') === kind)
        .map((n) => n.collection || n.subject || 'عمومی')
    ),
  ]
  const items = notes
    .filter(
      (n) =>
        (!kind || (n.noteKind || 'جزوه') === kind) &&
        (!series || (n.collection || n.subject || 'عمومی') === series) &&
        (n.title + ' ' + (n.description || '')).includes(query)
    )
    .sort((a, b) => Number(a.chapterNumber || 1) - Number(b.chapterNumber || 1))

  const isLocalFile = (url: string) => String(url || '').startsWith('/uploads/') || String(url || '').startsWith('/assets/')

  return (
    <>
      <PageHeader
        no="03"
        title="نوانوت؛ دانش، منظم و در دسترس"
        titleEn="Bionova Reading Room"
        description="جزوه‌ها، نقشه‌های ذهنی و یادداشت‌های آموزشی را در کتابخانه‌ای مرتب بر پایهٔ موضوع، مجموعه و فصل مطالعه کنید."
      />
      <div className="container-x library-page" dir="rtl">
        <section className="notes-editorial">
          <div>
            <p className="library-kicker">THE READING ROOM</p>
            <h2>
              از پراکندگی یادداشت‌ها،
              <br />
              به پیوستگی یادگیری.
            </h2>
            <p>برای مرور یک مفهوم یا مطالعهٔ عمیق‌تر یک فصل، از اینجا شروع کنید.</p>
          </div>
          <div className="notes-book-stack" aria-hidden="true">
            <i />
            <i />
            <i />
            <BookOpen size={68} strokeWidth={0.8} />
          </div>
        </section>

        <div className="library-toolbar">
          <nav aria-label="نوع نوانوت">
            <button
              aria-pressed={!kind}
              onClick={() => {
                setKind('')
                setSeries('')
              }}
            >
              همه منابع
            </button>
            {kinds.map((k) => (
              <button
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k)
                  setSeries('')
                }}
                key={k}
              >
                {k}
              </button>
            ))}
          </nav>

          <label className="library-search">
            <Search size={17} />
            <input
              aria-label="جستجوی نوانوت"
              placeholder="عنوان، موضوع یا کلیدواژه…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <select aria-label="انتخاب مجموعه نوانوت" value={series} onChange={(e) => setSeries(e.target.value)}>
            <option value="">همه مجموعه‌ها</option>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>

        <div className="library-section-label">
          <h2>قفسهٔ مطالعهٔ شما</h2>
          <span>{items.length.toLocaleString('fa-IR')} منبع</span>
        </div>

        <div className="notes-grid">
          {items.map((n, index) => (
            <article key={n.id} className="note-card">
              <div className={`note-cover note-cover-${index % 3}`}>
                {n.coverUrl ? (
                  <img src={n.coverUrl} alt={n.title} loading="lazy" />
                ) : (
                  <>
                    <span dir="ltr">BIONOVA / NOTES</span>
                    <FileText size={46} strokeWidth={0.8} />
                    <strong>{n.subject || n.collection || 'یادداشت آموزشی'}</strong>
                    <small>{n.noteKind || 'جزوه'}</small>
                  </>
                )}
              </div>

              <div className="note-content">
                <p className="library-kicker">
                  {n.collection || n.subject || 'عمومی'}
                  {n.chapterNumber ? ' · فصل ' + Number(n.chapterNumber).toLocaleString('fa-IR') : ''}
                </p>
                <h3>{n.title}</h3>
                <p>{n.description}</p>
                <div className="note-card-foot">
                  <small>
                    {n.pages ? Number(n.pages).toLocaleString('fa-IR') + ' صفحه' : ''}
                    {n.level ? ' · ' + n.level : ''}
                  </small>
                  {n.fileUrl ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setViewing({
                            title: n.title,
                            url: n.fileUrl,
                            subtitle: `${n.collection || n.subject || 'نوانوت'} · مطالعه در پلتفرم`,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                      >
                        <Eye size={15} />
                        مطالعه در پلتفرم
                      </button>
                      {isLocalFile(n.fileUrl) && (
                        <a href={n.fileUrl} download target="_blank" rel="noreferrer">
                          <Download size={16} />
                          دریافت فایل
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">فایل هنوز منتشر نشده</span>
                  )}
                </div>

                {n.chapters?.length > 0 && (
                  <details className="mt-4 text-sm">
                    <summary>فایل‌های این مجموعه</summary>
                    <div className="space-y-3 mt-3">
                      {n.chapters.map(
                        (c: any, i: number) =>
                          c.fileUrl && (
                            <div key={c.id || i} className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setViewing({
                                    title: `${n.title} · ${c.title}`,
                                    url: c.fileUrl,
                                    subtitle: 'مطالعه محافظت‌شده در پلتفرم',
                                  })
                                }
                                className="text-primary hover:underline text-right"
                              >
                                {Number(i + 1).toLocaleString('fa-IR')}. {c.title}
                              </button>
                              {isLocalFile(c.fileUrl) && (
                                <a
                                  href={c.fileUrl}
                                  download
                                  className="text-xs text-slate-500 hover:text-primary"
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  دانلود
                                </a>
                              )}
                            </div>
                          )
                      )}
                    </div>
                  </details>
                )}
              </div>
            </article>
          ))}
        </div>

        {!items.length && (
          <div className="library-empty">
            <BookOpen size={35} />
            <h3>{notes.length ? 'منبعی با این مشخصات پیدا نشد.' : 'قفسه‌های نوانوت در حال تکمیل‌اند.'}</h3>
            <p>
              {notes.length
                ? 'عبارت جستجو یا مجموعه را تغییر دهید.'
                : 'منابع منتشرشدهٔ تیم علمی، همراه با مجموعه‌ها و فایل‌ها اینجا در دسترس قرار می‌گیرند.'}
            </p>
          </div>
        )}
      </div>
      <ExternalMediaModal target={viewing} onClose={() => setViewing(null)} />
    </>
  )
}

