import { StrictMode, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Archive, ArrowDownToLine, ArrowLeft, ArrowRight, Box as BoxIcon, Cable, Camera, Database, FileUp, MapPin, PackageOpen, Plus, Pencil, Printer, QrCode, ScanLine, Search, Sparkles, Tags, Tent, X } from 'lucide-react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { categories, download, labelUrl, loadInventory, newItem, parseBackup, readLabel, saveInventory, type Box, type Category, type Inventory as InventoryData } from './inventory'
import '@fontsource/ibm-plex-sans-thai/400.css'
import '@fontsource/ibm-plex-sans-thai/500.css'
import '@fontsource/ibm-plex-sans-thai/600.css'
import '@fontsource/ibm-plex-sans-thai/700.css'
import { Dropdown } from './Dropdown'
import { Contents, ItemDetails, ItemForm } from './Contents'
import { CategoryManager } from './CategoryManager'
import { LanguageContext, savedLanguage, useCopy, type Language, type Message } from './i18n'
import './style.css'

const icons = { Home: Archive, Tech: Cable, Seasonal: Sparkles, Hobbies: Tent, Documents: Archive, Other: BoxIcon }
type Panel = { kind: 'box' | 'edit' | 'label'; id: string } | { kind: 'new'; id?: string } | { kind: 'scan' | 'data' | 'categories' } | { kind: 'item'; id: string; itemId?: string } | { kind: 'item-details'; id: string; itemId: string }

function Modal({ title, close, back, children }: { title: string; close: () => void; back?: () => void; children: ReactNode }) {
  const { t } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} aria-label={title} onCancel={(event) => { event.preventDefault(); close() }}
    onClick={(event) => { if (event.target === event.currentTarget) close() }}>
    <div className="modal-body">
      <div className="modal-heading">{back && <button className="icon-button" aria-label={t('Back to box')} onClick={back}><ArrowLeft size={20} /></button>}<h2>{title}</h2><button className="icon-button" aria-label={t('Close')} onClick={close}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>
}

function BoxForm({ box, options, busy, onSave, onDelete }: {
  box?: Box
  options: { value: string; label: string }[]
  busy: boolean
  onSave: (fields: Omit<Box, 'id'>) => void
  onDelete?: () => void
}) {
  const { t } = useCopy()
  const [category, setCategory] = useState(box?.category ?? 'Other')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    if (!name) {
      const input = event.currentTarget.elements.namedItem('name') as HTMLInputElement
      input.setCustomValidity(t('Enter a box name.'))
      input.reportValidity()
      return
    }
    onSave({ name, location: String(data.get('location')).trim(), category, note: String(data.get('note')).trim(),
      items: box?.items ?? String(data.get('items')).split(/\r?\n/).map((item) => item.trim()).filter(Boolean).map(newItem) })
  }
  return <form className="form" onSubmit={submit}>
    <label>{t('Box name')}<input name="name" required maxLength={100} defaultValue={box?.name} placeholder={t('e.g. Weekend gear')} onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
    <label>{t('Location')}<input name="location" maxLength={160} defaultValue={box?.location} placeholder={t('e.g. Hall closet · Top shelf')} /></label>
    <div className="form-field"><span>{t('Category')}</span><Dropdown label={t('Category')} value={category} options={options} select={setCategory} /></div>
    <label>{t('Box note')}<textarea name="note" rows={2} maxLength={400} defaultValue={box?.note} /></label>
    {!box && <label>{t('Contents')} <span className="muted">{t('One item per line')}</span><textarea name="items" rows={5} placeholder={t('Camping lantern\nPicnic blanket')} /></label>}
    <div className="modal-actions">{onDelete && <button type="button" className="danger" disabled={busy} onClick={onDelete}>{t('Delete box')}</button>}<button className="button primary" type="submit" disabled={busy}>{t('Save box')} <ArrowRight size={17} /></button></div>
  </form>
}

