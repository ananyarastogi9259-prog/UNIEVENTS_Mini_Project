import { AlertTriangle, RotateCw, Sparkles } from 'lucide-react'

export function LoadingScreen({ label = 'Loading UniEvents' }) {
  return (
    <div className="min-h-screen bg-[#F4F5FA] dark:bg-[#0E101A] flex items-center justify-center p-6">
      <div className="ue-card px-6 py-5 flex items-center gap-3">
        <Sparkles className="w-5 h-5 text-[#7546E8] animate-pulse" />
        <span className="text-[13.5px] font-semibold text-[#151820] dark:text-[#F3F4FA]">{label}…</span>
      </div>
    </div>
  )
}

export function LoadingState({ label = 'Loading', compact = false }) {
  return (
    <div className={`ue-card ${compact ? 'p-4' : 'p-8'} flex items-center justify-center gap-2.5 text-[13px] text-[#626779] dark:text-[#9EA4BD]`}>
      <RotateCw className="w-4 h-4 text-[#7546E8] animate-spin" />
      <span>{label}…</span>
    </div>
  )
}

export function ErrorState({ message = 'Unable to load this information.', onRetry }) {
  return (
    <div className="ue-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#F5C2C7] dark:border-[#7F1D1D]">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#C83558] shrink-0 mt-0.5" />
        <div>
          <p className="text-[13.5px] font-semibold text-[#151820] dark:text-[#F3F4FA]">Something didn’t load</p>
          <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-1.5 rounded-full ue-btn-gradient text-white text-[12px] font-semibold cursor-pointer shrink-0"
        >
          Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon = Sparkles, title, detail, action }) {
  return (
    <div className="ue-card p-8 text-center flex flex-col items-center justify-center gap-2">
      <div className="w-11 h-11 rounded-[12px] bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#7546E8] dark:text-[#C4B5FD] flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-[14.5px] font-bold text-[#151820] dark:text-[#F3F4FA] mt-1">{title}</h3>
      {detail && <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] max-w-md">{detail}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
