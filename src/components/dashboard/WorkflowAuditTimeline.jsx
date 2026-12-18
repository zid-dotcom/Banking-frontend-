import { AlertCircle, BadgeCheck, Clock3 } from 'lucide-react';

function hasValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasValue);
  if (typeof value === 'object') return Object.values(value).some(hasValue);
  return true;
}

function getAuditEntries(value, fallbackCreatedAt) {
  if (Array.isArray(value)) {
    return value.filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry));
  }
  if (!value || typeof value !== 'object') return [];
  if (value.stage || value.decision || value.reviewed_by || value.reviewedBy) return [value];

  const entries = [];
  const addEntry = (stage, decision, reviewer, reviewedAt, note, eventMarker) => {
    if (![reviewer, reviewedAt, note, eventMarker].some(hasValue)) return;
    entries.push({ stage, decision, reviewed_by: reviewer, reviewed_at: reviewedAt, note });
  };

  const submittedBy = value.submitted_by || value.submittedBy;
  const submittedAt = value.submitted_at || value.submittedAt;
  addEntry(
    'submission',
    'submitted',
    submittedBy,
    submittedAt || fallbackCreatedAt,
    value.submission_note,
    submittedBy || submittedAt,
  );
  addEntry(
    'cashier',
    'received',
    value.cash_received_by || value.cashReceivedBy,
    value.cash_received_at || value.cashReceivedAt,
    value.cash_received_note,
  );
  addEntry(
    'cashier',
    'reviewed',
    value.cashier_reviewed_by || value.cashierReviewedBy,
    value.cashier_reviewed_at || value.cashierReviewedAt,
    value.cashier_review_note,
  );
  addEntry(
    'accountant',
    'reviewed',
    value.payment_reviewed_by || value.paymentReviewedBy,
    value.payment_reviewed_at || value.paymentReviewedAt,
    value.payment_review_note,
  );
  addEntry(
    'district',
    'forwarded',
    value.district_forwarded_by || value.districtForwardedBy,
    value.district_forwarded_at || value.districtForwardedAt,
  );
  addEntry(
    'district',
    'verified',
    value.district_verified_by || value.districtVerifiedBy,
    value.district_verified_at || value.districtVerifiedAt,
    value.district_verification_note,
  );
  addEntry(
    'branch_manager',
    'forwarded',
    value.branch_forwarded_to_manager_by || value.branchForwardedToManagerBy,
    value.branch_forwarded_to_manager_at || value.branchForwardedToManagerAt,
  );
  addEntry(
    'manager',
    value.final_decision_status || value.finalDecisionStatus || 'reviewed',
    value.final_decision_by || value.finalDecisionBy,
    value.final_decision_at || value.finalDecisionAt,
    value.final_decision_note || value.finalDecisionNote,
    value.final_decision_status || value.finalDecisionStatus,
  );
  return entries;
}

