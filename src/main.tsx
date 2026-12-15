import { StrictMode, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Archive, ArrowDownToLine, ArrowLeft, ArrowRight, Box as BoxIcon, Cable, Camera, Copy, Database, FileUp, LayoutGrid, List, MapPin, MoveRight, Package, PackageOpen, Plus, Pencil, Printer, QrCode, ScanLine, Sparkles, Tags, Tent, X } from 'lucide-react'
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
import { CatalogCard, CatalogToolbar, EmptyState, PageHeading } from './ui'
import { LanguageContext, savedLanguage, useCopy, type Language, type Message } from './i18n'
import './style.css'

const icons = { Home: Archive, Tech: Cable, Seasonal: Sparkles, Hobbies: Tent, Documents: Archive, Other: BoxIcon }
type Panel = { kind: 'move'; id: string; itemId: string } | { kind: 'box' | 'edit' | 'label'; id: string } | { kind: 'new'; id?: string } | { kind: 'scan' | 'data' | 'categories' | 'choose-box' } | { kind: 'bulk'; id: string } | { kind: 'item'; id: string; itemId?: string } | { kind: 'item-details'; id: string; itemId: string }

function Modal({ title, close, back, protect = false, children }: { title: string; close: () => void; back?: () => void; protect?: boolean; children: ReactNode }) {
  const { t } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)
  const dirty = useRef(false)
  function requestClose() {
    if (dirty.current && !window.confirm(t('Unsaved changes will be lost. Continue?'))) return
    close()
  }
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!protect || !dirty.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [protect])
  return <dialog ref={dialog} aria-label={title} onCancel={(event) => { event.preventDefault(); requestClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) requestClose() }}>
    <div className="modal-body" onInput={() => { if (protect) dirty.current = true }} onClickCapture={(event) => {
      if (protect && (event.target as Element).closest('[data-dirty]')) dirty.current = true
    }}>
      <div className="modal-heading">{back && <button className="icon-button" aria-label={t('Back to box')} onClick={() => { if (!dirty.current || window.confirm(t('Unsaved changes will be lost. Continue?'))) back() }}><ArrowLeft size={20} /></button>}<h2>{title}</h2><button className="icon-button" aria-label={t('Close')} onClick={requestClose}><X size={20} /></button></div>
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
  const [view, setView] = useState<'boxes' | 'items'>('boxes')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [sort, setSort] = useState('recent')
  const [locationFilter, setLocationFilter] = useState('')
  const [pendingImport, setPendingImport] = useState<InventoryData | null>(null)
  const [undo, setUndo] = useState<InventoryData | null>(null)
  const [destination, setDestination] = useState('')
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
  useEffect(() => {
    function onHash() {
      const id = readLabel(location.href)
      setPanel(id ? { kind: 'box', id } : null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const needles = query.trim().toLocaleLowerCase().split(/\s+/)
  const visible = boxes.filter((box) => (!category || category === box.category) && (!locationFilter || box.location === locationFilter) &&
    needles.every((word) => [box.name, box.location, box.category, categoryLabel(box.category), box.id, box.note, ...box.items.flatMap((item) => [item.name, item.description, item.note, ...Object.values(item.details)])].join(' ').toLocaleLowerCase().includes(word))).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, lang) : sort === 'count' ? b.items.length - a.items.length : boxes.indexOf(b) - boxes.indexOf(a))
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
    if (saving.current) return
    history.replaceState(null, '', labelUrl(id))
    setError('')
    setPanel({ kind: 'box', id })
  }
  async function commit(next: Box[], nextCategories = custom) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    try {
      const data = { boxes: next, categories: nextCategories, revision: inventory?.revision ?? '' }
      data.revision = await saveInventory(data)
      setUndo(inventory)
      setInventory(data)
      setFeedback(t('Changes saved'))
      setError('')
      return true
    } catch (issue) {
      setError(issue instanceof Error && issue.message === 'Inventory changed in another tab. Reload before saving.'
        ? t('Inventory changed in another tab. Reload before saving.')
        : t('Could not save to this browser. Check available storage and try again.'))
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

  function navigate(next: 'boxes' | 'items') {
    if (saving.current) return
    close()
    setView(next)
    setQuery('')
    setCategory('')
    setLocationFilter('')
  }
  const locations = [...new Set(boxes.map((box) => box.location).filter(Boolean))]
  const allItems = boxes.filter((box) => (!category || box.category === category) && (!locationFilter || box.location === locationFilter))
    .flatMap((box) => box.items.map((item) => ({ box, item }))).reverse()
    .filter(({ box, item }) => needles.every((word) => [item.name, item.description, item.note, item.type, ...Object.values(item.details), box.name, box.location]
      .join(' ').toLocaleLowerCase().includes(word)))
    .sort((a, b) => sort === 'name' ? a.item.name.localeCompare(b.item.name, lang) : sort === 'count' ? b.item.quantity - a.item.quantity : 0)

  if (!inventory) return <main className="shell startup" role={loadFailed ? 'alert' : 'status'}>
    {t(loadFailed ? 'Could not load your inventory. Reload to try again.' : 'Loading inventory…')}
    {loadFailed && <button className="button secondary" onClick={() => window.location.reload()}>{t('Reload')}</button>}
  </main>

  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate('boxes')}><span className="brand-icon"><PackageOpen size={21} /></span>What is it?</button>
      <span className="nav-label">{t('My storage')}</span>
      <nav aria-label={t('My storage')}>
        <button aria-current={view === 'boxes' ? 'page' : undefined} onClick={() => navigate('boxes')}><Archive size={19} />{t('Boxes')}<span>{boxes.length}</span></button>
        <button aria-current={view === 'items' ? 'page' : undefined} onClick={() => navigate('items')}><Package size={19} />{t('All items')}<span>{boxes.reduce((n, box) => n + box.items.length, 0)}</span></button>
        <button onClick={() => { setError(''); setPanel({ kind: 'categories' }) }}><Tags size={19} />{t('Manage categories')}</button>
        <button onClick={() => { setPendingImport(null); setPanel({ kind: 'data' }) }}><Database size={19} />{t('Inventory backup')}</button>
      </nav>
      <button className="button primary sidebar-scan" onClick={() => setPanel({ kind: 'scan' })}><ScanLine size={18} />{t('Scan a label')}</button>
      <div className="sidebar-note"><span className="status-dot" />{t('Local inventory')}<p>{t('Back up to use your inventory on another device.')}</p></div>
    </aside>
    <div className="app-workspace">
    <header className="top"><div className="shell top-inner">
      <button className="mobile-brand brand" onClick={() => navigate('boxes')}><span className="brand-icon"><PackageOpen size={21} /></span>What is it?</button>
      <span className="desktop-context">{t('My storage')}<span>/</span>{selected?.name ?? t(view === 'items' ? 'All items' : 'Boxes')}</span>
      <div className="header-actions">
        <button className="backup" title={t('Manage categories')} aria-label={t('Manage categories')} onClick={() => { setError(''); setPanel({ kind: 'categories' }) }}><Tags size={16} /><span>{t('Manage categories')}</span></button>
        <div className="languages" role="group" aria-label={t('Language')} data-lang={lang}>
          <button type="button" lang="th" aria-label="ภาษาไทย" aria-pressed={lang === 'th'} onClick={() => setLanguage('th')}>TH</button>
          <button type="button" lang="en" aria-label="English" aria-pressed={lang === 'en'} onClick={() => setLanguage('en')}>EN</button>
        </div>
        <button className="backup" aria-label={t('Inventory backup')} onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}><Database size={16} /> <span>{t('Inventory backup')}</span></button>
      </div>
    </div></header>
    {selected ? <Contents key={selected.id} box={selected} category={categoryLabel(selected.category)} back={close}
      add={() => setPanel({ kind: 'item', id: selected.id })}
      bulk={() => setPanel({ kind: 'bulk', id: selected.id })}
      openItem={(item) => setPanel({ kind: 'item-details', id: selected.id, itemId: item.id })}
      editBox={() => setPanel({ kind: 'edit', id: selected.id })}
      label={() => setPanel({ kind: 'label', id: selected.id })} />
      : <main className="shell workspace-page">
      <PageHeading title={t(view === 'items' ? 'All items' : 'Your boxes')} subtitle={t('Organize your space, find anything.')}
        actions={<>
          <button className="button secondary" onClick={() => setPanel({ kind: 'scan' })}><ScanLine size={18} />{t('Scan a label')}</button>
          <button className="button primary" onClick={() => setPanel({ kind: view === 'items' && boxes.length ? 'choose-box' : 'new' })}><Plus size={18} />{t(view === 'items' && boxes.length ? 'Add item' : 'Add a box')}</button>
        </>} />
      <div className="storage-stats">
        <div><Archive size={19} /><strong>{boxes.length}</strong><span>{t('Boxes')}</span></div>
        <div><Package size={19} /><strong>{boxes.reduce((n, box) => n + box.items.length, 0)}</strong><span>{t('Items')}</span></div>
        <div><MapPin size={19} /><strong>{locations.length}</strong><span>{t('Locations')}</span></div>
      </div>
      <div className="mobile-tabs" role="group" aria-label={t('My storage')}>
        <button aria-pressed={view === 'boxes'} onClick={() => navigate('boxes')}>{t('Boxes')}</button>
        <button aria-pressed={view === 'items'} onClick={() => navigate('items')}>{t('All items')}</button>
      </div>
      <section aria-label={t('Inventory')}>
        <CatalogToolbar label={t(view === 'items' ? 'Search all items' : 'Search inventory')} placeholder={t(view === 'items' ? 'Search all items' : 'Search inventory')} query={query} change={setQuery}>
          <Dropdown label={t('Filter by category')} value={category} options={[{ value: '', label: t('All categories') }, ...options]} select={setCategory} />
          <div className="languages view-toggle" role="group" aria-label={t('Contents view')} data-lang={layout === 'grid' ? 'th' : 'en'}>
            <button aria-label={t('Grid')} aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><LayoutGrid size={17} /></button>
            <button aria-label={t('List')} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={18} /></button>
          </div>
        </CatalogToolbar>
        <div className="filter-row">
          <Dropdown label={t('Location')} value={locationFilter} select={setLocationFilter} options={[{ value: '', label: t('All locations') }, ...locations.map((value) => ({ value, label: value }))]} />
          <Dropdown label={t('Sort by')} value={sort} select={setSort} options={[{ value: 'recent', label: t('Recently added') }, { value: 'name', label: t('Name A–Z') }, { value: 'count', label: t('Most items') }]} />
          <span className="result-count" aria-live="polite">{view === 'items' ? count(allItems.length, 'item') : count(visible.length, 'box')}</span>
        </div>
        {view === 'items' ? (allItems.length ? <div className={layout === 'grid' ? 'catalog-grid' : 'catalog-list'}>{allItems.map(({ box, item }) =>
          <CatalogCard key={box.id + item.id} title={item.name} picture={item.photo ? <img loading="lazy" src={item.photo} alt="" /> : <Package size={32} strokeWidth={1.5} />}
            body={<><Archive size={14} />{box.name}</>} detail={item.description || item.note} meta={item.quantity + (item.unit ? ' ' + item.unit : '')}
            open={() => { history.replaceState(null, '', labelUrl(box.id)); setPanel({ kind: 'item-details', id: box.id, itemId: item.id }) }} />
        )}</div> : <EmptyState icon={<Package size={25} />} title={t('No items found')} />)
        : visible.length ? <div className={layout === 'grid' ? 'catalog-grid' : 'catalog-list'}>{visible.map((box) => {
          const Icon = Object.hasOwn(icons, box.category) ? icons[box.category as Category] : BoxIcon
          const photo = box.items.find((item) => item.photo)?.photo
          return <CatalogCard key={box.id} title={box.name} open={() => openBox(box.id)}
            picture={photo ? <img loading="lazy" src={photo} alt="" /> : <Icon size={33} strokeWidth={1.5} />}
            body={<><MapPin size={14} />{box.location || t('No location added')}</>}
            meta={categoryLabel(box.category) + ' · ' + count(box.items.length, 'item')}
            utility={<button className="icon-button card-utility-button" title={t('QR label')} aria-label={t('QR label') + ' · ' + box.name}
              onClick={() => setPanel({ kind: 'label', id: box.id })}><QrCode size={18} /></button>} />
        })}</div> : <EmptyState icon={<BoxIcon size={25} />} title={t(boxes.length ? 'No matching boxes' : 'Your inventory is empty')}
          message={t(boxes.length ? 'Try another search or category.' : 'Create boxes for shelves, rooms, and everyday things.')} />}
        {!boxes.length && <button className="button primary empty-action" onClick={() => setPanel({ kind: 'new' })}><Plus size={18} />{t('Add your first box')}</button>}
      </section>
    </main>}
    {feedback && panel?.kind !== 'data' && <div className="toast" role="status"><span>{feedback}</span>{undo && <button disabled={busy} onClick={async () => {
      const previous = undo
      if (await commit(previous.boxes, previous.categories)) { setUndo(null); setFeedback('') }
    }}>{t('Undo')}</button>}<button aria-label={t('Close')} onClick={() => { setFeedback(''); setUndo(null) }}><X size={16} /></button></div>}
    <footer className="shell footer">{t('Inventory is saved in this browser.')}</footer>
    {panel?.kind === 'choose-box' && <Modal key="choose-box" title={t('Choose a box')} close={close}>
      <div className="destination-list">{boxes.map((box) => <button key={box.id} onClick={() => {
        history.replaceState(null, '', labelUrl(box.id))
        setPanel({ kind: 'item', id: box.id })
      }}><Archive size={20} /><span><strong>{box.name}</strong><small>{box.location || t('No location added')}</small></span><Plus size={17} /></button>)}</div>
    </Modal>}
    {panel?.kind === 'scan' && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={t('Scan a label')} close={close}><Scan open={openBox} /></Modal>}
    {panel?.kind === 'data' && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={t('Inventory backup')} close={close}><div className="form">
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
          setPendingImport(imported)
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
      {pendingImport && <div className="import-preview"><h3>{t('Import preview')}</h3>
        <p>{count(pendingImport.boxes.length, 'box')} · {count(pendingImport.boxes.reduce((n, box) => n + box.items.length, 0), 'item')}</p>
        <p>{t('Updated boxes')} · {pendingImport.boxes.filter((box) => boxes.some((existing) => existing.id === box.id)).length}</p>
        <p className="muted">{t('Matching boxes will be updated. Other boxes will be kept.')}</p>
        <div className="flex gap-2"><button className="button secondary" onClick={() => setPendingImport(null)}>{t('Cancel')}</button>
          <button className="button primary" disabled={busy} onClick={async () => {
            const merged = new Map(boxes.map((box) => [box.id, box]))
            pendingImport.boxes.forEach((box) => merged.set(box.id, box))
            if (await commit([...merged.values()], [...new Set([...custom, ...pendingImport.categories])])) {
              setPendingImport(null); setFeedback(t('Inventory imported.'))
            }
          }}>{t('Confirm import')}</button></div>
      </div>}
      {feedback && <p role="status">{feedback}</p>}{error && <p className="error" role="alert">{error}</p>}
    </div></Modal>}
    {(panel?.kind === 'new' || panel?.kind === 'edit') && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} protect title={selected ? t('Edit box') : t('Add a box')} close={selected ? () => openBox(selected.id) : close} back={selected && (() => openBox(selected.id))}>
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
    {panel?.kind === 'box' && !selected && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={t('Label not in this inventory')} close={close}>
      <div className="form"><p>{t('This label is new to this browser. Create a box for it or import a backup.')} <strong>{panel.id}</strong></p>
        <div className="flex flex-wrap gap-2"><button className="button primary" onClick={() => setPanel({ kind: 'new', id: panel.id })}><Plus size={17} />{t('Claim label')}</button>
          <button className="button secondary" onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}>{t('Inventory backup')}</button></div>
      </div>
    </Modal>}
    {panel?.kind === 'categories' && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={t('Manage categories')} close={close}>
      <CategoryManager custom={custom} busy={busy} save={changeCategory} />
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'item-details' && selected && selectedItem && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={selectedItem.name} close={() => openBox(selected.id)}>
      <ItemDetails item={selectedItem} edit={() => setPanel({ ...panel, kind: 'item' })} />
      <div className="item-secondary-actions">
        <button className="button secondary" disabled={busy} onClick={() => { setDestination(''); setPanel({ ...panel, kind: 'move' }) }}><MoveRight size={17} />{t('Move item')}</button>
        <button className="button secondary" disabled={busy} onClick={async () => {
          const item = { ...selectedItem, id: crypto.randomUUID(), name: selectedItem.name + ' (' + t('Copy') + ')' }
          if (await commit(boxes.map((box) => box.id === selected.id ? { ...box, items: [...box.items, item] } : box))) {
            setPanel({ kind: 'item-details', id: selected.id, itemId: item.id })
          }
        }}><Copy size={16} />{t('Duplicate')}</button>
      </div>
    </Modal>}
    {panel?.kind === 'bulk' && selected && <Modal key="bulk" protect title={t('Quick add')} close={() => openBox(selected.id)}>
      <form className="form" onSubmit={async (event) => {
        event.preventDefault()
        const form = event.currentTarget
        const names = String(new FormData(form).get('names') ?? '').split(/\r?\n/).map((name) => name.trim()).filter(Boolean)
        if (!names.length || busy) return
        const items = [...selected.items, ...names.map(newItem)]
        if (await commit(boxes.map((box) => box.id === selected.id ? { ...box, items } : box))) openBox(selected.id)
      }}>
        <label>{t('One item per line')}<textarea name="names" required rows={8} /></label>
        <div className="modal-actions"><button className="button primary" disabled={busy}>{t('Add items')}</button></div>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </Modal>}
    {panel?.kind === 'move' && selected && selectedItem && <Modal key="move" title={t('Move item')} close={() => setPanel({ ...panel, kind: 'item-details' })}>
      {boxes.length < 2 ? <p>{t('No other boxes. Add a destination box first.')}</p> : <div className="form">
        <p>{selectedItem.name}</p>
        <div className="form-field"><span>{t('Destination box')}</span><Dropdown label={t('Destination box')} value={destination} select={setDestination}
          options={[{ value: '', label: t('Destination box') }, ...boxes.filter((box) => box.id !== selected.id).map((box) => ({ value: box.id, label: box.name }))]} /></div>
        <button className="button primary" disabled={busy || !destination} onClick={async () => {
          const movedItem = { ...selectedItem, id: crypto.randomUUID() }
          const next = boxes.map((box) => box.id === selected.id ? { ...box, items: box.items.filter((item) => item.id !== selectedItem.id) }
            : box.id === destination ? { ...box, items: [...box.items, movedItem] } : box)
          if (await commit(next)) openBox(destination)
        }}>{t('Move')}</button>
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'item' && selected && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} protect title={t(panel.itemId ? 'Edit item' : 'Add item')} close={() => {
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
    {panel?.kind === 'label' && selected && <Modal key={panel.kind + ('itemId' in panel ? panel.itemId ?? '' : '')} title={t('QR label')} close={() => openBox(selected.id)} back={() => openBox(selected.id)}><Label box={selected} /></Modal>}
    </div>
  </div>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
