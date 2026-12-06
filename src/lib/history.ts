export type HistoryItem = {
  id: string
  title: string
  category: 'course' | 'event' | 'podcast' | 'note' | 'research'
  url: string
  viewedAt: string
}

const HISTORY_KEY = 'bionova_browsing_history_v1'

export const getBrowsingHistory = (): HistoryItem[] => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    return raw ? (JSON.parse(raw) as HistoryItem[]) : []
  } catch {
    return []
  }
}

export const recordBrowsingHistory = (item: Omit<HistoryItem, 'viewedAt'>) => {
  try {
    const history = getBrowsingHistory().filter((h) => h.id !== item.id)
    const updated = [
      {
        ...item,
        viewedAt: new Date().toISOString(),
      },
      ...history,
    ].slice(0, 10) // Keep last 10 visited items
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
  } catch {
    // Ignore storage issues
  }
}

export const clearBrowsingHistory = () => {
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch {
    // Ignore
  }
}