function formatColumnLabel(value) {
  return String(value)
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStageLabel(stage) {
  const normalizedStage = String(stage || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (!normalizedStage) return 'Workflow Review';
  if (normalizedStage === 'submission' || normalizedStage === 'submitted') return 'Application Submitted';
  if (normalizedStage === 'cashier') return 'Cashier Review';
  if (normalizedStage === 'accountant') return 'Accountant Review';
  if (normalizedStage === 'manager' || normalizedStage === 'branch manager') return 'Branch Manager Review';
  if (normalizedStage === 'district') return 'District Review';
  const label = formatColumnLabel(normalizedStage);
  return /\breview\b/i.test(label) ? label : `${label} Review`;
}

function getDecisionStyle(decision) {
  const normalizedDecision = String(decision || '').toLowerCase().replace(/[_-]+/g, ' ');
  if (/reject|not received|not credited|declined|failed|denied/.test(normalizedDecision)) {
    return { className: 'bg-rose-50 text-rose-700', Icon: AlertCircle };
  }
  if (/approved|received|credited|verified|completed|forwarded|reviewed|submitted/.test(normalizedDecision)) {
    return { className: 'bg-emerald-50 text-emerald-700', Icon: BadgeCheck };
  }
  return { className: 'bg-amber-50 text-amber-700', Icon: Clock3 };
}

function formatAuditDate(value) {
  if (!hasValue(value)) return '';
  const timestamp = typeof value === 'string' ? value.trim() : value;
  const hasTimezone = typeof timestamp === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp);
  const dateValue = typeof timestamp === 'string' && !hasTimezone ? `${timestamp}Z` : timestamp;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return String(value);
  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(date).replace(/\b(am|pm)\b/i, (period) => period.toUpperCase());
  return formattedDate;
}

export default function WorkflowAuditTimeline({ value, fallbackCreatedAt }) {
  const entries = getAuditEntries(value, fallbackCreatedAt);
  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">No workflow audit records are available.</p>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <h4 className="text-base font-bold text-slate-900">Application Approval History</h4>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
          {entries.length} {entries.length === 1 ? 'stage' : 'stages'} recorded
        </span>
      </header>
      <ol className="space-y-5">
        {entries.map((entry, index) => {
          const reviewer = entry.reviewed_by
            || entry.reviewedBy
            || entry.forwarded_by
            || entry.forwardedBy
            || entry.actor;
          const reviewerName = typeof reviewer === 'string'
            ? reviewer
            : reviewer?.name || reviewer?.full_name;
          const username = reviewer?.username;
          const staffCode = reviewer?.staff_code || reviewer?.staffCode;
          const role = reviewer?.role || reviewer?.role_name || reviewer?.staff_role?.name;
          const roleCode = reviewer?.role_code || reviewer?.roleCode || reviewer?.staff_role?.code;
          const decision = entry.decision || entry.status;
          const decisionStyle = hasValue(decision) ? getDecisionStyle(decision) : null;
          const DecisionIcon = decisionStyle?.Icon;
          const reviewedAt = entry.reviewed_at
            || entry.reviewedAt
            || entry.forwarded_at
            || entry.forwardedAt
            || entry.created_at;
          const note = entry.note || entry.review_note || entry.reason;
          const decisionText = String(decision || '').toLowerCase();
          const actorLabel = decisionText.includes('submitted')
            ? 'Submitted by'
            : decisionText.includes('forwarded')
              ? 'Forwarded by'
              : 'Reviewed by';
          return (
            <li
              key={`${entry.stage || 'stage'}-${reviewedAt || index}`}
              className="relative pl-9"
            >
              {index < entries.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-[-1.5rem] left-[0.7rem] top-7 w-px bg-slate-200" />
              )}
              <span className={`absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full ${
                decisionStyle?.className || 'bg-teal-50 text-teal-700'
              }`}>
                {DecisionIcon ? <DecisionIcon className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />}
              </span>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h5 className="text-sm font-bold text-slate-900">{getStageLabel(entry.stage)}</h5>
                {decisionStyle && (
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${decisionStyle.className}`}>
                    {formatColumnLabel(decision)}
                  </span>
                )}
              </div>
              {(reviewerName || username || staffCode || role || roleCode) && (
                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  {reviewerName && (
                    <p>
                      <span className="font-semibold">{actorLabel} </span>
                      <span className="font-bold text-slate-800">{reviewerName}</span>
                    </p>
                  )}
                  {(username || staffCode) && (
                    <p>
                      {username && <span>Username: {username}</span>}
                      {username && staffCode && <span> · </span>}
                      {staffCode && <span>Staff Code: {staffCode}</span>}
                    </p>
                  )}
                  {(role || roleCode) && (
                    <p>
                      <span>Role: {role || roleCode}</span>
                      {role && roleCode && <span> ({roleCode})</span>}
                    </p>
                  )}
                </div>
              )}
              {hasValue(reviewedAt) && (
                <p className="mt-1 text-xs text-slate-600">{formatAuditDate(reviewedAt)}</p>
              )}
              {hasValue(note) && (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <span className="font-semibold">Note: </span>{String(note)}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
