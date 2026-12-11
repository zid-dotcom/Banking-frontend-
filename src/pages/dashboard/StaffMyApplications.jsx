import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Coins, Eye, FileText, Loader2, PiggyBank, RefreshCw, TrendingUp, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StaffPageBanner from '../../components/dashboard/StaffPageBanner';
import WorkflowAuditTimeline from '../../components/dashboard/WorkflowAuditTimeline';
import { getStaffMyMemberRegistrationApplications } from '../../services/memberRegistrationApiService';
import { getStaffMySavingsApplications } from '../../services/staffAccountApplicationApiService';
import { getStaffMyShareApplications } from '../../services/shareApplicationService';
import { resolveMemberRegistrationQrUrl } from '../../services/memberRegistrationApiService';
import { getStaffMyInvestmentEnrollments } from '../../services/investmentEnrollmentApiService';
import mintInvestmentGrowthIllustration from '../../assets/Mint Investment Growth Illustration.png';
import branchMemberRegistryIllustration from '../../assets/Branch Member Registry Illustration.png';
import cooperativeSavingsGrowthBanner from '../../assets/Cooperative Savings Bank Growth Banner.webp';
import glossyBankGrowthIllustration from '../../assets/Glossy Bank Growth Illustration.png';

const APPLICATION_TYPES = [
  { id: 'member', label: 'Member Registrations', icon: UserPlus, path: 'member-registrations' },
  { id: 'savings', label: 'Savings Applications', icon: PiggyBank, path: 'savings' },
  { id: 'shares', label: 'Share Application', icon: Coins, path: 'shares' },
  { id: 'investment', label: 'Investment Enrollments', icon: TrendingUp, path: 'investments' },
];

const APPLICATION_STATUSES = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
];

const SUMMARY_FIELDS = [
  {
    id: 'application_code',
    label: 'Application Code',
    keys: [
      'application_code',
      'applicationCode',
      'enrollment_code',
      'share_application_code',
      'application_number',
      'application_no',
      'code',
      'application.application_code',
    ],
  },
  {
    id: 'member_code',
    label: 'Member Code',
    keys: ['member_code', 'user_code', 'member.member_code', 'user.member_code'],
  },
  {
    id: 'applicant_name',
    label: 'Applicant Name',
    keys: [
      'full_name',
      'applicant_name',
      'member_name',
      'customer_name',
      'name',
      'applicant.full_name',
      'applicant.name',
      'member.full_name',
      'member.name',
      'customer.full_name',
    ],
  },
  {
    id: 'scheme_code',
    label: 'Scheme Code',
    keys: ['scheme_code', 'scheme.scheme_code', 'scheme.code'],
  },
  {
    id: 'scheme_name',
    label: 'Investment Scheme',
    keys: ['scheme_name', 'scheme.name', 'product_name'],
  },
  {
    id: 'payment_frequency',
    label: 'Frequency',
    keys: ['payment_frequency', 'frequency'],
  },
  {
    id: 'deposit_amount',
    label: 'Amount',
    keys: ['contribution_amount', 'installment_amount', 'deposit_amount', 'amount'],
  },
  {
    id: 'share_number',
    label: 'Share Number',
    keys: ['share_number', 'share_no', 'share_code'],
  },
  {
    id: 'number_of_shares',
    label: 'Number of Shares',
    keys: ['number_of_shares', 'shares_count', 'quantity'],
  },
  {
    id: 'payment_method',
    label: 'Payment Method',
    keys: ['payment_method'],
  },
  {
    id: 'phone',
    label: 'Phone Number',
    keys: [
      'phone',
      'phone_number',
      'mobile',
      'mobile_number',
      'contact_number',
      'applicant.phone',
      'applicant.phone_number',
      'member.phone',
      'contact.phone_number',
    ],
  },
  {
    id: 'submitted_at',
    label: 'Submitted At',
    keys: [
      'submitted_at',
      'application_date',
      'created_at',
      'created_on',
      'workflow_audit.submitted_at',
      'workflow_audit.created_at',
    ],
  },
  {
    id: 'status',
    label: 'Status',
    keys: [
      'status',
      'payment_status',
      'application_status',
      'workflow_status',
      'workflow_audit.status',
      'workflow_audit.final_decision_status',
    ],
  },
];

