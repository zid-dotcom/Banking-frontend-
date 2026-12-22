import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Loader2, RefreshCw, Search, X } from 'lucide-react';
import {
  getSuperAdminApprovedMemberApplications,
  updateSuperAdminApprovedMemberReferralCode,
} from '../../services/memberRegistrationApiService';
import { ApprovedMemberDetails } from '../../pages/dashboard/BranchManagerAllMembers';

const PAGE_LIMIT = 10;

function getMemberCode(member) {
  return String(member?.member_code || '').trim();
}

function getMemberId(member) {
  return String(member?.member_id ?? member?.id ?? '').trim();
}

function unwrapResponse(response) {
  let payload = response;
  while (payload && !Array.isArray(payload) && typeof payload === 'object' && payload.data !== undefined) {
    payload = payload.data;
  }
  return payload;
}

function extractApprovedMembers(response) {
  const payload = unwrapResponse(response);
  if (Array.isArray(payload)) return { items: payload, total: payload.length };
  const items = payload?.items
    || payload?.members
    || payload?.approved_members
    || payload?.approved_applications
    || payload?.results;
  if (!Array.isArray(items)) {
    throw new Error('The approved member response is not a valid paginated result.');
  }
  return {
    items,
    total: Number(payload.total ?? payload.total_count ?? payload.pagination?.total) || items.length,
  };
}

function getStaffIdentity(staff) {
  if (typeof staff === 'string' || typeof staff === 'number') {
    return { code: '', name: String(staff) };
  }
  if (!staff || typeof staff !== 'object') return { code: '', name: '' };
  return {
    code: staff.staff_code || staff.employee_code || staff.referral_code || staff.code || '',
    name: staff.full_name || staff.staff_name || staff.employee_name || staff.name || staff.username || '',
  };
}

function getCurrentReferral(member) {
  const referral = member.current_referral
    || member.referral_attribution
    || member.referral_staff
    || member.referrer
    || {};
  return {
    code: member.current_referral_code
      || member.referral_staff_code
      || member.referrer_code
      || member.referral_code
      || referral.staff_code
      || referral.employee_code
      || referral.referral_code
      || referral.code
      || '',
    name: member.current_referral_name
      || member.referral_staff_name
      || member.referrer_name
      || member.referral_person_name
      || referral.full_name
      || referral.staff_name
      || referral.name
      || '',
  };
}

function getOriginalSubmittingStaff(member) {
  const staff = member.original_submitting_staff
    || member.original_submitted_by_staff
    || member.original_submitted_by
    || member.submitted_by_staff
    || member.registered_by_staff
    || member.registered_by
    || member.created_by
    || member.submitted_by
    || {};
  const identity = getStaffIdentity(staff);
  return {
    code: member.original_submitting_staff_code
      || member.original_submitted_by_staff_code
      || member.submitted_by_staff_code
      || identity.code,
    name: member.original_submitting_staff_name
      || member.original_submitted_by_staff_name
      || member.submitted_by_staff_name
      || identity.name,
  };
}

