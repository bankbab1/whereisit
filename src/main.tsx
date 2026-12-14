import { StrictMode, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Archive, ArrowDownToLine, ArrowRight, Box as BoxIcon, Cable, Camera, ChevronDown, Database, FileUp, MapPin, PackageOpen, Plus, Printer, QrCode, ScanLine, Search, Sparkles, Tent, X } from 'lucide-react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { categories, download, labelUrl, loadBoxes, parseBackup, readLabel, saveBoxes, type Box, type Category } from './inventory'
import './style.css'

const icons = { Home: Archive, Tech: Cable, Seasonal: Sparkles, Hobbies: Tent, Documents: Archive, Other: BoxIcon }
type Panel = { kind: 'box' | 'edit' | 'label'; id: string } | { kind: 'new'; id?: string } | { kind: 'scan' | 'data' }

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} aria-label={title} onCancel={(event) => { event.preventDefault(); close() }}
    onClick={(event) => { if (event.target === event.currentTarget) close() }}>
    <div className="modal-body">
      <div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={close}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>
}

function BoxForm({ box, onSave, onDelete }: { box?: Box; onSave: (fields: Omit<Box, 'id'>) => void; onDelete?: () => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    if (!name) {
      const input = event.currentTarget.elements.namedItem('name') as HTMLInputElement
      input.setCustomValidity('Enter a box name.')
      input.reportValidity()
      return
    }
    onSave({ name, location: String(data.get('location')).trim(), category: data.get('category') as Category,
      items: String(data.get('items')).split(/\r?\n/).map((item) => item.trim()).filter(Boolean) })
  }
  return <form className="form" onSubmit={submit}>
    <label>Box name<input name="name" required maxLength={100} defaultValue={box?.name} placeholder="e.g. Weekend gear" onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
    <label>Location<input name="location" maxLength={160} defaultValue={box?.location} placeholder="e.g. Hall closet · Top shelf" /></label>
    <label>Category<select name="category" defaultValue={box?.category ?? 'Other'}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
    <label>Contents <span className="muted">One item per line</span><textarea name="items" rows={5} defaultValue={box?.items.join('\n')} placeholder={'Camping lantern\nPicnic blanket'} /></label>
    <div className="modal-actions">{onDelete && <button type="button" className="danger" onClick={onDelete}>Delete box</button>}<button className="button primary" type="submit">Save box <ArrowRight size={17} /></button></div>
  </form>
}

function Scan({ open }: { open: (id: string) => void }) {
  const [error, setError] = useState('')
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
      <button className="button secondary" onClick={() => { setError(''); setActive(!active) }}><Camera size={17} />{active ? 'Stop camera' : 'Use camera'}</button>
      <label className="button secondary file-button"><FileUp size={17} />Choose QR image<input type="file" accept="image/*" aria-label="Choose QR image" onChange={(event) => { const file = event.target.files?.[0]; if (file) void scanImage(file); event.target.value = '' }} /></label>
    </div>
    <form className="form" onSubmit={(event) => { event.preventDefault(); lookup(serial, true) }}>
      <label>Label serial or link<input required placeholder="e.g. DEMO01" value={serial} onChange={(event) => setSerial(event.target.value)} /></label>
      <button className="button primary">Open label <ArrowRight size={17} /></button>
    </form>
    {error && <p role="alert" className="error">{error}</p>}
  </div>
}

function Label({ box }: { box: Box }) {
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
    <div className="print-label">{qr && <img src={qr} alt={'QR label for ' + box.name} />}<strong>{box.name}</strong><code>{box.id}</code></div>
    <p className="muted">This QR opens the box on a browser that has its inventory. Use Inventory backup to transfer it to another device.</p>
    <div className="flex flex-wrap gap-2">
      <button className="button secondary" disabled={!qr} onClick={() => download(qr, box.id + '.png')}><ArrowDownToLine size={17} />Download PNG</button>
      <button className="button secondary" disabled={!qr} onClick={() => window.print()}><Printer size={17} />Print label</button>
      <button className="button secondary" onClick={async () => { try { await navigator.clipboard.writeText(url); setStatus('Link copied.') } catch { setStatus(url) } }}>Copy link</button>
    </div>
    {status && <p role="status" className="break-all">{status}</p>}
  </div>
}

