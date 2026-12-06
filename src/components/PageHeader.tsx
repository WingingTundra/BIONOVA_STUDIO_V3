import {AcademicIdentity} from './AcademicIdentity'
import {siteSectionNumber, siteCopy} from '@/lib/sitePresentation'
import { useLocation } from 'react-router-dom'

type Props = {
  no: string
  title: string
  titleEn: string
  description: string
}

/** سربرگ مشترک صفحات داخلی */
export function PageHeader({ no, title, titleEn, description }: Props) {
  const {pathname}=useLocation()
  const sectionNumber=siteSectionNumber(pathname,no)
  return (
    <section className="academic-page-header border-b">
      <div className="container-x relative py-12 md:py-20">
        <div className="academic-header-body flex items-stretch gap-5 md:gap-7">
          <div className="academic-header-rule w-1 shrink-0 bg-primary" />
          <div className="max-w-2xl">
            <p className="font-latin mb-3 flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.25em] text-primary">
              <span data-section-number>{sectionNumber}</span>
              <span className="h-px w-8 bg-primary/40" />
              <span>{titleEn}</span>
            </p>
            <h1 className="text-3xl font-extrabold leading-relaxed text-navy dark:text-white md:text-5xl">{title}</h1>
            <p className="mt-5 text-sm leading-8 text-muted-foreground md:text-base">{siteCopy(description)}</p>
          </div>
        </div>
        <AcademicIdentity/>
        <div className="academic-header-foot"><span dir="ltr">BIONOVA · LEARN / RESEARCH / DISCOVER</span><span>آموزش و پژوهش علوم پزشکی</span></div>
      </div>
    </section>
  )
}
