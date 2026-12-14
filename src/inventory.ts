export const categories = ['Home', 'Tech', 'Seasonal', 'Hobbies', 'Documents', 'Other'] as const
export type Category = typeof categories[number]
export type Box = { id: string; name: string; location: string; category: Category; items: string[] }
const storageKey = 'what-is-it-inventory-v1'

export const examples: Box[] = [
  { id: 'DEMO01', name: 'Weekend gear', location: 'Hall closet · Top shelf', category: 'Hobbies', items: ['Camping lantern', 'Picnic blanket', 'Travel mugs', 'Rain ponchos'] },
  { id: 'DEMO02', name: 'Cables & chargers', location: 'Home office · Bottom drawer', category: 'Tech', items: ['USB-C cables', 'Power adapters', 'HDMI cable'] },
  { id: 'DEMO03', name: 'Holiday decor', location: 'Storage room · Shelf 2', category: 'Seasonal', items: ['String lights', 'Ornaments', 'Gift wrap', 'Ribbon', 'Gift tags'] },
]

export function validSerial(id: string) {
  return /^[A-Z0-9-]{3,40}$/.test(id)
}

export function parseBackup(raw: string): Box[] {
  const data: unknown = JSON.parse(raw)
  if (!Array.isArray(data)) throw new Error('Choose an inventory backup in JSON format.')
  const seen = new Set<string>()
  return data.map((box) => {
    if (!box || typeof box.id !== 'string' || !validSerial(box.id) || seen.has(box.id) ||
        typeof box.name !== 'string' || !box.name.trim() || typeof box.location !== 'string' ||
        !categories.includes(box.category) || !Array.isArray(box.items) ||
        !box.items.every((item: unknown) => typeof item === 'string' && item.trim())) {
      throw new Error('This file contains an invalid box or a duplicate label.')
    }
    seen.add(box.id)
    return { id: box.id, name: box.name, location: box.location, category: box.category, items: box.items }
  })
}

export function loadBoxes(): Box[] {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw === null ? examples : parseBackup(raw)
  } catch {
    return examples
  }
}

export function saveBoxes(boxes: Box[]) {
  localStorage.setItem(storageKey, JSON.stringify(boxes))
}

export function labelUrl(id: string) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = 'box=' + encodeURIComponent(id)
  return url.toString()
}

export function readLabel(raw: string, allowSerial = true) {
  const value = raw.trim()
  if (allowSerial && validSerial(value.toUpperCase())) return value.toUpperCase()
  try {
    const hash = new URL(value, window.location.href).hash
    const id = new URLSearchParams(hash.slice(1)).get('box')
    return id && validSerial(id) ? id : null
  } catch {
    return null
  }
}

export function download(url: string, filename: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}