function App() {
  const [boxes, setBoxes] = useState(loadBoxes)
  const [panel, setPanel] = useState<Panel | null>(() => {
    const id = readLabel(location.href)
    return id ? { kind: 'box', id } : null
  })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'All'>('All')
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
  const visible = boxes.filter((box) => (category === 'All' || category === box.category) &&
    needles.every((word) => [box.name, box.location, box.category, box.id, ...box.items].join(' ').toLocaleLowerCase().includes(word)))
  const selected = panel && 'id' in panel ? boxes.find((box) => box.id === panel.id) : undefined

  function close() {
    history.replaceState(null, '', location.pathname + location.search)
    setError('')
    setPanel(null)
  }
  function openBox(id: string) {
    history.replaceState(null, '', labelUrl(id))
    setPanel({ kind: 'box', id })
  }
  function commit(next: Box[]) {
    try {
      saveBoxes(next)
      setBoxes(next)
      setError('')
      return true
    } catch {
      setError('Could not save to this browser. Check available storage and try again.')
      return false
    }
  }

  return <>
    <header className="top"><div className="shell top-inner">
      <a href="./" className="brand"><span className="brand-icon"><PackageOpen size={21} /></span>What is it?</a>
      <button className="backup" onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}><Database size={16} /> <span>Inventory backup</span></button>
    </div></header>
    <main className="shell">
      <section className="hero">
        <div className="hero-copy"><h1>What’s in<br />the box?</h1>
          <p>Label your boxes, save what’s inside, and find it all with a scan.</p>
          <div className="hero-actions"><button className="button primary" onClick={() => setPanel({ kind: 'new' })}><Plus size={19} /> Add a box</button>
            <button className="button secondary" onClick={() => setPanel({ kind: 'scan' })}><ScanLine size={19} /> Scan a label</button></div></div>
        <div className="hero-art" aria-hidden="true"><div className="art-grid"></div><div className="art-shadow"></div><div className="art-box"><span className="tape"></span><span className="art-label"><QrCode size={49} strokeWidth={2.4} /><span><b>WHAT IS IT?</b><small>STORAGE LABEL</small></span></span></div><span className="art-spark">✦</span></div>
      </section>
      <section className="inventory" aria-label="Inventory">
        <div className="inventory-heading"><h2>Your boxes</h2><span>{boxes.length} {boxes.length === 1 ? 'box' : 'boxes'} <i>·</i> {boxes.reduce((total, box) => total + box.items.length, 0)} items</span></div>
        <div className="filters">
          <label className="search"><Search size={19} /><input type="search" aria-label="Search inventory" placeholder="Search boxes, items, or locations…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label className="category"><select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value as Category | 'All')}><option value="All">All categories</option>{categories.map((entry) => <option key={entry}>{entry}</option>)}</select><ChevronDown size={16} /></label>
        </div>
        {visible.length ? <div className="boxes">{visible.map((box) => {
          const Icon = icons[box.category]
          return <article key={box.id} className="box-card">
            <div className="card-top"><span className={'tile ' + box.category.toLowerCase()}><Icon size={23} /></span><button className="icon-button qr-button" title="QR label" aria-label={'QR label for ' + box.name} onClick={() => setPanel({ kind: 'label', id: box.id })}><QrCode size={19} /></button></div>
            <h3><button onClick={() => openBox(box.id)}>{box.name}</button></h3>
            <p className="location"><MapPin size={15} />{box.location || 'No location added'}</p>
            <div className="card-bottom"><span>{box.category}</span><button onClick={() => openBox(box.id)} aria-label={'View ' + box.name}>{box.items.length} {box.items.length === 1 ? 'item' : 'items'} <ArrowRight size={15} /></button></div>
          </article>
        })}</div> : <div className="empty"><BoxIcon size={30} /><h3>{boxes.length ? 'No matching boxes' : 'Your inventory is empty'}</h3><p>{boxes.length ? 'Try another search or category.' : 'Add a box to start labeling your storage.'}</p></div>}
      </section>
    </main>
    <footer className="shell footer">Inventory is saved in this browser.</footer>
    {panel?.kind === 'scan' && <Modal title="Scan a label" close={close}><Scan open={openBox} /></Modal>}
    {panel?.kind === 'data' && <Modal title="Inventory backup" close={close}><div className="form">
      <p>Export your boxes as a JSON file. Import it on another device to use the same QR labels. Boxes with matching serials will use the imported details.</p>
      <div className="flex flex-wrap gap-2"><button className="button secondary" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(boxes, null, 2)], { type: 'application/json' }))
        download(url, 'what-is-it-inventory.json')
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }}><ArrowDownToLine size={17} />Export backup</button>
      <label className="button secondary file-button"><FileUp size={17} />Import backup<input type="file" accept=".json,application/json" aria-label="Import backup" onChange={async (event) => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (!file) return
        setFeedback('')
        setError('')
        try {
          const imported = parseBackup(await file.text())
          const merged = new Map(boxes.map((box) => [box.id, box]))
          imported.forEach((box) => merged.set(box.id, box))
          if (commit([...merged.values()])) setFeedback('Inventory imported.')
        } catch (issue) { setError(issue instanceof SyntaxError ? 'This file is not valid JSON.' : (issue as Error).message) }
      }} /></label></div>
      {feedback && <p role="status">{feedback}</p>}{error && <p className="error" role="alert">{error}</p>}
    </div></Modal>}
    {(panel?.kind === 'new' || panel?.kind === 'edit') && <Modal title={selected ? 'Edit box' : 'Add a box'} close={close}>
      {panel.kind === 'new' && panel.id && <p className="muted mb-4">Claim label <strong>{panel.id}</strong> on this browser.</p>}
      <BoxForm box={selected} onSave={(fields) => {
        const id = panel.id ?? crypto.randomUUID().toUpperCase()
        const next = selected ? boxes.map((box) => box.id === id ? { id, ...fields } : box) : [...boxes, { id, ...fields }]
        if (commit(next)) openBox(id)
      }} onDelete={selected && (() => {
        if (window.confirm('Delete this box and its contents from your inventory?') && commit(boxes.filter((box) => box.id !== selected.id))) close()
      })} />
      {error && <p className="error" role="alert">{error}</p>}
    </Modal>}
    {panel?.kind === 'box' && <Modal title={selected?.name ?? 'Label not in this inventory'} close={close}>
      {selected ? <div className="form">
        <p className="location"><MapPin size={16} />{selected.location || 'No location added'} · {selected.category}</p>
        <div><h3 className="detail-title">Contents</h3>{selected.items.length ? <ul className="items">{selected.items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="muted">No items added yet.</p>}</div>
        <div className="flex flex-wrap gap-2"><button className="button primary" onClick={() => setPanel({ kind: 'label', id: selected.id })}><QrCode size={17} />QR label</button><button className="button secondary" onClick={() => setPanel({ kind: 'edit', id: selected.id })}>Edit box</button></div>
      </div> : <div className="form"><p>Serial <strong>{panel.id}</strong> is new to this browser. Create a box for this label, or import its existing inventory backup.</p><div className="flex flex-wrap gap-2"><button className="button primary" onClick={() => setPanel({ kind: 'new', id: panel.id })}><Plus size={17} />Claim label</button><button className="button secondary" onClick={() => { setFeedback(''); setPanel({ kind: 'data' }) }}>Inventory backup</button></div></div>}
    </Modal>}
    {panel?.kind === 'label' && selected && <Modal title="QR label" close={close}><Label box={selected} /></Modal>}
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
