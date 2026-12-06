export const RESEARCH_MIN_WORDS = 700

export function countResearchWords(value: unknown): number {
  const text = typeof value === 'string' ? value : ''
  return (text.replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}\p{N}]+(?:[\u200c'-][\p{L}\p{N}]+)*/gu) || []).length
}

export function referenceUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  const candidate = /^10\.\d{4,9}\//.test(text) ? `https://doi.org/${text}` : text
  try {
    const url = new URL(candidate)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : ''
  } catch { return '' }
}

export function parseResearchReferences(text: string) {
  return text.split('\n').map(line => line.trim()).filter(Boolean).map((text, index) => {
    const link = text.match(/https?:\/\/[^\s|]+/i)?.[0] || text.split('|').at(-1)?.trim() || ''
    return { id: `ref-${index + 1}`, text, url: referenceUrl(link) }
  })
}

export function researchEditorialError(article: any): string {
  const words = countResearchWords(article.body ?? article.content)
  if (words < RESEARCH_MIN_WORDS) return `متن خبر باید حداقل ۷۰۰ کلمه باشد؛ اکنون ${words.toLocaleString('fa-IR')} کلمه است. عنوان، چکیده و منابع جزو این تعداد نیستند.`
  const linkedReference = Array.isArray(article.references) && article.references.some((ref: any) => referenceUrl(ref?.url) || (typeof ref?.text === 'string' && referenceUrl(ref.text.match(/https?:\/\/[^\s|]+/i)?.[0])))
  if (!linkedReference && !referenceUrl(article.sourceUrl || article.doiOrUrl)) return 'برای این خبر حداقل یک منبع با لینک معتبر مقاله یا DOI وارد کنید.'
  return ''
}

// Old records may contain another person's stock portrait. Never use that photo.
export function researchAuthor(article: any, currentUser?: any) {
  const id = article.authorId || article.submittedBy
  if (currentUser?.id && id === currentUser.id) return { name: currentUser.name, avatar: currentUser.avatarUrl || '', title: currentUser.title || '' }
  return { name: article.authorName || article.author || 'نویسنده', avatar: article.authorProfileResolved ? article.authorAvatar || '' : '', title: article.authorTitle || article.authorAffiliation || '' }
}

import { calculateResearchArticleReadTime } from './readTime.ts'

// Resolve at read time, so changing a profile photo updates previous articles too.
// This returns public attribution fields only, never account data or email.
export function withResearchAuthor(article: any, users: any[]) {
  const id = article.authorId || article.submittedBy
  const account = id ? users.find(user => user.id === id) : undefined
  const {submittedByEmail,...publicArticle}=article
  return { ...publicArticle,
    authorName: account?.name || article.authorName || article.author || 'نویسنده',
    authorTitle: account?.title || article.authorTitle || article.authorAffiliation || '',
    authorAvatar: account?.avatarUrl || '', authorAvatarUrl: account?.avatarUrl || '',
    authorProfileResolved: true,
    content: article.content || article.body || '', coverImage: article.coverImage || article.coverUrl || '',
    imageCaption: article.imageCaption || article.coverCaption || '', doiOrUrl: article.doiOrUrl || article.sourceUrl || '',
    readTimeMinutes: calculateResearchArticleReadTime(article),
  }
}

export const RESEARCH_COVER_GUIDE = 'تصویر خبر باید افقی با نسبت ۱۶:۹ باشد؛ آن را در اندازه ۱۶۰۰×۹۰۰ یا ۱۲۸۰×۷۲۰ پیکسل طراحی و دوباره بارگذاری کنید.'
export function validResearchCoverDimensions(width: number, height: number): boolean {
  return Number.isInteger(width) && Number.isInteger(height) && width > height && height > 0 && Math.abs(width * 9 - height * 16) <= 16
}
export function keywordKey(value: string): string {
  return value.normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0670]/g,'').replace(/[\u200c\u200d\s]+/g,' ').trim().toLocaleLowerCase('fa')
}
export function researchKeywords(value: unknown): string[] {
  const raw=Array.isArray(value)?value:typeof value==='string'?value.split(/[,،;؛\n]+/):[]
  const seen=new Set<string>(), result:string[]=[]
  for(const item of raw) {
    if(typeof item!=='string')continue
    const label=item.normalize('NFKC').replace(/^\s*#+/,'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,' ').trim()
    const key=keywordKey(label)
    if(key&&!seen.has(key)){seen.add(key);result.push(label)}
  }
  return result
}
export function researchKeywordError(value: unknown): string {
  const tags=researchKeywords(value)
  if(!tags.length)return 'برای خبر دست‌کم یک کلیدواژه بنویسید؛ مثلاً سرطان، قلب یا پرستاری.'
  if(tags.length>10||tags.some(tag=>tag.length<2||tag.length>50))return '۱ تا ۱۰ کلیدواژه وارد کنید؛ طول هر کلیدواژه باید بین ۲ تا ۵۰ نویسه باشد.'
  return ''
}
export function researchKeywordFacets(articles: any[]): Array<{key:string;label:string;count:number}> {
  const counts=new Map<string,{key:string;label:string;count:number}>()
  for(const article of articles)for(const label of researchKeywords(article.tags)){
    const key=keywordKey(label), existing=counts.get(key)
    if(existing)existing.count++;else counts.set(key,{key,label,count:1})
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'fa'))
}
