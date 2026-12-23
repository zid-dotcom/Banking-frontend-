import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Eye, Loader2, RefreshCw, X } from 'lucide-react';
import {
  getStaffMyMemberRegistrationApplications,
  resolveMemberRegistrationQrUrl,
} from '../../services/memberRegistrationApiService';
import WorkflowAuditTimeline from './WorkflowAuditTimeline';

const STATUS_TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
];

function unwrapApplications(response) {
  if (Array.isArray(response)) return response;
  return (
    response?.applications ||
    response?.my_applications ||
    response?.pending_applications ||
    response?.approved_applications ||
    response?.items ||
    response?.results ||
    response?.data?.applications ||
    response?.data?.my_applications ||
    response?.data?.items ||
    response?.data?.results ||
    response?.data ||
    []
  );
}

function formatDate(value) {
  if (!value) return '—';
  const raw = String(value);
  const hasTz = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const d = new Date(hasTz || isDateOnly ? raw : `${raw}Z`);
  return Number.isNaN(d.getTime()) ? raw : d.toLocaleString();
}

function formatStatus(value) {
  if (!value) return 'Pending';
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export default function StaffSubmittedMemberRegistrations() {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedApp, setSelectedApp] = useState(null);

  const loadApplications = useCallback(async (status = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await getStaffMyMemberRegistrationApplications(status);
      const list = unwrapApplications(res);
      setApplications(Array.isArray(list) ? list : []);
    } catch (err) {
      setApplications([]);
      setError(err.message || 'Unable to load submitted member registrations.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadApplications(statusFilter);
  }, [loadApplications, statusFilter]);

  return (
    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                statusFilter === tab.id
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadApplications(statusFilter)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          Loading member registrations...
        </div>
      ) : applications.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
          No {statusFilter} member registrations found.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[48rem] border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Application Code</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Full Name</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Phone</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Submitted At</th>
                <th className="border-b border-r border-slate-200 px-3.5 py-3">Status</th>
                <th className="border-b border-slate-200 px-3.5 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app, idx) => {
                const code = app.application_code || app.applicationCode || app.code || '—';
                const name = app.full_name || app.applicant_name || app.member_name || app.name || '—';
                const phone = app.phone || app.phone_number || app.mobile_number || '—';
                const submittedAt = app.submitted_at || app.created_at || app.application_date;
                const status = app.status || app.payment_status || app.application_status || statusFilter;
                return (
                  <tr key={code !== '—' ? code : idx} className="hover:bg-teal-50/30">
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-mono text-xs font-bold text-teal-800">
                      {code}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-800">
                      {name}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 text-slate-600">
                      {phone}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 text-slate-600">
                      {formatDate(submittedAt)}
                    </td>
                    <td className="whitespace-nowrap border-r border-slate-100 px-3.5 py-3 font-semibold text-slate-700">
                      {formatStatus(status)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedApp(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedApp && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedApp(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="my-auto max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Member Registration Details</p>
                <h3 className="mt-1 text-lg font-black text-slate-900">
                  {selectedApp.application_code || selectedApp.full_name || 'Application'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {(() => {
              const qrRaw = selectedApp.payment_proof_url || selectedApp.receipt_url || selectedApp.payment_qr_url;
              const resolved = qrRaw ? resolveMemberRegistrationQrUrl(qrRaw) : '';
              if (!resolved) return null;
              return (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Payment Receipt</p>
                  <img src={resolved} alt="Payment receipt" className="max-h-60 rounded-lg border border-slate-200 bg-white object-contain" />
                </div>
              );
            })()}

            <dl className="grid gap-3 sm:grid-cols-2">
              {Object.entries(selectedApp)
                .filter(([k, v]) => k !== 'workflow_audit' && k !== 'workflowAudit' && v !== null && v !== undefined && v !== '' && typeof v !== 'object')
                .map(([key, value]) => (
                  <div key={key} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {key.replace(/[_-]+/g, ' ')}
                    </dt>
                    <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
                      {key.endsWith('_at') ? formatDate(value) : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>

            {(selectedApp.workflow_audit || selectedApp.workflowAudit) && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h4 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-600">Workflow Audit</h4>
                <WorkflowAuditTimeline audit={selectedApp.workflow_audit || selectedApp.workflowAudit} />
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
