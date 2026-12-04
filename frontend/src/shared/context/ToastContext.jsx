import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, Info, Sparkles, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const dismiss = useCallback((id) => setToasts((items) => items.filter((item) => item.id !== id)), [])
  const notify = useCallback((message, tone = 'success') => {
    const id = crypto.randomUUID()
    setToasts((items) => [...items, { id, message, tone }])
    setTimeout(() => dismiss(id), 4200)
  }, [dismiss])
  const success = useCallback((message) => notify(message, 'success'), [notify])
  const error = useCallback((message) => notify(message, 'error'), [notify])
  const value = useMemo(() => ({ notify, success, error }), [notify, success, error])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none" aria-live="polite">
          {toasts.map((toast) => {
            const icon =
              toast.tone === 'success' || toast.tone === 'green' ? (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              ) : toast.tone === 'error' || toast.tone === 'amber' ? (
                <Info className="w-4 h-4 text-[#D97706] shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#7546E8] shrink-0" />
              )
            return (
              <div
                key={toast.id}
                className="pointer-events-auto flex items-center gap-2.5 bg-white dark:bg-[#181B2C] border border-[#DCD8F5] dark:border-[#2E3350] shadow-lg rounded-[12px] px-4 py-2.5 text-[12.5px] font-medium text-[#151820] dark:text-[#F3F4FA]"
              >
                {icon}
                <span>{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  className="ml-1 text-[#7E8296] hover:text-[#151820] dark:hover:text-white cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