function getApplicationsResponse(response) {
  if (Array.isArray(response)) return response;
  return response?.applications
    || response?.my_applications
    || response?.enrollments
    || response?.pending_enrollments
    || response?.approved_enrollments
    || response?.investment_enrollments
    || response?.shares
    || response?.my_shares
    || response?.share_applications
    || response?.my_share_applications
    || response?.pending_applications
    || response?.pending_shares
    || response?.pending_share_applications
    || response?.approved_applications
    || response?.approved_shares
    || response?.approved_share_applications
    || response?.items
    || response?.results
    || response?.data?.applications
    || response?.data?.my_applications
    || response?.data?.enrollments
    || response?.data?.pending_enrollments
    || response?.data?.approved_enrollments
    || response?.data?.investment_enrollments
    || response?.data?.shares
    || response?.data?.my_shares
    || response?.data?.share_applications
    || response?.data?.my_share_applications
    || response?.data?.pending_applications
    || response?.data?.pending_shares
    || response?.data?.pending_share_applications
    || response?.data?.approved_applications
    || response?.data?.approved_shares
    || response?.data?.approved_share_applications
    || response?.data;
}

function flattenApplication(application, parentKey = '', result = {}) {
  Object.entries(application || {}).forEach(([key, value]) => {
    const columnKey = parentKey ? `${parentKey}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenApplication(value, columnKey, result);
    } else {
      result[columnKey] = value;
    }
  });
  return result;
}

function flattenApplicationDetails(application) {
  const flattened = flattenApplication(application);
  const workflowAudit = application?.workflow_audit || application?.workflowAudit;
  if (workflowAudit) {
    Object.keys(flattened)
      .filter((key) => key.startsWith('workflow_audit.') || key.startsWith('workflowAudit.'))
      .forEach((key) => delete flattened[key]);
    flattened.workflow_audit = workflowAudit;
  }
  return flattened;
}

function formatColumnLabel(key) {
  return key
    .replace(/\./g, ' / ')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function hasApplicationValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.some(hasApplicationValue);
  if (typeof value === 'object') return Object.values(value).some(hasApplicationValue);
  return true;
}

function formatCellValue(value, key) {
  if (!hasApplicationValue(value)) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ');
  if (
    /(^|\.)(deposit_amount|amount|paid_amount|amount_paid|installment_amount|total_amount|total_amount_paid|total_paid)$/i.test(key)
    && Number.isFinite(Number(value))
  ) {
    return formatPaymentAmount(value);
  }
  if ((key.endsWith('_at') || key.endsWith('_on')) && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function getSummaryValue(application, field) {
  for (const key of field.keys) {
    if (hasApplicationValue(application[key])) return application[key];
  }
  return undefined;
}

function getDetailSection(key) {
  const normalizedKey = key.toLowerCase();
  if (/workflow|audit|history|submitted_by|reviewed_by|forwarded|created_by|updated_by/.test(normalizedKey)) {
    return 'Workflow Audit Information';
  }
  if (/payment|fee|amount|credited|transaction|receipt/.test(normalizedKey)) {
    return 'Payment Information';
  }
  if (/full_name|applicant|member_name|customer_name|phone|mobile|email|address|date_of_birth|gender|aadhaar|aadhar|pan|nominee/.test(normalizedKey)) {
    return 'Applicant Information';
  }
  return 'Application Details';
}

function formatDetailValue(value, key) {
  if (Array.isArray(value)) {
    return value.some((item) => item && typeof item === 'object')
      ? JSON.stringify(value, null, 2)
      : value.join(', ');
  }
  if (value && typeof value === 'object') return JSON.stringify(value, null, 2);
  return formatCellValue(value, key);
}

function formatPaymentDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN');
}

function formatPaymentAmount(value) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(amount)
    : String(value);
}

function formatPaymentReceiver(receiver) {
  if (!receiver || typeof receiver !== 'object') return receiver || '—';
  const name = receiver.name || receiver.full_name || receiver.username || receiver.staff_code;
  const details = [
    receiver.role,
    receiver.staff_code && receiver.staff_code !== name ? receiver.staff_code : null,
  ].filter(Boolean);
  return [name || receiver.user_id, details.length ? `(${details.join(' · ')})` : null]
    .filter(Boolean)
    .join(' ');
}

function PaymentRecords({ value }) {
  const payments = Array.isArray(value) ? value : [value];
  return (
    <div className="space-y-2">
      {payments.map((payment, index) => {
        if (!payment || typeof payment !== 'object' || Array.isArray(payment)) {
          return (
            <div key={index} className="rounded-lg border border-slate-200 bg-white p-3">
              {String(payment ?? '—')}
            </div>
          );
        }

        const amountKey = ['amount', 'paid_amount', 'installment_amount', 'total_amount']
          .find((key) => payment[key] !== null && payment[key] !== undefined && payment[key] !== '');
        const dateKey = ['paid_at', 'payment_date', 'created_at', 'date']
          .find((key) => payment[key] !== null && payment[key] !== undefined && payment[key] !== '');
        const receiver = payment.received_by || payment.receiver || payment.receivedBy;
        const excludedKeys = new Set([
          'amount',
          'paid_amount',
          'installment_amount',
          'total_amount',
          'paid_at',
          'payment_date',
          'created_at',
          'date',
          'received_by',
          'receiver',
          'receivedBy',
          'installment_number',
        ]);
        const extraFields = Object.entries(payment).filter(([key, fieldValue]) => (
          !excludedKeys.has(key) && hasApplicationValue(fieldValue)
        ));
        const installmentNumber = payment.installment_number;
        return (
          <div
            key={payment.id || payment.payment_id || installmentNumber || index}
            className="rounded-lg border border-slate-200 bg-white p-3"
          >
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-teal-800">
              {installmentNumber ? `Installment ${installmentNumber}` : `Payment ${index + 1}`}
            </p>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {amountKey && (
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Amount</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                    {formatPaymentAmount(payment[amountKey])}
                  </dd>
                </div>
              )}
              {dateKey && (
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Paid at</dt>
                  <dd className="mt-0.5 text-sm text-slate-800">{formatPaymentDate(payment[dateKey])}</dd>
                </div>
              )}
              {receiver && (
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Received by</dt>
                  <dd className="mt-0.5 break-words text-sm text-slate-800">
                    {formatPaymentReceiver(receiver)}
                  </dd>
                </div>
              )}
              {extraFields.map(([key, fieldValue]) => (
                <div key={key}>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">{formatColumnLabel(key)}</dt>
                  <dd className="mt-0.5 break-words text-sm text-slate-800">
                    {formatDetailValue(fieldValue, key)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

export default function StaffMyApplications({
  applicationType = 'member',
  portal = 'staff',
}) {
  const [user] = useState(() => {
    try {
      const storedUser = portal === 'branch_manager'
        ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
        : localStorage.getItem('staff_user');
      return JSON.parse(storedUser || '{}');
    } catch {
      return {};
    }
  });
  const [status, setStatus] = useState('pending');
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [detailsApplication, setDetailsApplication] = useState(null);
  const isMemberApplications = applicationType === 'member';
  const isShareApplications = applicationType === 'shares';
  const isInvestmentApplications = applicationType === 'investment';
  const applicationTypes = portal === 'staff'
    ? APPLICATION_TYPES
    : APPLICATION_TYPES.filter((type) => type.id !== 'shares' && type.id !== 'investment');
  const typeConfig = APPLICATION_TYPES.find((type) => type.id === applicationType) || APPLICATION_TYPES[0];
  const flattenedApplications = useMemo(
    () => applications.map((application) => flattenApplication(application)),
    [applications],
  );
  const summaryFields = useMemo(
    () => SUMMARY_FIELDS.filter((field) => flattenedApplications.some(
      (application) => hasApplicationValue(getSummaryValue(application, field)),
    )),
    [flattenedApplications],
  );
  const detailSections = useMemo(() => {
    if (!detailsApplication) return [];
    const flattened = flattenApplicationDetails(detailsApplication);
    const sections = new Map();
    Object.entries(flattened).forEach(([key, value]) => {
      if (key === 'workflow_audit') return;
      if (!hasApplicationValue(value)) return;
      const section = getDetailSection(key);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push({ key, value });
    });
    const sectionOrder = [
      'Applicant Information',
      'Application Details',
      'Payment Information',
      'Workflow Audit Information',
    ];
    return sectionOrder
      .filter((section) => sections.has(section))
      .map((section) => [section, sections.get(section)]);
  }, [detailsApplication]);
  const activeTab = isMemberApplications
    ? 'my_member_registrations'
    : isShareApplications
      ? 'my_share_applications'
      : isInvestmentApplications
        ? 'my_investment_enrollments'
        : 'my_savings_applications';

  const loadApplications = useCallback(async () => {
    try {
      const response = isMemberApplications
        ? await getStaffMyMemberRegistrationApplications(status)
        : isShareApplications
          ? await getStaffMyShareApplications(status)
          : isInvestmentApplications
            ? await getStaffMyInvestmentEnrollments(status)
            : await getStaffMySavingsApplications(status);
      const list = getApplicationsResponse(response);
      if (!Array.isArray(list)) {
        throw new Error('The my applications response is not a valid list.');
      }
      setApplications(list);
    } catch (requestError) {
      setApplications([]);
      setError(requestError.message || 'Unable to load your applications.');
    } finally {
      setLoading(false);
    }
  }, [isInvestmentApplications, isMemberApplications, isShareApplications, status]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications, refreshVersion]);

  return (
    <DashboardLayout role={portal} user={user} activeTab={activeTab}>
      <div className="space-y-6">
        <StaffPageBanner
          portalLabel={portal === 'branch_manager' ? 'Branch Manager Portal' : 'Staff Portal'}
          moduleLabel="Submitted Applications"
          moduleIcon={FileText}
          title="My Applications"
          description="Track the approval progress, payment verification, and status of applications you submitted."
          chips={[
            { icon: FileText, label: 'Records', value: loading ? '...' : applications.length, mono: true },
            ...((user?.branch?.name || user?.branch_name || user?.office_name)
              ? [{ icon: Building2, label: 'Branch', value: user?.branch?.name || user?.branch_name || user?.office_name }]
              : []),
          ]}
          actions={
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError('');
                setRefreshVersion((version) => version + 1);
              }}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 shadow-xs transition hover:bg-teal-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          }
          imageSrc={
            isInvestmentApplications
              ? mintInvestmentGrowthIllustration
              : isMemberApplications
                ? branchMemberRegistryIllustration
                : isShareApplications
                  ? glossyBankGrowthIllustration
                  : applicationType === 'savings'
                    ? cooperativeSavingsGrowthBanner
                    : null
          }
          imageAlt={
            isInvestmentApplications
              ? 'Mint Investment Growth Illustration'
              : isMemberApplications
                ? 'Branch Member Registry Illustration'
                : isShareApplications
                  ? 'Glossy Bank Growth Illustration'
                  : applicationType === 'savings'
                    ? 'Cooperative Savings Bank Growth Banner'
                    : ''
          }
        />

        <section className="space-y-4">
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2" role="tablist" aria-label="Application type">
            {applicationTypes.map((type) => {
              const Icon = type.icon;
              const selected = type.id === applicationType;
              const pathPrefix = portal === 'branch_manager' ? '/branch-manager' : '/staff';
              const path = `${pathPrefix}/my-applications/${type.path}`;
              return (
                <Link
                  key={type.id}
                  to={path}
                  onClick={() => {
                    if (!selected) {
                      setLoading(true);
                      setError('');
                    }
                  }}
                  role="tab"
                  aria-selected={selected}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                    selected ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  <Icon className="h-4 w-4" /> {type.label}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label={`${typeConfig.label} status`}>
            {APPLICATION_STATUSES.map((item) => {
              const selected = status === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    if (!selected) {
                      setLoading(true);
                      setError('');
                      setStatus(item.id);
                    }
                  }}
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                    selected
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading your {typeConfig.label.toLowerCase()}...
            </div>
          ) : applications.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No {status} {typeConfig.label.toLowerCase()} found.
            </div>
          ) : (
            <>
              <div className="space-y-3 p-3 lg:hidden">
                {applications.map((application, index) => {
                  const key = application.application_code
                    || application.applicationCode
                    || application.code
                    || index;
                  return (
                    <article key={key} className="space-y-4 rounded-2xl border border-slate-200 p-4">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                        {summaryFields.map((field) => (
                          <div key={field.id} className="min-w-0">
                            <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              {field.label}
                            </dt>
                            <dd className="mt-1 break-words text-sm text-slate-800">
                              {formatCellValue(getSummaryValue(flattenedApplications[index], field), field.id)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <button
                        type="button"
                        onClick={() => setDetailsApplication(application)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-4 w-4" /> View Details
                      </button>
                    </article>
                  );
                })}
              </div>
              <div className="hidden lg:block">
                <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      {summaryFields.map((field) => (
                        <th key={field.id} className="border-b border-r border-slate-200 px-3 py-3">
                          {field.label}
                        </th>
                      ))}
                      <th className="border-b border-slate-200 px-3 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((application, index) => {
                      const key = application.application_code
                        || application.applicationCode
                        || application.code
                        || index;
                      return (
                        <tr key={key} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                          {summaryFields.map((field) => {
                            const value = getSummaryValue(flattenedApplications[index], field);
                            const displayValue = formatCellValue(value, field.id);
                            return (
                              <td
                                key={field.id}
                                className="truncate border-b border-r border-slate-200 px-3 py-3 text-slate-700"
                                title={displayValue}
                              >
                                {displayValue}
                              </td>
                            );
                          })}
                          <td className="border-b border-slate-200 px-2 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => setDetailsApplication(application)}
                              className="mx-auto inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> View Details
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
      {detailsApplication && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-application-details-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
                  {typeConfig.label} details
                </p>
                <h2 id="staff-application-details-title" className="mt-1 break-all text-lg font-black text-slate-900">
                  {detailsApplication.application_code
                    || detailsApplication.applicationCode
                    || detailsApplication.application_number
                    || detailsApplication.application_no
                    || detailsApplication.code
                    || 'Application'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailsApplication(null)}
                aria-label="Close application details"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              <div className="space-y-5">
                {detailSections.map(([section, fields]) => (
                  <section key={section}>
                    <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-teal-900">
                      {section}
                    </h3>
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {fields.map(({ key, value }) => {
                        const displayValue = formatDetailValue(value, key);
                        const isPaymentRecords = /(^|\.)(payments|payment_records|payment_history)(\.|$)/i.test(key);
                        const isUrl = typeof value === 'string'
                          && (key.endsWith('_url') || /^https?:\/\//i.test(value));
                        const href = isUrl ? resolveMemberRegistrationQrUrl(value) : '';
                        return (
                          <div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
                            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              {formatColumnLabel(key)}
                            </dt>
                            <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">
                              {isPaymentRecords ? (
                                <PaymentRecords value={value} />
                              ) : href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="break-all font-semibold text-teal-700 underline"
                                >
                                  {displayValue}
                                </a>
                              ) : displayValue}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </section>
                ))}
                <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-4 border-b border-slate-100 pb-3 text-sm font-black text-slate-900 sm:text-base">
                    Workflow Audit Information
                  </h3>
                  <WorkflowAuditTimeline
                    value={detailsApplication.workflow_audit || detailsApplication.workflowAudit}
                    fallbackCreatedAt={detailsApplication.created_at || detailsApplication.createdAt}
                  />
                </section>
                {detailSections.length === 0 && !hasApplicationValue(
                  detailsApplication.workflow_audit || detailsApplication.workflowAudit,
                ) && (
                  <p className="text-sm text-slate-500">No populated details are available for this application.</p>
                )}
              </div>
            </div>
            <footer className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setDetailsApplication(null)}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
