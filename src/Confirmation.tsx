import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle } from 'lucide-react'
import { useCopy } from './i18n'

type Confirm = (message: string, destructive?: boolean) => Promise<boolean>
type Request = { message: string; destructive: boolean }
let scrollLocks = 0
let previousOverflow = ''

export function useDialogScrollLock(active = true) {
  useEffect(() => {
    if (!active) return
    if (scrollLocks === 0) {
      previousOverflow = document.documentElement.style.overflow
      document.documentElement.style.overflow = 'hidden'
    }
    scrollLocks += 1
    return () => {
      scrollLocks -= 1
      if (scrollLocks === 0) document.documentElement.style.overflow = previousOverflow
    }
  }, [active])
}

const ConfirmationContext = createContext<Confirm>(async () => false)

export function useConfirm() {
  return useContext(ConfirmationContext)
}

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const { t } = useCopy()
  const [request, setRequest] = useState<Request | null>(null)
  const pending = useRef<((accepted: boolean) => void) | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  useDialogScrollLock(request !== null)

  function settle(accepted: boolean) {
    const resolve = pending.current
    pending.current = null
    dialog.current?.close()
    setRequest(null)
    resolve?.(accepted)
    if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (request) dialog.current?.showModal()
  }, [request])

  useEffect(() => () => {
    pending.current?.(false)
    pending.current = null
  }, [])

  const confirm: Confirm = (message, destructive = false) => {
    if (pending.current) return Promise.resolve(false)
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    return new Promise((resolve) => {
      pending.current = resolve
      setRequest({ message, destructive })
    })
  }

  return <ConfirmationContext.Provider value={confirm}>
    {children}
    {request && createPortal(
      <dialog ref={dialog} className="confirmation" role="alertdialog" aria-labelledby="confirmation-title" aria-describedby="confirmation-message"
        onCancel={(event) => { event.preventDefault(); settle(false) }}
        onClick={(event) => { if (event.target === event.currentTarget) settle(false) }}>
        <div className="confirmation-body">
          <div className={'confirmation-icon' + (request.destructive ? ' destructive' : '')}><AlertTriangle size={24} /></div>
          <h2 id="confirmation-title">{t(request.destructive ? 'Delete confirmation' : 'Confirm action')}</h2>
          <p id="confirmation-message">{request.message}</p>
          <div className="confirmation-actions">
            <button autoFocus className="button secondary" onClick={() => settle(false)}>{t('Cancel')}</button>
            <button className={'button ' + (request.destructive ? 'destructive-button' : 'primary')} onClick={() => settle(true)}>
              {t(request.destructive ? 'Delete' : 'Continue')}
            </button>
          </div>
        </div>
      </dialog>, document.body)}
  </ConfirmationContext.Provider>
}
