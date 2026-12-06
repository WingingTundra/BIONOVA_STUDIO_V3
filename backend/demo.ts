export const demoCollections = ['apiKeys','elevationCodes','users','orders','attendance','certificates','tickets','eventQuestions','adminChat','dispatchedMessages','contactMessages','researchArticles','news','podcasts','notes','reviews','abandonedCheckouts','notifications','telegramLeads','questions','departmentResources','courses','discountCodes']
export function clearDemoData(db: any) {
 const ids = new Set((db.users || []).filter((u: any) => u.isDemo).map((u: any) => u.id))
 for (const key of demoCollections) if (Array.isArray(db[key])) db[key] = db[key].filter((item: any) => !item.isDemo)
 db.adminAllowlist = (db.adminAllowlist || []).filter((item: any) => !item.isDemo)
 db.sessions = (db.sessions || []).filter((item: any) => !ids.has(item.userId))
 db.demoSeedVersion = 1 // Never automatically restore deleted samples.
}
