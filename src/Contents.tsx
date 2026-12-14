import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Camera, ImagePlus, LayoutGrid, List, MapPin, Package, Pencil, Plus, QrCode, Search } from 'lucide-react'
import { Dropdown } from './Dropdown'
import { useCopy } from './i18n'
import { compressPhoto, itemTypes, newItem, typeFields, type Box, type Item } from './inventory'

export function Contents({ box, category, back, add, openItem, editBox, label }: {
  box: Box
  category: string
  back: () => void
  add: () => void
  openItem: (item: Item) => void
  editBox: () => void
  label: () => void
}) {
  const { t, count, lang } = useCopy()
  const [view, setView] = useState<'grid' | 'list'>(() => {
    try { return localStorage.getItem('what-is-it-contents-view') === 'list' ? 'list' : 'grid' }
    catch { return 'grid' }
  })
  const [query, setQuery] = useState('')
  const visible = box.items.filter((item) => [item.name, item.description, item.note, item.unit, t(item.type), ...Object.values(item.details)]
    .join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  function changeView(next: 'grid' | 'list') {
    setView(next)
    try { localStorage.setItem('what-is-it-contents-view', next) } catch { /* Session preference still applies. */ }
  }

  return <main className="shell contents">
    <button className="button secondary back-button" onClick={back}><ArrowLeft size={17} />{t('Back to boxes')}</button>
    <header className="contents-heading">
      <div><h1>{box.name}</h1><p className="location"><MapPin size={16} />{box.location || t('No location added')} · {category}</p></div>
      <div className="contents-actions">
        <button className="button secondary" onClick={editBox}><Pencil size={16} />{t('Edit box')}</button>
        <button className="button secondary" onClick={label}><QrCode size={17} />{t('QR label')}</button>
      </div>
    </header>
    {box.note && <div className="box-note"><strong>{t('Box note')}</strong><p>{box.note}</p></div>}
    <section aria-label={t('Contents')}>
      <div className="items-heading">
        <div><h2>{t('Contents')}</h2><span className="muted">{count(visible.length, 'item')}</span></div>
        <button className="button primary" onClick={add}><Plus size={18} />{t('Add item')}</button>
      </div>
      {box.items.length > 0 && <div className="filters">
        <label className="search"><Search size={18} /><input type="search" aria-label={t('Search inside this box')} placeholder={t('Search inside this box')} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="languages view-toggle" role="group" aria-label={t('Contents view')} data-lang={view === 'grid' ? 'th' : 'en'}>
          <button aria-label={t('Grid')} aria-pressed={view === 'grid'} onClick={() => changeView('grid')}><LayoutGrid size={18} /></button>
          <button aria-label={t('List')} aria-pressed={view === 'list'} onClick={() => changeView('list')}><List size={19} /></button>
        </div>
      </div>}
      {visible.length ? <div className={'item-catalog ' + view}>{visible.map((item) => <button className="item-card" key={item.id} onClick={() => openItem(item)}>
        <span className="item-picture">{item.photo ? <img loading="lazy" src={item.photo} alt="" /> : <Package aria-hidden="true" size={30} strokeWidth={1.5} />}</span>
        <span className="item-copy"><strong>{item.name}</strong><span>{item.quantity.toLocaleString(lang)}{item.unit && ' ' + item.unit}{item.type !== 'General' && ' · ' + t(item.type)}</span>{(item.description || item.note) && <span className="item-note-preview">{item.description || item.note}</span>}<span className="item-card-link">{t('View item details')}<ArrowRight size={14} /></span></span>
      </button>)}</div> : <div className="empty"><Package size={28} /><p>{query ? t('No matching items') : t('No items added yet.')}</p></div>}
    </section>
  </main>
}

export function ItemDetails({ item, edit }: { item: Item; edit: () => void }) {
  const { t, lang } = useCopy()
  return <div className="form item-details">
    {item.photo && <img className="item-detail-photo" src={item.photo} alt={item.name} />}
    <dl className="item-specs">
      <div><dt>{t('Quantity')}</dt><dd>{item.quantity.toLocaleString(lang)}{item.unit && ' ' + item.unit}</dd></div>
      <div><dt>{t('Item type')}</dt><dd>{t(item.type)}</dd></div>
      {typeFields[item.type].map((field) => item.details[field] && <div key={field}>
        <dt>{t(field)}</dt><dd>{item.details[field]}</dd>
      </div>)}
    </dl>
    {item.description && <div><h3>{t('Item description')}</h3><p>{item.description}</p></div>}
    {item.note && <div><h3>{t('Item note')}</h3><p>{item.note}</p></div>}
    <button className="button primary" onClick={edit}><Pencil size={16} />{t('Edit item')}</button>
  </div>
}

export function ItemForm({ item, save, remove, busy }: { item?: Item; save: (item: Item) => Promise<void>; remove?: () => Promise<void>; busy: boolean }) {
  const { t } = useCopy()
  const [draft, setDraft] = useState(() => item ?? newItem())
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState(false)
  async function choosePhoto(file?: File) {
    if (!file || photoBusy) return
    setPhotoBusy(true)
    setPhotoError(false)
    try {
      const photo = await compressPhoto(file)
      setDraft((previous) => ({ ...previous, photo }))
    } catch { setPhotoError(true) }
    finally { setPhotoBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || photoBusy) return
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    if (!name) {
      const input = event.currentTarget.elements.namedItem('name') as HTMLInputElement
      input.setCustomValidity(t('Item name'))
      input.reportValidity()
      return
    }
    const details: Item['details'] = {}
    for (const field of typeFields[draft.type]) {
      const value = String(data.get(field) ?? '').trim()
      if (value) details[field] = value
    }
    await save({ ...draft, name, details, quantity: Number(data.get('quantity')), unit: String(data.get('unit')).trim(),
      description: String(data.get('description')).trim(), note: String(data.get('note')).trim() })
  }

  return <form className="form" onSubmit={submit}>
    {draft.photo && <img className="item-preview" src={draft.photo} alt={t('Photo')} />}
    <div className="flex flex-wrap gap-2">
      {([true, false] as const).map((camera) => <label key={String(camera)} className="button secondary file-button">
        {camera ? <Camera size={17} /> : <ImagePlus size={17} />}{t(camera ? 'Take photo' : 'Choose photo')}
        <input type="file" accept="image/*" capture={camera ? 'environment' : undefined} disabled={photoBusy || busy}
          aria-label={t(camera ? 'Take photo' : 'Choose photo')} onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            void choosePhoto(file)
          }} />
      </label>)}
      {draft.photo && <button type="button" className="button secondary" disabled={photoBusy || busy} onClick={() => setDraft({ ...draft, photo: '' })}>{t('Remove photo')}</button>}
    </div>
    {photoBusy && <p role="status">{t('Preparing photo…')}</p>}
    {photoError && <p className="error" role="alert">{t('Could not read this photo. Try a JPEG or PNG.')}</p>}
    <label>{t('Item name')}<input name="name" required maxLength={120} defaultValue={draft.name} onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
    <div className="item-fields">
      <label>{t('Quantity')}<input name="quantity" type="number" inputMode="decimal" min=".001" step="any" required defaultValue={draft.quantity} /></label>
      <label>{t('Unit')}<input name="unit" maxLength={32} defaultValue={draft.unit} /></label>
    </div>
    <div className="form-field"><span>{t('Item type')}</span><Dropdown label={t('Item type')} value={draft.type}
      options={itemTypes.map((value) => ({ value, label: t(value) }))} select={(type) => setDraft({ ...draft, type })} /></div>
    <div className="item-fields" key={draft.type}>
      {typeFields[draft.type].map((field) => <label key={field}>{t(field)}<input name={field} type={field === 'Expiry date' ? 'date' : 'text'} defaultValue={draft.details[field]} maxLength={100} /></label>)}
    </div>
    <label>{t('Item description')}<textarea name="description" maxLength={800} rows={3} defaultValue={draft.description} placeholder={t('e.g. USB-C to USB-C, 2 m, 100 W')} /></label>
    <label>{t('Item note')}<textarea name="note" maxLength={400} rows={2} defaultValue={draft.note} /></label>
    <div className="modal-actions">{remove && <button type="button" className="danger" disabled={busy || photoBusy} onClick={() => void remove()}>{t('Delete item')}</button>}<button className="button primary" disabled={busy || photoBusy}>{t('Save item')}</button></div>
  </form>
}
