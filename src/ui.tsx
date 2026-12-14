import { useRef, type ReactNode } from 'react'
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react'
import { useCopy } from './i18n'

export function PageHeading({ title, subtitle, actions, back }: {
  title: string
  subtitle: ReactNode
  actions: ReactNode
  back?: () => void
}) {
  const { t } = useCopy()
  return <header className="page-heading">
    {back && <button className="back-link" onClick={back}><ArrowLeft size={16} />{t('Back to boxes')}</button>}
    <div className="page-heading-row">
      <div className="page-heading-copy"><h1>{title}</h1><div className="page-subtitle">{subtitle}</div></div>
      <div className="page-actions">{actions}</div>
    </div>
  </header>
}

export function CatalogToolbar({ query, change, label, placeholder, children }: {
  query: string
  change: (query: string) => void
  label: string
  placeholder: string
  children?: ReactNode
}) {
  const { t } = useCopy()
  const input = useRef<HTMLInputElement>(null)
  return <div className="catalog-toolbar">
    <div className="search"><Search size={18} /><input ref={input} type="search" aria-label={label}
      placeholder={placeholder} value={query} onChange={(event) => change(event.target.value)} />
      {query && <button className="icon-button" aria-label={t('Clear search')} onClick={() => { change(''); input.current?.focus() }}><X size={17} /></button>}
    </div>
    {children}
  </div>
}

export function CatalogCard({ title, picture, body, detail, meta, utility, open }: {
  title: string
  picture: ReactNode
  body?: ReactNode
  detail?: string
  meta: string
  utility?: ReactNode
  open: () => void
}) {
  return <article className="catalog-card">
    <div className="catalog-cover" aria-hidden="true">{picture}</div>
    {utility && <div className="card-utility">{utility}</div>}
    <div className="catalog-card-body">
      <h3><button onClick={open}>{title}</button></h3>
      {body && <div className="card-description">{body}</div>}
      {detail && <p className="card-detail">{detail}</p>}
      <div className="card-meta"><span>{meta}</span><ChevronRight aria-hidden="true" size={17} /></div>
    </div>
  </article>
}

export function EmptyState({ icon, title, message }: {
  icon: ReactNode
  title: string
  message?: string
}) {
  return <div className="empty"><div className="empty-icon">{icon}</div><h3>{title}</h3>
    {message && <p>{message}</p>}
  </div>
}
