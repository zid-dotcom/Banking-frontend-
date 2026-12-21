import { useState } from 'react';
import {
  Activity,
  BadgeCheck,
  CheckCheck,
  Clock,
  Eye,
  FileImage,
  Loader2,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { getBranchBankOutflowPaymentProof } from '../../services/branchCashDayApiService';

function formatCurrency(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(String(value).replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num)) return String(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

function formatDate(value, includeTime = false) {
  if (!value) return '—';
  const raw = String(value);
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const d = new Date(hasTz || isDateOnly ? raw : `${raw}Z`);
  if (Number.isNaN(d.getTime())) return raw;
  return d
    .toLocaleString(
      'en-IN',
      includeTime
        ? {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }
        : {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          },
    )
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function humanizeKey(key) {
  return String(key || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function OutflowStatusBadge({ value }) {
  const norm = String(value || '').trim().toLowerCase();
  const tone =
    norm === 'approved' || norm === 'submitted'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
      : norm === 'rejected'
        ? 'bg-rose-50 text-rose-700 ring-rose-200'
        : 'bg-amber-50 text-amber-800 ring-amber-200';
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ring-1 ring-inset ${tone}`}>
      {norm ? norm.replace(/[_-]+/g, ' ') : 'Pending'}
    </span>
  );
}

function formatAuditDateTime(value) {
  if (!value) return '';
  const formatted = formatDate(value, true);
  return formatted.replace(', ', ' · ');
}

function buildWorkflowAuditEntries(row) {
  const rawAudit = row?.workflow_audit;
  if (Array.isArray(rawAudit) && rawAudit.length > 0) {
    return rawAudit.map((entry, idx) => {
      const stage = humanizeKey(entry.stage || entry.step || entry.action || entry.status || `Step ${idx + 1}`);
      const status = entry.status || entry.action || entry.decision || '';
      const statusNorm = String(status || stage).toLowerCase();
      const noteLabel =
        entry.note_label ||
        (/submitted/.test(statusNorm)
          ? 'Submission Note'
          : /approved|accepted/.test(statusNorm)
            ? 'Approval Note'
            : /rejected|returned/.test(statusNorm)
              ? 'Rejection Note'
              : `${stage} Note`);
      return {
        id: entry.id ?? `audit-${idx}`,
        stage,
        status,
        actorLabel: entry.actor_label || `${stage} by`,
        actor: entry.actor_name || entry.performed_by_name || entry.user_name || entry.by_name || entry.by || '—',
        at: entry.occurred_at || entry.created_at || entry.timestamp || entry.at || null,
        noteLabel,
        note: entry.note || entry.review_note || entry.decision_note || entry.comment || '',
      };
    });
  }
  if (rawAudit && typeof rawAudit === 'object' && !Array.isArray(rawAudit)) {
    return Object.entries(rawAudit).map(([key, val], idx) => {
      const stage = humanizeKey(key);
      if (val && typeof val === 'object') {
        const status = val.status || val.decision || key;
        const statusNorm = String(status || stage).toLowerCase();
        const noteLabel =
          val.note_label ||
          (/submitted/.test(statusNorm)
            ? 'Submission Note'
            : /approved|accepted/.test(statusNorm)
              ? 'Approval Note'
              : /rejected|returned/.test(statusNorm)
                ? 'Rejection Note'
                : `${stage} Note`);
        return {
          id: `audit-${key}-${idx}`,
          stage,
          status,
          actorLabel: val.actor_label || `${stage} by`,
          actor: val.actor_name || val.by_name || val.name || val.user_name || '—',
          at: val.at || val.occurred_at || val.timestamp || val.created_at || null,
          noteLabel,
          note: val.note || val.review_note || val.decision_note || '',
        };
      }
      return {
        id: `audit-${key}-${idx}`,
        stage,
        status: String(val ?? ''),
        actorLabel: `${stage} by`,
        actor: '—',
        at: null,
        noteLabel: `${stage} Note`,
        note: '',
      };
    });
  }

  const statusNorm = String(row?.status || '').trim().toLowerCase();
  const reviewStage = statusNorm === 'approved' ? 'Approved' : statusNorm === 'rejected' ? 'Rejected' : 'Manager Review';
  return [
    {
      id: 'submitted',
      stage: 'Submitted',
      status: 'submitted',
      actorLabel: 'Submitted by',
      actor: row?.submitted_by_name || '—',
      at: row?.submitted_at || row?.created_at || null,
      noteLabel: 'Submission Note',
      note: row?.description || '',
    },
    {
      id: 'reviewed',
      stage: reviewStage,
      status: statusNorm || 'pending',
      actorLabel: statusNorm === 'approved' ? 'Approved by' : statusNorm === 'rejected' ? 'Rejected by' : 'Reviewer',
      actor: row?.reviewed_by_name || (statusNorm === 'pending' || !statusNorm ? 'Awaiting Branch Manager' : '—'),
      at: row?.reviewed_at || null,
      noteLabel: statusNorm === 'rejected' ? 'Rejection Note' : 'Approval Note',
      note: row?.review_note || row?.decision_note || '',
    },
  ];
}

export function BankOutflowTable({ rows, onViewDetails, renderExtraActions, emptyMessage = 'No bank outflows recorded.' }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[46rem] border-collapse text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="border-b border-r border-slate-200 px-3 py-2.5">Business Date</th>
            <th className="border-b border-r border-slate-200 px-3 py-2.5">Transaction Type</th>
            <th className="border-b border-r border-slate-200 px-3 py-2.5">Payee</th>
            <th className="border-b border-r border-slate-200 px-3 py-2.5">Amount</th>
            <th className="border-b border-r border-slate-200 px-3 py-2.5">Status</th>
            <th className="border-b border-slate-200 px-3 py-2.5 text-center">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row?.id ?? row?.bank_transaction_id ?? idx} className="border-b border-slate-100 last:border-b-0 hover:bg-teal-50/30">
              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5 text-slate-600">
                {formatDate(row?.business_date || row?.submitted_at || row?.created_at)}
              </td>
              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5 font-semibold text-slate-800">
                {humanizeKey(row?.transaction_type)}
              </td>
              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5 text-slate-700">
                {row?.payee_name || '—'}
              </td>
              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5 font-bold tabular-nums text-rose-700">
                {formatCurrency(row?.amount)}
              </td>
              <td className="whitespace-nowrap border-r border-slate-100 px-3 py-2.5">
                <OutflowStatusBadge value={row?.status || 'approved'} />
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-center">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onViewDetails(row)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Details
                  </button>
                  {renderExtraActions ? renderExtraActions(row) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BankOutflowDetailsModal({ outflow, onClose }) {
  const [proofModal, setProofModal] = useState({ open: false, loading: false, error: '', url: '' });

  if (!outflow) return null;

  const auditEntries = buildWorkflowAuditEntries(outflow);
  const proofTarget = outflow.payment_proof_endpoint || outflow.id;

  const handleOpenProofModal = async () => {
    if (!proofTarget || proofModal.loading) return;
    setProofModal({ open: true, loading: true, error: '', url: '' });
    try {
      const res = await getBranchBankOutflowPaymentProof(proofTarget);
      const data = res?.data ?? res;
      if (!data?.payment_proof_url) {
        throw new Error('Payment proof URL was not returned.');
      }
      setProofModal({ open: true, loading: false, error: '', url: data.payment_proof_url });
    } catch (err) {
      setProofModal({ open: true, loading: false, error: err.message || 'Unable to load payment proof.', url: '' });
    }
  };

  const detailFields = [
    { label: 'Payee Name', value: outflow.payee_name || '—' },
    { label: 'Destination Account Number', value: outflow.destination_account_number || '—', mono: true },
    { label: 'UTR Number', value: outflow.utr_number || '—', mono: true },
    { label: 'Business Date', value: formatDate(outflow.business_date) },
    { label: 'Bank Balance After', value: formatCurrency(outflow.bank_balance_after) },
    { label: 'Description', value: outflow.description || '—' },
  ];

  return (
    <>
      <div
      className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bank-outflow-details-title"
        className="my-auto max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Bank Outflow Details</p>
            <h2 id="bank-outflow-details-title" className="mt-1 text-xl font-black text-slate-900">
              {humanizeKey(outflow.transaction_type)}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <OutflowStatusBadge value={outflow.status || 'approved'} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close outflow details"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-rose-700">Outflow Amount</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-rose-700">{formatCurrency(outflow.amount)}</p>
          </div>
          {proofTarget && (
            <button
              type="button"
              onClick={() => void handleOpenProofModal()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50"
            >
              <FileImage className="h-4 w-4" />
              View Payment Proof
            </button>
          )}
        </div>

        {/* Transfer & Account Details */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-600">
            Transfer &amp; Account Details
          </h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            {detailFields.map((f) => (
              <div key={f.label} className="min-w-0 rounded-lg border border-slate-200/80 bg-white p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{f.label}</dt>
                <dd className={`mt-1 break-words text-sm font-semibold text-slate-800 ${f.mono ? 'font-mono' : ''}`}>
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Workflow Audit Map */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="mb-4 text-xs font-black uppercase tracking-wider text-slate-600">
            Workflow Audit
          </h3>

          <div className="space-y-0">
            {auditEntries.map((entry, idx) => {
              const s = String(entry.status || '').toLowerCase();
              const isApproved = /approved|accepted/.test(s);
              const isRejected = /rejected|returned/.test(s);
              const isSubmitted = /submitted/.test(s);
              const isPending = /pending|awaiting/.test(s);
              const Icon = isApproved
                ? CheckCheck
                : isRejected
                  ? XCircle
                  : isSubmitted
                    ? Send
                    : isPending
                      ? Clock
                      : idx === 0
                        ? BadgeCheck
                        : Activity;
              const badgeClass = isApproved
                ? 'bg-emerald-100 text-emerald-700'
                : isRejected
                  ? 'bg-rose-100 text-rose-700'
                  : isSubmitted
                    ? 'bg-sky-100 text-sky-700'
                    : 'bg-amber-100 text-amber-700';
              const stepNumber = String(idx + 1).padStart(2, '0');
              const isLast = idx === auditEntries.length - 1;
              const formattedTime = formatAuditDateTime(entry.at);

              return (
                <div key={entry.id} className="flex items-stretch gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${badgeClass}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    {!isLast && <span className="my-1.5 w-px flex-1 min-h-6 bg-slate-200" />}
                  </div>

                  <div className={`flex flex-1 flex-wrap items-start justify-between gap-2 ${isLast ? 'pb-1' : 'pb-5'}`}>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {stepNumber}. {entry.stage}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {entry.actorLabel}: <span className="font-medium text-slate-800">{entry.actor}</span>
                      </p>
                      {formattedTime && (
                        <p className="mt-0.5 text-xs text-slate-400">{formattedTime}</p>
                      )}
                    </div>
                    {entry.status && <OutflowStatusBadge value={entry.status} />}
                  </div>
                </div>
              );
            })}
          </div>

          {auditEntries.some((e) => e.note) && (
            <div className="mt-4 border-t border-slate-200 pt-4">
              <h4 className="mb-3 text-xs font-bold text-slate-700">Notes</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                {auditEntries
                  .filter((e) => e.note)
                  .map((e) => (
                    <div key={`${e.id}-note`} className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-400">{e.noteLabel}</p>
                      <p className="mt-0.5 break-words text-sm font-semibold text-slate-800">{e.note}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>

      {proofModal.open && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setProofModal({ open: false, loading: false, error: '', url: '' });
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-proof-modal-title"
            className="my-auto w-full max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Attachment</p>
                <h3 id="payment-proof-modal-title" className="text-lg font-black text-slate-900">
                  Payment Proof
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {proofModal.url && (
                  <a
                    href={proofModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
                  >
                    Open in New Tab
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setProofModal({ open: false, loading: false, error: '', url: '' })}
                  aria-label="Close payment proof"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>

            {proofModal.loading ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
                <p className="mt-2 text-xs font-semibold">Loading payment proof...</p>
              </div>
            ) : proofModal.error ? (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
                {proofModal.error}
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={proofModal.url}
                  alt="Bank outflow payment proof"
                  className="max-h-[70vh] w-full rounded-lg bg-white object-contain"
                />
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
