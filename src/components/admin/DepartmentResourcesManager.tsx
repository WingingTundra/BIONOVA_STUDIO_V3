import {ResourceBlockEditor} from '@/components/admin/ResourceBlockEditor'
import {AssetUpload} from '@/components/AssetUpload'
import { questionDepartments, getDepartmentLabel } from '@/lib/questionBank'
import { calculateDepartmentResourceReadTime } from '@/lib/readTime'
import { apiFetch } from '@/lib/api'
import { useEffect, useState } from 'react'
import {
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
  Heart,
  Save,
  Search,
  ExternalLink,
  ChevronDown
} from 'lucide-react'
import { useContent } from '@/context/ContentContext'
import {
  NURSING_BODY_SYSTEMS,
  MEDICINE_SPECIALTIES,
  RESOURCE_TYPES,
  type DepartmentResource,
  type DepartmentId,
  type ResourceType,
  type IntendedAudience,
  type PublicationStatus
} from '@/lib/departmentResources'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { confirmAction } from '@/components/ui/ConfirmDialog'

export function DepartmentResourcesManager() {
  const { content, saveDepartmentResources } = useContent()
  const resources = content.departmentResources || []
  const [, setTaxTick] = useState(0)
  useEffect(() => {
    const onTax = () => setTaxTick((v) => v + 1)
    window.addEventListener('question-taxonomy', onTax)
    return () => window.removeEventListener('question-taxonomy', onTax)
  }, [])
  const dynamicDepartments = questionDepartments.filter((d) => !d.archived)

  // Filter state
  const [filterAudience, setFilterAudience] = useState<'all' | 'professional' | 'patient'>('all')
  const [filterDept, setFilterDept] = useState<string>('all')
  const [filterSystem, setFilterSystem] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Editor modal state
  const [isEditing, setIsEditing] = useState(false)
  const [editingResource, setEditingResource] = useState<Partial<DepartmentResource>>({
    title: '',
    subtitle: '',
    slug: '',
    summary: '',
    department: 'nursing',
    bodySystem: 'cardiovascular',
    resourceType: 'disease_education',
    intendedAudience: 'professional',
    publicationStatus: 'published',
    reviewStatus: 'reviewed',
    primarySource: 'Brunner & Suddarth 15th ed',
    reviewer: 'هیئت بورد بالینی بایونوا',
    readTimeMinutes: 6,
    sections: [
      {
        id: 'sec-1',
        title: 'مقدمه و پاتوفیزیولوژی',
        content: '',
        keyPoints: []
      }
    ],
    references: [
      {
        text: 'Brunner & Suddarth\'s Textbook of Medical-Surgical Nursing, 15th Edition'
      }
    ],
    tags: []
  })

  // Open editor for new resource
  const handleNew = () => {
    setEditingResource({
      id: `res-${Date.now()}`,
      title: '',
      subtitle: '',
      slug: '',
      summary: '',
      department: 'nursing',
      bodySystem: 'cardiovascular',
      resourceType: 'disease_education',
      intendedAudience: 'professional',
      publicationStatus: 'published',
      reviewStatus: 'reviewed',
      primarySource: 'Brunner & Suddarth 15th ed',
      reviewer: 'هیئت بورد بالینی بایونوا',
      readTimeMinutes: 5,
      sections: [
        {
          id: `sec-${Date.now()}-1`,
          title: 'پاتوفیزیولوژی و تظاهرات بالینی',
          content: '',
          keyPoints: ['نکته اول']
        }
      ],
      references: [
        {
          text: 'Brunner & Suddarth\'s Textbook of Medical-Surgical Nursing, 15th ed.'
        }
      ],
      tags: ['پرستاری', 'قلب و عروق']
    })
    setIsEditing(true)
  }

  // Open editor for existing
  const handleEdit = (res: DepartmentResource) => {
    setEditingResource(JSON.parse(JSON.stringify(res)))
    setIsEditing(true)
  }

  // Save resource to state and server
  const handleSave = async () => {
    if (!editingResource.title?.trim()) {
      toast.error('عنوان منبع آموزشی الزامی است.')
      return
    }

    const now = new Date().toISOString()
    const autoSlug =
      editingResource.slug?.trim() ||
      editingResource.title.trim().toLowerCase().replace(/[\s\W-]+/g, '-')

    const finalItem: DepartmentResource = {
      id: editingResource.id || `res-${Date.now()}`,
      slug: autoSlug,
      title: editingResource.title.trim(),
      subtitle: editingResource.subtitle?.trim() || '',
      summary: editingResource.summary?.trim() || '',
      department: (editingResource.department as DepartmentId) || 'nursing',
      bodySystem: editingResource.bodySystem || 'cardiovascular',
      resourceType: (editingResource.resourceType as ResourceType) || 'disease_education',
      intendedAudience: (editingResource.intendedAudience as IntendedAudience) || 'professional',
      publicationStatus: (editingResource.publicationStatus as PublicationStatus) || 'published',
      reviewStatus: editingResource.reviewStatus || 'reviewed',
      primarySource: editingResource.primarySource || '',
      reviewer: editingResource.reviewer || '',
      readTimeMinutes: calculateDepartmentResourceReadTime(editingResource),
      sections: editingResource.sections || [],
      references: editingResource.references || [],
      tags: editingResource.tags || [],
      departments: editingResource.departments || [String(editingResource.department||'nursing')],
      attachments: editingResource.attachments || [],
      createdAt: editingResource.createdAt || now,
      updatedAt: now
    }

    // Update list
    const existingIndex = resources.findIndex((r) => r.id === finalItem.id)
    let updatedList: DepartmentResource[]
    if (existingIndex >= 0) {
      updatedList = [...resources]
      updatedList[existingIndex] = finalItem
    } else {
      updatedList = [finalItem, ...resources]
    }

    if (await saveDepartmentResources(updatedList)) {
      toast.success('منبع آموزشی در سرور ذخیره شد.')
      setIsEditing(false)
    }
  }

  const handleDelete = async (id: string, title: string) => {
    if (!(await confirmAction(`آیا منبع «${title}» حذف شود؟`, { title: 'حذف منبع آموزشی', confirmLabel: 'بله، حذف شود' }))) return
    if (await saveDepartmentResources(resources.filter(item => item.id !== id))) toast.success('منبع حذف شد.')
  }

  // Filtered list
  const filtered = resources.filter((r) => {
    const matchAudience = filterAudience === 'all' || r.intendedAudience === filterAudience
    const matchDept = filterDept === 'all' || r.department === filterDept
    const matchSystem = filterSystem === 'all' || r.bodySystem === filterSystem
    const matchSearch =
      !searchQuery.trim() ||
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.summary.toLowerCase().includes(searchQuery.toLowerCase())

    return matchAudience && matchDept && matchSystem && matchSearch
  })

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-navy flex items-center gap-2 dark:text-white">
            <BookOpen className="h-5 w-5 text-primary" />
            مدیریت منابع آموزشی دپارتمان‌ها و آموزش بیمار
          </h2>
          <p className="text-xs text-muted-foreground mt-1 dark:text-slate-400">
            ایجاد، ویرایش و انتشار راهنماهای بالینی کادر درمان (۱۲ دستگاه برونر) و راهنماهای آموزش به بیمار.
          </p>
        </div>
        <Button onClick={handleNew} className="gap-2 font-bold text-xs">
          <Plus className="h-4 w-4" />
          افزودن منبع آموزشی جدید
        </Button>
      </div>

      {/* Filter controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1 dark:text-slate-300">شاخه مخاطب:</label>
          <select
            value={filterAudience}
            onChange={(e) => setFilterAudience(e.target.value as any)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
          >
            <option value="all">همه مخاطبان</option>
            <option value="professional">کادر درمان (Professional)</option>
            <option value="patient">بیمار و خانواده (Patient)</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1 dark:text-slate-300">دپارتمان:</label>
          <select
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
          >
            <option value="all">همه دپارتمان‌ها</option>
            {dynamicDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1 dark:text-slate-300">دستگاه فیزیولوژیک:</label>
          <select
            value={filterSystem}
            onChange={(e) => setFilterSystem(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
          >
            <option value="all">همه دستگاه‌ها</option>
            {NURSING_BODY_SYSTEMS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameFa}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1 dark:text-slate-300">جستجو:</label>
          <div className="relative">
            <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="جستجو در عنوان یا خلاصه..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-2 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        </div>
      </div>

      {/* Resources Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300">
              <tr>
                <th className="p-3">عنوان و اسلاگ</th>
                <th className="p-3">مخاطب</th>
                <th className="p-3">دپارتمان / دستگاه</th>
                <th className="p-3">نوع منبع</th>
                <th className="p-3">وضعیت</th>
                <th className="p-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground dark:text-slate-400">
                    هیچ منبع آموزشی با فیلترهای انتخابی یافت نشد.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition">
                    <td className="p-3">
                      <p className="font-bold text-navy line-clamp-1 dark:text-white">{res.title}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{res.slug}</p>
                    </td>
                    <td className="p-3">
                      {res.intendedAudience === 'patient' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <Heart className="h-3 w-3" /> بیمار و خانواده
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          <GraduationCap className="h-3 w-3" /> کادر درمان
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {getDepartmentLabel(res.department)}
                      </span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-600 dark:text-slate-400">{res.bodySystem}</span>
                    </td>
                    <td className="p-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {res.resourceType}
                      </span>
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          res.publicationStatus === 'published'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                        }`}
                      >
                        {res.publicationStatus === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(res)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition"
                          title="ویرایش"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(res.id, res.title)}
                          className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal / Drawer */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5 border border-slate-200 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b pb-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-navy flex items-center gap-2 dark:text-white">
                <Edit2 className="h-4 w-4 text-primary" />
                {editingResource.id ? 'ویرایش منبع آموزشی' : 'افزودن منبع جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-xs text-slate-400 hover:text-navy dark:hover:text-white transition"
              >
                بستن (✕)
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">عنوان کامل:</label>
                <Input
                  value={editingResource.title || ''}
                  onChange={(e) => setEditingResource({ ...editingResource, title: e.target.value })}
                  placeholder="مثال: کوآرکتاسیون آئورت؛ پاتوفیزیولوژی و مراقبت‌های پرستاری"
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">نامک (Slug):</label>
                <Input
                  value={editingResource.slug || ''}
                  onChange={(e) => setEditingResource({ ...editingResource, slug: e.target.value })}
                  placeholder="aortic-coarctation"
                  className="text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">شاخه مخاطب:</label>
                <select
                  value={editingResource.intendedAudience || 'professional'}
                  onChange={(e) =>
                    setEditingResource({
                      ...editingResource,
                      intendedAudience: e.target.value as IntendedAudience
                    })
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
                >
                  <option value="professional">کادر درمان و دانشجویان تخصصی</option>
                  <option value="patient">آموزش به بیمار و خانواده</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">دپارتمان:</label>
                <select
                  value={editingResource.department || 'nursing'}
                  onChange={(e) =>
                    setEditingResource({
                      ...editingResource,
                      department: e.target.value as DepartmentId
                    })
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
                >
                  {dynamicDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">دستگاه فیزیولوژیک:</label>
                <select
                  value={editingResource.bodySystem || 'cardiovascular'}
                  onChange={(e) => setEditingResource({ ...editingResource, bodySystem: e.target.value })}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
                >
                  {NURSING_BODY_SYSTEMS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameFa} ({s.nameEn})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">نوع منبع:</label>
                <select
                  value={editingResource.resourceType || 'disease_education'}
                  onChange={(e) =>
                    setEditingResource({
                      ...editingResource,
                      resourceType: e.target.value as ResourceType
                    })
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-navy focus:outline-hidden dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.labelFa}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">مرجع اصلی / منبع درسی:</label>
                <Input
                  value={editingResource.primarySource || ''}
                  onChange={(e) => setEditingResource({ ...editingResource, primarySource: e.target.value })}
                  placeholder="Brunner & Suddarth 15th ed, Ch. 26"
                  className="text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 block mb-1 dark:text-slate-300">چکیده / خلاصه اجرایی:</label>
                <Textarea
                  value={editingResource.summary || ''}
                  onChange={(e) => setEditingResource({ ...editingResource, summary: e.target.value })}
                  rows={3}
                  className="text-xs"
                  placeholder="خلاصه‌ای از مهم‌ترین نکات بالینی..."
                />
              </div>
            </div>

            {/* Sections Editor */}
            <div className="border-t pt-4 space-y-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-navy dark:text-white">سرفصل‌ها و محتوای بخش‌ها (Sections):</h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const currentSecs = editingResource.sections || []
                    setEditingResource({
                      ...editingResource,
                      sections: [
                        ...currentSecs,
                        {
                          id: `sec-${Date.now()}`,
                          title: `سرفصل ${currentSecs.length + 1}`,
                          content: '',
                          keyPoints: []
                        }
                      ]
                    })
                  }}
                  className="text-xs gap-1"
                >
                  <Plus className="h-3 w-3" /> افزودن سرفصل
                </Button>
              </div>

              {(editingResource.sections || []).map((sec, sIdx) => (
                <div key={sec.id} className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-2 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">بخش {sIdx + 1}:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = (editingResource.sections || []).filter((_, i) => i !== sIdx)
                        setEditingResource({ ...editingResource, sections: updated })
                      }}
                      className="text-xs text-red-500 hover:underline dark:text-rose-400"
                    >
                      حذف بخش
                    </button>
                  </div>
                  <Input
                    value={sec.title}
                    onChange={(e) => {
                      const updated = [...(editingResource.sections || [])]
                      updated[sIdx].title = e.target.value
                      setEditingResource({ ...editingResource, sections: updated })
                    }}
                    placeholder="عنوان سرفصل"
                    className="text-xs"
                  />
                  <Textarea
                    value={sec.content}
                    onChange={(e) => {
                      const updated = [...(editingResource.sections || [])]
                      updated[sIdx].content = e.target.value
                      setEditingResource({ ...editingResource, sections: updated })
                    }}
                    rows={4}
                    placeholder="متن کامل این سرفصل..."
                    className="text-xs"
                  /><ResourceBlockEditor section={sec} onChange={blocks=>{const updated=[...(editingResource.sections||[])];updated[sIdx]={...updated[sIdx],blocks};setEditingResource({...editingResource,sections:updated})}}/>
                </div>
              ))}
            </div>

<div className="space-y-3 border rounded-xl p-4"><label className="block text-xs">برچسب‌های آموزش (با ویرگول جدا کنید)<input key={editingResource.id} defaultValue={(editingResource.tags||[]).join('، ')} onBlur={e=>setEditingResource({...editingResource,tags:e.target.value.split(/[,،]/).map(t=>t.trim()).filter(Boolean)})} className="w-full rounded border p-2 bg-transparent"/></label><p className="font-bold">رشته‌های مشترک این آموزش</p>{questionDepartments.map(d=><label key={d.id} className="inline-flex gap-2 mx-2 text-xs"><input type="checkbox" checked={(editingResource.departments||[String(editingResource.department||'')]).includes(d.id)} onChange={e=>setEditingResource({...editingResource,departments:e.target.checked?[...(editingResource.departments||[String(editingResource.department||'')]),d.id]:(editingResource.departments||[String(editingResource.department||'')]).filter(id=>id!==d.id)})}/>{d.label}</label>)}<p>تصویر، نقشه ذهنی یا فایل آموزشی</p><AssetUpload accept=".png,.jpg,.jpeg,.webp,.pdf" onUploaded={f=>setEditingResource({...editingResource,attachments:[...(editingResource.attachments||[]),{id:crypto.randomUUID(),title:f.fileName,fileUrl:f.url,image:/\.(png|jpe?g|webp)$/i.test(f.url)}]})}/>{editingResource.attachments?.map(a=><div key={a.id}><input aria-label="عنوان پیوست" value={a.title} onChange={e=>setEditingResource({...editingResource,attachments:editingResource.attachments?.map(v=>v.id===a.id?{...v,title:e.target.value}:v)})}/><button type="button" onClick={()=>setEditingResource({...editingResource,attachments:editingResource.attachments?.filter(v=>v.id!==a.id)})}>برداشتن</button></div>)}</div>
            {/* Modal actions */}
            <div className="border-t pt-4 flex flex-wrap items-center justify-between gap-2 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                زمان تخمینی مطالعه بر اساس تعداد کلمات: <strong>{calculateDepartmentResourceReadTime(editingResource).toLocaleString('fa-IR')} دقیقه</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setIsEditing(false)} className="text-xs">
                  انصراف
                </Button>
                <Button onClick={handleSave} className="gap-2 text-xs font-bold">
                  <Save className="h-4 w-4" /> ذخیره منبع آموزشی
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