export default function SuperAdminApprovedMembersSection({ branchCode = '' }) {
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedMember, setSelectedMember] = useState(null);
  const [detailTab, setDetailTab] = useState('profile');
  const [referralEditMember, setReferralEditMember] = useState(null);
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [referralSaving, setReferralSaving] = useState(false);
  const [referralEditError, setReferralEditError] = useState('');
  const [referralNotice, setReferralNotice] = useState('');
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalizedSearch = searchInput.trim();
      if (normalizedSearch !== search) {
        setPage(1);
        setSearch(normalizedSearch);
        setLoading(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setMembers([]);
    setTotal(0);
    setError('');
    const offset = (page - 1) * PAGE_LIMIT;
    getSuperAdminApprovedMemberApplications({
      branchCode,
      search,
      limit: PAGE_LIMIT,
      offset,
    })
      .then((response) => {
        const { items, total: totalMembers } = extractApprovedMembers(response);
        if (requestId === requestIdRef.current) {
          setMembers(items);
          setTotal(totalMembers);
          setError('');
        }
      })
      .catch((requestError) => {
        if (requestId === requestIdRef.current) {
          setMembers([]);
          setTotal(0);
          setError(requestError.message || 'Unable to load approved members.');
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [branchCode, page, refreshVersion, search]);

  const handleOpenDetails = (member) => {
    setDetailTab('profile');
    setSelectedMember(member);
  };

  const closeDetails = () => {
    setSelectedMember(null);
  };

  const refreshMembers = () => {
    setLoading(true);
    setRefreshVersion((version) => version + 1);
  };

  const handleUpdateReferralCode = async (event, referralCode) => {
    event.preventDefault();
    if (!referralEditMember) return;
    const memberCode = getMemberCode(referralEditMember);
    const normalizedReferralCode = referralCode === null ? null : referralCode.trim();
    if (!memberCode) {
      setReferralEditError('This approved member is missing its member code.');
      return;
    }
    if (normalizedReferralCode !== null && !normalizedReferralCode) {
      setReferralEditError('Enter a staff referral code or choose Clear Referrer.');
      return;
    }

    setReferralSaving(true);
    setReferralEditError('');
    setReferralNotice('');
    try {
      await updateSuperAdminApprovedMemberReferralCode(memberCode, normalizedReferralCode);
      setReferralEditMember(null);
      setReferralCodeInput('');
      setReferralNotice(
        normalizedReferralCode
          ? 'The member referral code was updated.'
          : 'The member referral code was cleared.',
      );
      setLoading(true);
      setRefreshVersion((version) => version + 1);
    } catch (requestError) {
      setReferralEditError(requestError.message || 'Unable to update the member referral code.');
    } finally {
      setReferralSaving(false);
    }
  };

  const handleSearchChange = (event) => {
    setSearchInput(event.target.value);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const lastItem = Math.min(page * PAGE_LIMIT, total);

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900">Approved Members</h2>
            <p className="mt-1 text-sm text-slate-500">
              Search approved registrations and inspect the complete member record.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 sm:w-72">
              <span className="sr-only">Search approved members</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={handleSearchChange}
                maxLength={100}
                placeholder="Search name, member ID, phone..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <button
              type="button"
              onClick={refreshMembers}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 transition hover:bg-teal-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {referralNotice && (
          <div role="status" className="border-b border-emerald-100 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
            {referralNotice}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
            Loading approved members...
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center">
            <p className="text-sm font-medium text-rose-700">{error}</p>
            <button
              type="button"
              onClick={refreshMembers}
              className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
            >
              Try again
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {search ? 'No approved members match your search.' : 'There are no approved members to display.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-left text-sm">
              <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  {[
                    'Member ID',
                    'Full Name',
                    'Phone',
                    'Branch',
                    'Current Referrer',
                    'Original Submitted By',
                    'Approved At',
                  ].map((heading) => (
                    <th key={heading} className="border-b border-r border-slate-200 px-4 py-3 last:border-r-0">
                      {heading}
                    </th>
                  ))}
                  <th className="border-b border-slate-200 px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member, index) => {
                  const memberCode = getMemberCode(member);
                  const memberName = member.full_name || member.member_name || member.name;
                  const memberPhone = member.phone || member.phone_number || member.mobile;
                  const currentReferral = getCurrentReferral(member);
                  const originalSubmitter = getOriginalSubmittingStaff(member);
                  return (
                    <tr key={getMemberId(member) || memberCode || member.application_code || index} className={index % 2 ? 'bg-slate-50/70' : 'bg-white'}>
                      <td className="max-w-40 truncate border-b border-r border-slate-200 px-4 py-3 font-mono text-xs font-bold text-teal-800" title={memberCode || ''}>
                        {memberCode || '—'}
                      </td>
                      <td className="max-w-56 truncate border-b border-r border-slate-200 px-4 py-3 font-semibold text-slate-800" title={memberName || ''}>
                        {memberName || '—'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {memberPhone || '—'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <span className="font-semibold">{member.branch_name || member.office_name || '—'}</span>
                        {member.branch_code && <span className="ml-1 text-xs text-slate-500">({member.branch_code})</span>}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div className="font-semibold">{currentReferral.name || currentReferral.code || '—'}</div>
                        {currentReferral.name && currentReferral.code && (
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{currentReferral.code}</div>
                        )}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        <div className="font-semibold">{originalSubmitter.name || originalSubmitter.code || '—'}</div>
                        {originalSubmitter.name && originalSubmitter.code && (
                          <div className="mt-0.5 font-mono text-xs text-slate-500">{originalSubmitter.code}</div>
                        )}
                      </td>
                      <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                        {member.approved_at || member.approval_date
                          ? new Date(member.approved_at || member.approval_date).toLocaleString()
                          : '—'}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-3 text-center">
                        <div className="flex min-w-40 flex-col items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReferralEditMember(member);
                              setReferralCodeInput(currentReferral.code);
                              setReferralEditError('');
                              setReferralNotice('');
                            }}
                            disabled={!memberCode}
                            title={!memberCode ? 'Member code is unavailable for this record' : undefined}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Update Referral Code
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(member)}
                            disabled={!getMemberId(member)}
                            title={!getMemberId(member) ? 'Member ID is unavailable for this record' : undefined}
                            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && total > 0 && (
          <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {firstItem}–{lastItem} of {total} approved members</span>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setPage((current) => Math.max(1, current - 1));
                }}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <span className="whitespace-nowrap font-semibold">Page {page} of {totalPages}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setPage((current) => Math.min(totalPages, current + 1));
                }}
                disabled={page >= totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </footer>
        )}
      </section>

      {referralEditMember && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/60 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="approved-member-referral-title"
            onSubmit={(event) => handleUpdateReferralCode(event, referralCodeInput)}
            className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="approved-member-referral-title" className="text-lg font-black text-slate-900">
                  Update Referral Code
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Member {getMemberCode(referralEditMember)}. The original submitting staff attribution remains unchanged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReferralEditMember(null)}
                disabled={referralSaving}
                aria-label="Close referral editor"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label htmlFor="approved-member-referral-code" className="block text-sm font-bold text-slate-700">
              Staff referral code
              <input
                id="approved-member-referral-code"
                type="text"
                value={referralCodeInput}
                onChange={(event) => setReferralCodeInput(event.target.value)}
                maxLength={100}
                autoComplete="off"
                placeholder="Enter staff code"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-teal-500"
              />
            </label>
            {referralEditError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {referralEditError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReferralEditMember(null)}
                disabled={referralSaving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={(event) => handleUpdateReferralCode(event, null)}
                disabled={referralSaving}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 disabled:opacity-50"
              >
                {referralSaving ? 'Updating...' : 'Clear Referrer'}
              </button>
              <button
                type="submit"
                disabled={referralSaving}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {referralSaving ? 'Updating...' : 'Update Referrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedMember && (
        <ApprovedMemberDetails
          member={selectedMember}
          activeTab={detailTab}
          onTabChange={setDetailTab}
          onClose={closeDetails}
          audience="super_admin"
        />
      )}
    </>
  );
}