function Scan({ open }: { open: (id: string) => void }) {
  const { t } = useCopy()
  const [error, setError] = useState<Message | null>(null)
  const [active, setActive] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const [serial, setSerial] = useState('')
  const onRead = useRef(open)
  useEffect(() => { onRead.current = open }, [open])
  useEffect(() => {
    if (!active) return
    let stream: MediaStream | undefined
    let frame = 0
    let closed = false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    function scan() {
      const view = video.current
      if (closed || !view || !ctx) return
      if (view.videoWidth && view.readyState >= 2) {
        canvas.width = Math.min(720, view.videoWidth)
        canvas.height = Math.round(view.videoHeight * canvas.width / view.videoWidth)
        ctx.drawImage(view, 0, 0, canvas.width, canvas.height)
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(pixels.data, pixels.width, pixels.height)
        const id = code && readLabel(code.data, false)
        if (id) { onRead.current(id); return }
      }
      frame = requestAnimationFrame(scan)
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
        if (closed || !video.current) { stream.getTracks().forEach((track) => track.stop()); return }
        video.current.srcObject = stream
        await video.current.play()
        frame = requestAnimationFrame(scan)
      } catch {
        if (!closed) { setError('Camera unavailable. Enter the label serial or choose a QR image.'); setActive(false) }
      }
    }
    void start()
    return () => { closed = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((track) => track.stop()) }
  }, [active])
  function lookup(value: string, allowSerial: boolean) {
    const id = readLabel(value, allowSerial)
    if (id) open(id)
    else setError('Enter a valid serial or scan a What is it label.')
  }
  async function scanImage(file: File) {
    try {
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.close()
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      lookup(jsQR(pixels.data, pixels.width, pixels.height)?.data ?? '', false)
    } catch { setError('That image could not be read.') }
  }
  return <div className="form">
    {active && <video className="camera" ref={video} playsInline muted />}
    <div className="flex flex-wrap gap-2">
      <button className="button secondary" onClick={() => { setError(null); setActive(!active) }}><Camera size={17} />{active ? t('Stop camera') : t('Use camera')}</button>
      <label className="button secondary file-button"><FileUp size={17} />{t('Choose QR image')}<input type="file" accept="image/*" aria-label={t('Choose QR image')} onChange={(event) => { const file = event.target.files?.[0]; if (file) void scanImage(file); event.target.value = '' }} /></label>
    </div>
    <form className="form" onSubmit={(event) => { event.preventDefault(); lookup(serial, true) }}>
      <label>{t('Label serial or link')}<input required placeholder={t('e.g. DEMO01')} value={serial} onChange={(event) => setSerial(event.target.value)} /></label>
      <button className="button primary">{t('Open label')} <ArrowRight size={17} /></button>
    </form>
    {error && <p role="alert" className="error">{t(error)}</p>}
  </div>
}

function Label({ box }: { box: Box }) {
  const { t } = useCopy()
  const [qr, setQr] = useState('')
  const [status, setStatus] = useState('')
  const url = labelUrl(box.id)
  useEffect(() => {
    let current = true
    QRCode.toDataURL(url, { width: 600, margin: 4, errorCorrectionLevel: 'M' })
      .then((result) => { if (current) setQr(result) })
      .catch(() => { if (current) setStatus('Could not generate this QR code.') })
    return () => { current = false }
  }, [url])
  return <div className="form">
    <div className="print-label">{qr && <img src={qr} alt={t('QR label') + ' · ' + box.name} />}<strong>{box.name}</strong><code>{box.id}</code></div>
    <p className="muted">{t('This QR opens the box on a browser that has its inventory. Use Inventory backup to transfer it to another device.')}</p>
    <div className="flex flex-wrap gap-2">
      <button className="button secondary" disabled={!qr} onClick={() => download(qr, box.id + '.png')}><ArrowDownToLine size={17} />{t('Download PNG')}</button>
      <button className="button secondary" disabled={!qr} onClick={() => window.print()}><Printer size={17} />{t('Print label')}</button>
      <button className="button secondary" onClick={async () => { try { await navigator.clipboard.writeText(url); setStatus('Link copied.') } catch { setStatus(url) } }}>{t('Copy link')}</button>
    </div>
    {status && <p role="status" className="break-all">{status === 'Link copied.' || status === 'Could not generate this QR code.' ? t(status) : status}</p>}
  </div>
}

