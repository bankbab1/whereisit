import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useCopy } from './i18n'
import { useConfirm } from './Confirmation'
import { categories, validCategory } from './inventory'

export function CategoryManager({ custom, busy, save }: {
  custom: string[]
  busy: boolean
  save: (previous: string | null, next: string | null) => Promise<boolean>
}) {
  const { t } = useCopy()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [invalid, setInvalid] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = name.trim()
    if (!validCategory(value) || [...categories, ...custom].some((category) =>
      category !== editing && category.toLocaleLowerCase() === value.toLocaleLowerCase())) {
      setInvalid(true)
      return
    }
    if (await save(editing, value)) {
      setEditing(null)
      setName('')
      setInvalid(false)
    }
  }

  return <div className="form">
    <form className="form" onSubmit={submit}>
      <label>{t(editing ? 'Rename' : 'New category')}<input value={name} maxLength={40} required
        onChange={(event) => { setName(event.target.value); setInvalid(false) }} /></label>
      {invalid && <p role="alert" className="error">{t('Enter a unique category name.')}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="button primary" disabled={busy}>{editing ? <Pencil size={16} /> : <Plus size={17} />}{t(editing ? 'Rename' : 'Add category')}</button>
        {editing && <button type="button" className="button secondary" onClick={() => { setEditing(null); setName(''); setInvalid(false) }}><X size={16} />{t('Close')}</button>}
      </div>
    </form>
    {custom.length > 0 && <ul className="category-list">{custom.map((category) => <li key={category}>
      <span>{category}</span>
      <button className="icon-button" disabled={busy} aria-label={t('Rename') + ' · ' + category}
        onClick={() => { setEditing(category); setName(category); setInvalid(false) }}><Pencil size={16} /></button>
      <button className="icon-button danger" disabled={busy} aria-label={t('Remove category') + ' · ' + category}
        onClick={async () => {
          if (await confirm(t('Remove this category? Its boxes will move to Other.'), true) && await save(category, null) && editing === category) {
            setEditing(null)
            setName('')
            setInvalid(false)
          }
        }}><Trash2 size={16} /></button>
    </li>)}</ul>}
  </div>
}
