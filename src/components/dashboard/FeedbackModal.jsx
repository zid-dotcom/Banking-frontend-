import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export default function FeedbackModal({ type = 'error', title, message, onClose }) {
  const isSuccess = type === 'success';
  const isInfo = type === 'info';
  const Icon = isSuccess ? CheckCircle2 : isInfo ? Info : AlertCircle;
  const iconClass = isSuccess
    ? 'bg-emerald-100 text-emerald-700'
    : isInfo
      ? 'bg-sky-100 text-sky-700'
      : 'bg-rose-100 text-rose-700';
  const buttonClass = isSuccess
    ? 'bg-emerald-600 hover:bg-emerald-700'
    : isInfo
      ? 'bg-sky-700 hover:bg-sky-800'
      : 'bg-rose-600 hover:bg-rose-700';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
      <section
        role={isInfo ? 'dialog' : 'alertdialog'}
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${iconClass}`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="feedback-modal-title" className="text-lg font-black text-slate-900">{title}</h2>
            <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-600">{message}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onClose} className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white ${buttonClass}`}>
            OK
          </button>
        </div>
      </section>
    </div>
  );
}