function App() {
  const [language, setLanguage] = useState(savedLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    try { localStorage.setItem('what-is-it-language', language) } catch { /* Session preference still applies. */ }
  }, [language])
  return <LanguageContext.Provider value={language}><Inventory setLanguage={setLanguage} /></LanguageContext.Provider>
}

function Inventory({ setLanguage }: { setLanguage: (language: Language) => void }) {
  const { t, lang, count } = useCopy()
  const [inventory, setInventory] = useState<InventoryData | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  useEffect(() => {
    let current = true
    loadInventory().then((data) => { if (current) setInventory(data) })
      .catch(() => { if (current) setLoadFailed(true) })
    return () => { current = false }
  }, [])
  const boxes = inventory?.boxes ?? []
  const custom = inventory?.categories ?? []
  const categoryLabel = (name: string) => categories.some((value) => value === name) ? t(name as Category) : name
  const options = [...categories, ...custom].map((value) => ({ value, label: categoryLabel(value) }))
  const [panel, setPanel] = useState<Panel | null>(() => {
    const id = readLabel(location.href)
    return id ? { kind: 'box', id } : null
  })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function onHash() {
      const id = readLabel(location.href)
      setPanel(id ? { kind: 'box', id } : null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const needles = query.trim().toLocaleLowerCase().split(/\s+/)
  const visible = boxes.filter((box) => (category === 'All' || category === box.category) &&
    needles.every((word) => [box.name, box.location, box.category, categoryLabel(box.category), box.id, box.note, ...box.items.flatMap((item) => [item.name, item.description, item.note, ...Object.values(item.details)])].join(' ').toLocaleLowerCase().includes(word)))
  const routeId = panel && 'id' in panel ? panel.id : readLabel(location.href)
  const selected = boxes.find((box) => box.id === routeId)
  const selectedItem = panel && 'itemId' in panel ? selected?.items.find((item) => item.id === panel.itemId) : undefined
  useEffect(() => { window.scrollTo(0, 0) }, [selected?.id])

  function close() {
    if (saving.current) return
    history.replaceState(null, '', location.pathname + location.search)
    setError('')
    setPanel(null)
  }
  function openBox(id: string) {
    history.replaceState(null, '', labelUrl(id))
    setError('')
    setPanel({ kind: 'box', id })
  }
  async function commit(next: Box[], nextCategories = custom) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    try {
      const data = { boxes: next, categories: nextCategories }
      await saveInventory(data)
      setInventory(data)
      setError('')
      return true
    } catch {
      setError(t('Could not save to this browser. Check available storage and try again.'))
      return false
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function changeCategory(previous: string | null, next: string | null) {
    const renamed = previous ? custom.filter((value) => value !== previous) : custom
    const updated = next ? [...renamed, next] : renamed
    const records = previous ? boxes.map((box) => box.category === previous ? { ...box, category: next ?? 'Other' } : box) : boxes
    if (!await commit(records, updated)) return false
    if (previous === category) setCategory(next ?? '')
    return true
  }

  if (!inventory) return <main className="shell startup" role={loadFailed ? 'alert' : 'status'}>
    {t(loadFailed ? 'Could not load your inventory. Reload to try again.' : 'Loading inventory…')}
  </main>

  return <>
    <header className="top"><div className="shell top-inner">
      <a href="./" className="brand"><span className="brand-icon"><PackageOpen size={21} /></span>What is it?</a>
      <div className="header-actions">
        <button className="icon-button" title={t('Manage categories')} aria-label={t('Manage categories')} onClick={() => { setError(''); setPanel({ kind: 'categories' }) }}><Tags size={19} /></button>
        <div className="languages" role="group" aria-label={t('Language')} data-lang={lang}>
          <button type="button" lang="th" aria-label="ภาษาไทย" aria-pressed={lang === 'th'} onClick={() => setLanguage('th')}>TH</button>
          <button type="button" lang="en" aria-label="English" aria-pressed={lang === 'en'} onClick={() => setLanguage('en')}>EN</button>
        </div>
        <button className="backup" aria-label={t('Inventory backup')} onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}><Database size={16} /> <span>{t('Inventory backup')}</span></button>
      </div>
    </div></header>
    {selected ? <Contents key={selected.id} box={selected} category={categoryLabel(selected.category)} back={close}
      add={() => setPanel({ kind: 'item', id: selected.id })}
      openItem={(item) => setPanel({ kind: 'item-details', id: selected.id, itemId: item.id })}
      editBox={() => setPanel({ kind: 'edit', id: selected.id })}
      label={() => setPanel({ kind: 'label', id: selected.id })} />
      : <main className="shell">
      <section className="hero">
        <div className="hero-copy"><h1>{t('Find what’s in the box')}</h1>
          <p>{t('Label your boxes, save what’s inside, and find it all with a scan.')}</p>
          <div className="hero-actions"><button className="button primary" onClick={() => setPanel({ kind: 'new' })}><Plus size={19} /> {t('Add a box')}</button>
            <button className="button secondary" onClick={() => setPanel({ kind: 'scan' })}><ScanLine size={19} /> {t('Scan a label')}</button></div></div>
        <div className="hero-art" aria-hidden="true"><div className="art-tile"><PackageOpen size={80} strokeWidth={1.25} /><div className="art-qr"><QrCode size={28} /></div></div></div>
      </section>
      <section className="inventory" aria-label={t('Inventory')}>
        <div className="inventory-heading"><h2>{t('Your boxes')}</h2><span aria-live="polite">{count(visible.length, 'box')} <i>·</i> {count(visible.reduce((total, box) => total + box.items.length, 0), 'item')}</span></div>
        <div className="filters">
          <div className="search"><Search size={19} /><input ref={searchInput} type="search" aria-label={t('Search inventory')} placeholder={t('Search boxes, items, or locations…')} value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button className="icon-button" aria-label={t('Clear search')} onClick={() => { setQuery(''); searchInput.current?.focus() }}><X size={17} /></button>}</div>
          <Dropdown label={t('Filter by category')} value={category} options={[{ value: '', label: t('All categories') }, ...options]} select={setCategory} />
        </div>
        {visible.length ? <div className="boxes">{visible.map((box) => {
          const Icon = Object.hasOwn(icons, box.category) ? icons[box.category as Category] : BoxIcon
          return <article key={box.id} className="box-card">
            <div className="card-top"><span className={'tile ' + box.category.toLowerCase()}><Icon size={23} /></span><button className="icon-button qr-button" title={t('QR label')} aria-label={t('QR label') + ' · ' + box.name} onClick={() => setPanel({ kind: 'label', id: box.id })}><QrCode size={19} /></button></div>
            <h3><button onClick={() => openBox(box.id)}>{box.name}</button></h3>
            <p className="location"><MapPin size={15} />{box.location || t('No location added')}</p>
            <div className="card-bottom"><span>{categoryLabel(box.category)}</span><span className="card-count">{count(box.items.length, 'item')} <ArrowRight size={15} /></span></div>
          </article>
        })}</div> : <div className="empty"><BoxIcon size={30} /><h3>{boxes.length ? t('No matching boxes') : t('Your inventory is empty')}</h3><p>{boxes.length ? t('Try another search or category.') : t('Add a box to start labeling your storage.')}</p>{!boxes.length && <button className="button primary" onClick={() => setPanel({ kind: 'new' })}><Plus size={17} />{t('Add a box')}</button>}</div>}
      </section>
    </main>}
    <footer className="shell footer">{t('Inventory is saved in this browser.')}</footer>
    {panel?.kind === 'scan' && <Modal title={t('Scan a label')} close={close}><Scan open={openBox} /></Modal>}
    {panel?.kind === 'data' && <Modal title={t('Inventory backup')} close={close}><div className="form">
      <p>{t('Export your boxes as a JSON file. Import it on another device to use the same QR labels. Boxes with matching serials will use the imported details.')}</p>
      <div className="flex flex-wrap gap-2"><button className="button secondary" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(inventory, null, 2)], { type: 'application/json' }))
        download(url, 'what-is-it-inventory.json')
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }}><ArrowDownToLine size={17} />{t('Export backup')}</button>
      <label className="button secondary file-button"><FileUp size={17} />{t('Import backup')}<input type="file" accept=".json,application/json" aria-label={t('Import backup')} disabled={busy} onChange={async (event) => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (!file || saving.current) return
        setFeedback('')
        setError('')
        try {
          const imported = parseBackup(await file.text())
          const merged = new Map(boxes.map((box) => [box.id, box]))
          imported.boxes.forEach((box) => merged.set(box.id, box))
          if (await commit([...merged.values()], [...new Set([...custom, ...imported.categories])])) setFeedback(t('Inventory imported.'))
        } catch (issue) {
          const message = issue instanceof Error ? issue.message : ''
          if (message === 'Choose an inventory backup in JSON format.' ||
              message === 'This file contains an invalid box or a duplicate label.') {
            setError(t(message))
          } else {
            setError(t('This file is not valid JSON.'))
          }
        }
      }} /></label></div>
      {feedback && <p role="status">{feedback}</p>}{error && <p className="error" role="alert">{error}</p>}
    </div></Modal>}
    {(panel?.kind === 'new' || panel?.kind === 'edit') && <Modal title={selected ? t('Edit box') : t('Add a box')} close={selected ? () => openBox(selected.id) : close} back={selected && (() => openBox(selected.id))}>
      {panel.kind === 'new' && panel.id && <p className="muted mb-4">{t('Associate this label with a new box.')} <strong>{panel.id}</strong></p>}
      <BoxForm box={selected} options={options} busy={busy} onSave={async (fields) => {
        const id = panel.id ?? crypto.randomUUID().toUpperCase()
        const next = selected ? boxes.map((box) => box.id === id ? { id, ...fields } : box) : [...boxes, { id, ...fields }]
        if (await commit(next)) openBox(id)
      }} onDelete={selected && (async () => {
        if (window.confirm(t('Delete this box and its contents from your inventory?')) && await commit(boxes.filter((box) => box.id !== selected.id))) close()
      })} />
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'box' && !selected && <Modal title={t('Label not in this inventory')} close={close}>
      <div className="form"><p>{t('This label is new to this browser. Create a box for it or import a backup.')} <strong>{panel.id}</strong></p>
        <div className="flex flex-wrap gap-2"><button className="button primary" onClick={() => setPanel({ kind: 'new', id: panel.id })}><Plus size={17} />{t('Claim label')}</button>
          <button className="button secondary" onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}>{t('Inventory backup')}</button></div>
      </div>
    </Modal>}
    {panel?.kind === 'categories' && <Modal title={t('Manage categories')} close={close}>
      <CategoryManager custom={custom} busy={busy} save={changeCategory} />
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'item-details' && selected && selectedItem && <Modal title={selectedItem.name} close={() => openBox(selected.id)}>
      <ItemDetails item={selectedItem} edit={() => setPanel({ ...panel, kind: 'item' })} />
    </Modal>}
    {panel?.kind === 'item' && selected && <Modal title={t(panel.itemId ? 'Edit item' : 'Add item')} close={() => {
      if (saving.current) return
      if (selectedItem) {
        setError('')
        setPanel({ kind: 'item-details', id: selected.id, itemId: selectedItem.id })
      } else openBox(selected.id)
    }}>
      <ItemForm item={selectedItem} busy={busy} save={async (item) => {
        const items = panel.itemId ? selected.items.map((entry) => entry.id === item.id ? item : entry) : [...selected.items, item]
        if (await commit(boxes.map((box) => box.id === selected.id ? { ...box, items } : box))) {
          setPanel({ kind: 'item-details', id: selected.id, itemId: item.id })
        }
      }} remove={panel.itemId ? async () => {
        if (!window.confirm(t('Delete this item?'))) return
        const items = selected.items.filter((item) => item.id !== panel.itemId)
        if (await commit(boxes.map((box) => box.id === selected.id ? { ...box, items } : box))) openBox(selected.id)
      } : undefined} />
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'label' && selected && <Modal title={t('QR label')} close={() => openBox(selected.id)} back={() => openBox(selected.id)}><Label box={selected} /></Modal>}
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
