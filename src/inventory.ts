export const categories = ['Home', 'Tech', 'Seasonal', 'Hobbies', 'Documents', 'Other'] as const
export type Category = typeof categories[number]
export const itemTypes = ['General', 'Equipment', 'Document', 'Consumable'] as const
export type ItemType = typeof itemTypes[number]
export const typeFields = {
  General: [],
  Equipment: ['Model', 'Serial number'],
  Document: ['Document year', 'Reference number'],
  Consumable: ['Expiry date', 'Lot number'],
} as const
export type DetailKey = typeof typeFields[ItemType][number]

export type Item = {
  id: string
  name: string
  quantity: number
  unit: string
  description: string
  note: string
  photo: string
  type: ItemType
  details: Partial<Record<DetailKey, string>>
}
export type Box = { id: string; name: string; location: string; category: string; note: string; items: Item[] }
export type Inventory = { boxes: Box[]; categories: string[]; revision?: string }
const storageKey = 'what-is-it-inventory-v1'
const invalid = 'This file contains an invalid box or a duplicate label.'

export function newItem(name = ''): Item {
  return { id: crypto.randomUUID(), name, quantity: 1, unit: '', description: '', note: '', photo: '', type: 'General', details: {} }
}


export function validSerial(id: string) {
  return /^[A-Z0-9-]{3,40}$/.test(id)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function validCategory(value: unknown): value is string {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= 40
}

function isItemType(value: unknown): value is ItemType {
  return itemTypes.some((type) => type === value)
}

function parseItem(value: unknown, index: number): Item {
  if (typeof value === 'string' && value.trim()) return { ...newItem(value), id: 'legacy-' + index }
  if (!record(value) || typeof value.id !== 'string' || !value.id ||
      typeof value.name !== 'string' || !value.name.trim() ||
      typeof value.quantity !== 'number' || !Number.isFinite(value.quantity) || value.quantity <= 0 ||
      typeof value.unit !== 'string' || typeof value.note !== 'string' ||
      (value.description !== undefined && typeof value.description !== 'string') ||
      typeof value.photo !== 'string' || (value.photo && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value.photo)) ||
      !isItemType(value.type) || !record(value.details)) throw new Error(invalid)
  const details: Item['details'] = {}
  for (const key of typeFields[value.type]) {
    const field = value.details[key]
    if (typeof field === 'string' && field) details[key] = field
  }
  return { id: value.id, name: value.name, quantity: value.quantity, unit: value.unit, description: value.description ?? '', note: value.note,
    photo: value.photo, type: value.type, details }
}

export function parseBackup(raw: string): Inventory {
  const data: unknown = JSON.parse(raw)
  const source: unknown = Array.isArray(data) ? data : record(data) ? data.boxes : null
  if (!Array.isArray(source)) throw new Error('Choose an inventory backup in JSON format.')
  const savedCategories = !Array.isArray(data) && record(data) ? data.categories : []
  if (!Array.isArray(savedCategories) || !savedCategories.every(validCategory)) throw new Error(invalid)
  const seen = new Set<string>()
  const boxes = source.map((box): Box => {
    if (!record(box) || typeof box.id !== 'string' || !validSerial(box.id) || seen.has(box.id) ||
        typeof box.name !== 'string' || !box.name.trim() || typeof box.location !== 'string' ||
        !validCategory(box.category) || !Array.isArray(box.items) ||
        (box.note !== undefined && typeof box.note !== 'string')) throw new Error(invalid)
    seen.add(box.id)
    const items = box.items.map(parseItem)
    if (new Set(items.map((item) => item.id)).size !== items.length) throw new Error(invalid)
    return { id: box.id, name: box.name, location: box.location, category: box.category, note: box.note ?? '', items }
  })
  const custom = [...new Set([...savedCategories, ...boxes.map((box) => box.category)])]
    .filter((name) => !categories.some((category) => category === name))
  return { boxes, categories: custom, revision: record(data) && typeof data.revision === 'string' ? data.revision : '' }
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('what-is-it', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('inventory')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Inventory database is blocked'))
  })
}

export async function loadInventory(): Promise<Inventory> {
  const db = await database()
  try {
    const raw = await new Promise<string | undefined>((resolve, reject) => {
      const request = db.transaction('inventory').objectStore('inventory').get('current')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return parseBackup(raw ?? localStorage.getItem(storageKey) ?? JSON.stringify({ boxes: [], categories: [] }))
  } finally { db.close() }
}

export async function saveInventory(inventory: Inventory): Promise<string> {
  const db = await database()
  const revision = crypto.randomUUID()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('inventory', 'readwrite')
      const store = transaction.objectStore('inventory')
      let conflict = false
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(new Error(conflict ? 'Inventory changed in another tab. Reload before saving.' : 'Could not save inventory'))
      const request = store.get('current')
      request.onsuccess = () => {
        const currentRevision = request.result ? parseBackup(request.result).revision ?? '' : ''
        if (currentRevision !== (inventory.revision ?? '')) {
          conflict = true
          transaction.abort()
          return
        }
        store.put(JSON.stringify({ ...inventory, revision }), 'current')
      }
    })
    return revision
  } finally { db.close() }
}

export async function compressPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 900 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', .78)
  } finally { image.close() }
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
