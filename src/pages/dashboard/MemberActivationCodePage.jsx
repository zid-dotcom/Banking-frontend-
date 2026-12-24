import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  issueMemberActivationCode,
  issueMemberPasswordResetCode,
} from '../../services/memberAuthService';
import {
  getSuperAdminApprovedMemberApplications,
} from '../../services/memberRegistrationApiService';
import { getBranchManagerApprovedMembers } from '../../services/branchManagerApprovedMemberService';
import { getOffices } from '../../services/superadminApiService';

const PAGE_LIMIT = 10;

function getActivationResult(response) {
  const result = response?.data || response;
  const activationCode = result?.activation_code
    ?? result?.activationCode
    ?? result?.reset_code
    ?? result?.resetCode
    ?? result?.one_time_code
    ?? result?.code;
  const message = result?.message || response?.message || response?.detail;

  return {
    code: activationCode === undefined || activationCode === null ? '' : String(activationCode),
    message: typeof message === 'string' ? message : '',
  };
}

function getApprovedMembers(response) {
  const members = Array.isArray(response)
    ? response
    : response?.approved_members
      || response?.approved_applications
      || response?.applications
      || response?.items
      || response?.results
      || response?.data?.approved_members
      || response?.data?.approved_applications
      || response?.data?.applications
      || response?.data;

  if (!Array.isArray(members)) {
    throw new Error('The approved member response is not a valid array.');
  }
  return members;
}

function getMemberValue(member, ...keys) {
  for (const key of keys) {
    const value = member?.[key] ?? member?.member?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

export default function MemberActivationCodePage({ portal = 'super_admin' }) {
  const [user] = useState(() => {
    const storageKeys = portal === 'super_admin'
      ? ['superadmin_user']
      : portal === 'branch_manager'
        ? ['branch_user', 'branch_manager_user', 'staff_user']
        : ['staff_user'];
    for (const key of storageKeys) {
      try {
        const storedUser = localStorage.getItem(key);
        if (storedUser) return JSON.parse(storedUser);
      } catch {
        continue;
      }
    }
    return {};
  });
  const roleName = [
    user?.staff_role?.name,
    user?.role_name,
    user?.account_role,
    user?.role,
    user?.staff_role_name,
    user?.staff_role?.role_name,
    user?.role_code,
    user?.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  const isBranchManager = portal === 'branch_manager'
    || (portal === 'staff' && roleName.includes('branch manager'));
  const canIssuePasswordResetCode = isBranchManager || portal === 'super_admin';
  const shouldIssuePasswordResetCode = (member) => (
    canIssuePasswordResetCode && getMemberValue(member, 'member_password_set') === true
  );
  const [memberCode, setMemberCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [approvedMembers, setApprovedMembers] = useState([]);
  const [approvedSearchQuery, setApprovedSearchQuery] = useState('');
  const [superAdminSearchInput, setSuperAdminSearchInput] = useState('');
  const [superAdminSearch, setSuperAdminSearch] = useState('');
  const [membersLoading, setMembersLoading] = useState(isBranchManager);
  const [membersError, setMembersError] = useState('');
  const [issuingMemberCode, setIssuingMemberCode] = useState('');
  const [activationResults, setActivationResults] = useState({});
  const [memberToConfirm, setMemberToConfirm] = useState(null);
  const [successPopup, setSuccessPopup] = useState(null);
  const [codeCopyMessage, setCodeCopyMessage] = useState('');
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(portal === 'super_admin');
  const [branchError, setBranchError] = useState('');
  const [selectedBranchCode, setSelectedBranchCode] = useState('');
  const [superAdminMembers, setSuperAdminMembers] = useState([]);
  const [superAdminLoading, setSuperAdminLoading] = useState(portal === 'super_admin');
  const [superAdminError, setSuperAdminError] = useState('');
  const [superAdminTotal, setSuperAdminTotal] = useState(0);
  const [superAdminPage, setSuperAdminPage] = useState(1);
  const [superAdminRefreshVersion, setSuperAdminRefreshVersion] = useState(0);

  const loadApprovedMembers = useCallback(async (showLoading = true) => {
    if (showLoading) setMembersLoading(true);
    try {
      const response = await getBranchManagerApprovedMembers({ limit: PAGE_LIMIT, offset: 0 });
      setApprovedMembers(getApprovedMembers(response));
      setMembersError('');
    } catch (requestError) {
      setMembersError(requestError.message || 'Unable to load approved members.');
    } finally {
      setMembersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isBranchManager) return undefined;
    let active = true;

    getBranchManagerApprovedMembers({ limit: PAGE_LIMIT, offset: 0 })
      .then((response) => {
        if (active) {
          setApprovedMembers(getApprovedMembers(response));
          setMembersError('');
        }
      })
      .catch((requestError) => {
        if (active) setMembersError(requestError.message || 'Unable to load approved members.');
      })
      .finally(() => {
        if (active) setMembersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isBranchManager]);

  useEffect(() => {
    if (portal !== 'super_admin') return undefined;
    let active = true;

    getOffices({ office_type: 'branch' })
      .then((offices) => {
        if (active) {
          setBranches(
            offices
              .filter((office) => office.code)
              .sort((first, second) => String(first.name || '').localeCompare(String(second.name || ''))),
          );
        }
      })
      .catch((requestError) => {
        if (active) setBranchError(requestError.message || 'Unable to load branch offices.');
      })
      .finally(() => {
        if (active) setBranchLoading(false);
      });

    return () => {
      active = false;
    };
  }, [portal]);

  useEffect(() => {
    if (portal !== 'super_admin') return undefined;
    const timer = window.setTimeout(() => {
      const normalizedSearch = superAdminSearchInput.trim();
      if (normalizedSearch !== superAdminSearch) {
        setSuperAdminSearch(normalizedSearch);
        setSuperAdminPage(1);
        setSuperAdminLoading(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [portal, superAdminSearch, superAdminSearchInput]);

  useEffect(() => {
    if (portal !== 'super_admin') return undefined;
    let active = true;

    getSuperAdminApprovedMemberApplications({
      branchCode: selectedBranchCode,
      search: superAdminSearch,
      limit: PAGE_LIMIT,
      offset: (superAdminPage - 1) * PAGE_LIMIT,
    })
      .then((response) => {
        const payload = response?.data && typeof response.data === 'object'
          ? response.data
          : response;
        if (!Array.isArray(payload?.items)) {
          throw new Error('The approved member response is not a valid paginated result.');
        }
        if (active) {
          setSuperAdminMembers(payload.items);
          setSuperAdminTotal(Number(payload.total) || 0);
          setSuperAdminError('');
        }
      })
      .catch((requestError) => {
        if (active) setSuperAdminError(requestError.message || 'Unable to load approved members.');
      })
      .finally(() => {
        if (active) setSuperAdminLoading(false);
      });

    return () => {
      active = false;
    };
  }, [portal, selectedBranchCode, superAdminPage, superAdminRefreshVersion, superAdminSearch]);

  const handleIssueForMember = async (member, memberKey) => {
    const memberCode = getMemberValue(
      member,
      'member_code',
      'memberCode',
      'user_code',
      'application_code',
      'applicationCode',
      'code',
    );
    if (!memberCode) return;

    const isPasswordReset = shouldIssuePasswordResetCode(member);
    setIssuingMemberCode(memberKey);
    setActivationResults((current) => ({ ...current, [memberKey]: null }));
    try {
      const response = isPasswordReset
        ? await issueMemberPasswordResetCode(String(memberCode))
        : await issueMemberActivationCode(String(memberCode));
      setSuccessPopup({
        ...getActivationResult(response),
        isPasswordReset,
        memberName: getMemberValue(member, 'full_name', 'member_name', 'name') || 'Member',
      });
      setCodeCopyMessage('');
      setActivationResults((current) => ({
        ...current,
        [memberKey]: {
          ...getActivationResult(response),
          error: '',
          isPasswordReset,
        },
      }));
    } catch (requestError) {
      setActivationResults((current) => ({
        ...current,
        [memberKey]: {
          error: requestError.message || (
            isPasswordReset
              ? 'Unable to issue a member password reset code.'
              : 'Unable to issue a member activation code.'
          ),
        },
      }));
    } finally {
      setIssuingMemberCode('');
    }
  };

  const confirmIssueForMember = async () => {
    if (!memberToConfirm) return;
    await handleIssueForMember(memberToConfirm.member, memberToConfirm.key);
    setMemberToConfirm(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const normalizedMemberCode = memberCode.trim();
    if (!normalizedMemberCode) {
      setError('Enter a member code.');
      setResult(null);
      return;
    }

    setSubmitting(true);
    setError('');
    setResult(null);
    try {
      const response = await issueMemberActivationCode(normalizedMemberCode);
      setResult(getActivationResult(response));
      setMemberCode('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to issue a member activation code.');
    } finally {
      setSubmitting(false);
    }
  };

  const portalLabel = portal === 'super_admin'
    ? 'Super Admin'
    : isBranchManager
      ? 'Branch Manager'
      : 'Branch Manager';
  const showApprovedMembers = isBranchManager || portal === 'super_admin';
  const listedMembers = portal === 'super_admin' ? superAdminMembers : approvedMembers;
  const normalizedApprovedSearch = approvedSearchQuery.trim().toLowerCase();
  const hasActiveApprovedSearch = portal === 'super_admin'
    ? Boolean(superAdminSearch.trim())
    : Boolean(normalizedApprovedSearch);
  const filteredMembers = isBranchManager && normalizedApprovedSearch
    ? listedMembers.filter((member) => JSON.stringify(member).toLowerCase().includes(normalizedApprovedSearch))
    : listedMembers;
  const listLoading = portal === 'super_admin' ? superAdminLoading : membersLoading;
  const listError = portal === 'super_admin' ? superAdminError : membersError;
  const totalPages = Math.max(1, Math.ceil(superAdminTotal / PAGE_LIMIT));
  const refreshApprovedMembers = () => {
    if (portal === 'super_admin') {
      setSuperAdminLoading(true);
      setSuperAdminRefreshVersion((current) => current + 1);
      return;
    }
    loadApprovedMembers();
  };

  return (
    <DashboardLayout role={portal} user={user} activeTab="member_activation_code">
      <div className="space-y-6">
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{portalLabel} portal</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-900">
            <KeyRound className="h-6 w-6 text-teal-700" /> Member Activation Code
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {portal === 'super_admin'
              ? 'Issue a one-time activation code for an approved member. Select a branch to narrow the member list.'
              : 'Issue a one-time activation code for an approved member. Branch Managers can issue codes for members in their branch.'}
          </p>
        </section>

        {showApprovedMembers ? (
          <div className="space-y-6">
            {portal === 'super_admin' && (
              <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <label htmlFor="activation-approved-members-branch" className="text-sm font-bold text-slate-700">
                  Filter by branch office
                </label>
                <div className="w-full sm:max-w-sm">
                  {branchLoading ? (
                    <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
                      Loading branch offices...
                    </div>
                  ) : branchError ? (
                    <span role="alert" className="block text-xs font-medium text-rose-700 sm:text-right">{branchError}</span>
                  ) : (
                    <select
                      id="activation-approved-members-branch"
                      value={selectedBranchCode}
                      onChange={(event) => {
                        setSelectedBranchCode(event.target.value);
                        setSuperAdminPage(1);
                        setSuperAdminLoading(true);
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
                    >
                      <option value="">All Branch Offices</option>
                      {branches.map((branch) => (
                        <option key={branch.code} value={branch.code}>
                          {branch.name || branch.code} ({branch.code})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </section>
            )}
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-900">Approved Members</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {portal === 'super_admin'
                    ? 'Issue an activation code for approved members across branches or filter by branch.'
                    : 'Issue an activation code directly for an approved member in your branch.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {(isBranchManager || portal === 'super_admin') && (
                    <label htmlFor="activation-approved-members-search" className="relative block w-full sm:w-80">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="activation-approved-members-search"
                        type="search"
                        value={portal === 'super_admin' ? superAdminSearchInput : approvedSearchQuery}
                        onChange={(event) => {
                          if (portal === 'super_admin') {
                            setSuperAdminSearchInput(event.target.value);
                          } else {
                            setApprovedSearchQuery(event.target.value);
                          }
                        }}
                        placeholder="Search member code, name, phone, application code"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500"
                      />
                    </label>
                )}
                <button
                    type="button"
                    onClick={refreshApprovedMembers}
                    disabled={listLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-900 disabled:opacity-50"
                >
                    <RefreshCw className={`h-4 w-4 ${listLoading ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
              </div>
            </div>

            {listLoading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-teal-700" /> Loading approved members...
              </div>
            ) : listError ? (
              <div role="alert" className="p-8 text-center text-sm font-medium text-rose-700">
                {listError}
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                {hasActiveApprovedSearch
                  ? 'No approved members match your search.'
                  : 'There are no approved members to display.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className={`w-full border-separate border-spacing-0 text-left text-sm ${
                  portal === 'super_admin' ? 'min-w-[760px]' : 'min-w-[900px]'
                }`}>
                  <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="border-b border-r border-slate-200 px-4 py-3">Application Code</th>
                      <th className="border-b border-r border-slate-200 px-4 py-3">Full Name</th>
                      <th className="border-b border-r border-slate-200 px-4 py-3">Phone Number</th>
                      <th className="border-b border-r border-slate-200 px-4 py-3">Member Code</th>
                      <th className="border-b border-slate-200 px-4 py-3 text-center">
                        {portal === 'super_admin' ? 'Issue Activation Code' : 'Member Code Action'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMembers.map((member, index) => {
                      const memberKey = String(
                        getMemberValue(member, 'application_code', 'applicationCode', 'member_code', 'id')
                        || `approved-member-${index}`,
                      );
                      const isPasswordReset = shouldIssuePasswordResetCode(member);
                      const activationResult = activationResults[memberKey];
                      const memberCode = getMemberValue(
                        member,
                        'member_code',
                        'memberCode',
                        'user_code',
                        'application_code',
                        'applicationCode',
                        'code',
                      );
                      return (
                        <tr key={memberKey} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                          <td className="border-b border-r border-slate-200 px-4 py-3 font-mono text-xs font-bold text-teal-800">
                            {getMemberValue(member, 'application_code', 'applicationCode', 'code') || '—'}
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-800">
                            {getMemberValue(member, 'full_name', 'member_name', 'name') || '—'}
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 text-slate-700">
                            {getMemberValue(member, 'phone', 'phone_number', 'mobile', 'contact_number') || '—'}
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                            {getMemberValue(member, 'member_code', 'memberCode', 'user_code') || '—'}
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3 text-center">
                            {activationResult?.error ? (
                              <p role="alert" className="mb-2 text-xs font-medium text-rose-700">
                                {activationResult.error}
                              </p>
                            ) : activationResult ? (
                              <div role="status" className="mb-2 text-left">
                                <p className="flex items-center justify-center gap-1 text-xs font-bold text-emerald-700">
                                  <CheckCircle2 className="h-4 w-4" />
                                  {activationResult.message || (
                                    activationResult.isPasswordReset
                                      ? 'Password reset code issued.'
                                      : 'Activation code issued.'
                                  )}
                                </p>
                                {activationResult.code && (
                                  <p className="mt-1 rounded-lg bg-emerald-50 px-3 py-2 font-mono text-sm font-black tracking-wider text-emerald-900">
                                    {activationResult.code}
                                  </p>
                                )}
                                {!activationResult.code && (
                                  <p className="mt-1 text-center text-xs text-slate-600">
                                    The API did not include the code in its response.
                                  </p>
                                )}
                              </div>
                            ) : null}
                            <button
                              type="button"
                              disabled={!memberCode || Boolean(issuingMemberCode)}
                              onClick={() => {
                                setSuccessPopup(null);
                                setMemberToConfirm({ member, key: memberKey });
                              }}
                              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {issuingMemberCode === memberKey
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <KeyRound className="h-4 w-4" />}
                              {issuingMemberCode === memberKey
                                ? 'Issuing...'
                                : isPasswordReset
                                  ? 'Password Reset Code'
                                  : 'Issue Code'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {portal === 'super_admin' && !listLoading && !listError && superAdminTotal > 0 && (
              <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing {(superAdminPage - 1) * PAGE_LIMIT + 1}–
                  {Math.min(superAdminPage * PAGE_LIMIT, superAdminTotal)} of {superAdminTotal} approved members
                </span>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSuperAdminLoading(true);
                      setSuperAdminPage((current) => Math.max(1, current - 1));
                    }}
                    disabled={superAdminPage <= 1}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                  <span className="whitespace-nowrap font-semibold">
                    Page {superAdminPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSuperAdminLoading(true);
                      setSuperAdminPage((current) => Math.min(totalPages, current + 1));
                    }}
                    disabled={superAdminPage >= totalPages}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </footer>
            )}
          </section>
          </div>
        ) : (
          <section className="max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-6 flex items-start gap-3">
              <span className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">Issue activation code</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Enter the member code exactly as shown in the approved member record.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label htmlFor="activation-member-code" className="block text-sm font-bold text-slate-700">
                Member Code
                <input
                  id="activation-member-code"
                  name="member_code"
                  type="text"
                  value={memberCode}
                  onChange={(event) => {
                    setMemberCode(event.target.value);
                    setError('');
                    setResult(null);
                  }}
                  placeholder="e.g. MBR-001"
                  autoComplete="off"
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none transition focus:border-teal-500 focus:bg-white"
                />
              </label>

              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {result && (
                <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {result.message || 'Activation code issued.'}
                  </p>
                  {result.code ? (
                    <p className="mt-3 rounded-lg bg-white px-4 py-3 font-mono text-lg font-black tracking-wider">
                      {result.code}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm">
                      The request succeeded, but the API did not include a code in its response.
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {submitting ? 'Issuing Code...' : 'Issue Activation Code'}
              </button>
            </form>
          </section>
        )}
        {memberToConfirm && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="activation-confirm-title"
              aria-describedby="activation-confirm-description"
              className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-2xl sm:p-10"
            >
              <h2 id="activation-confirm-title" className="text-lg font-black text-slate-900">
                {shouldIssuePasswordResetCode(memberToConfirm.member)
                  ? 'Issue password reset code?'
                  : 'Issue activation code?'}
              </h2>
              <p id="activation-confirm-description" className="mt-2 text-sm text-slate-600">
                Issue a one-time {shouldIssuePasswordResetCode(memberToConfirm.member)
                  ? 'password reset code'
                  : 'activation code'} for{' '}
                <span className="font-bold text-slate-800">
                  {getMemberValue(memberToConfirm.member, 'full_name', 'member_name', 'name') || 'this member'}
                </span>
                {' '}(
                {getMemberValue(
                  memberToConfirm.member,
                  'member_code',
                  'memberCode',
                  'user_code',
                  'application_code',
                  'applicationCode',
                  'code',
                )}
                )?
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMemberToConfirm(null)}
                  disabled={Boolean(issuingMemberCode)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmIssueForMember}
                  disabled={Boolean(issuingMemberCode)}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {issuingMemberCode
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <KeyRound className="h-4 w-4" />}
                  {issuingMemberCode
                    ? 'Issuing...'
                    : shouldIssuePasswordResetCode(memberToConfirm.member)
                      ? 'Confirm Reset Code'
                      : 'Confirm Issue'}
                </button>
              </div>
            </section>
          </div>
        )}
        {successPopup && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="activation-success-title"
              aria-describedby="activation-success-description"
              className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-2xl sm:p-10"
            >
              <h2 id="activation-success-title" className="flex items-center gap-2 text-lg font-black text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                {successPopup.isPasswordReset ? 'Password reset code issued' : 'Activation code issued'}
              </h2>
              <p id="activation-success-description" className="mt-2 text-sm text-slate-600">
                {successPopup.message || `A one-time code was issued for ${successPopup.memberName}.`}
              </p>
              {successPopup.code ? (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-900">
                  <p className="min-w-0 flex-1 break-all text-center font-mono text-xl font-black tracking-wider">
                    {successPopup.code}
                  </p>
                  <button
                    type="button"
                    aria-label={`Copy ${successPopup.isPasswordReset ? 'password reset' : 'activation'} code`}
                    title={`Copy ${successPopup.isPasswordReset ? 'password reset' : 'activation'} code`}
                    onClick={async () => {
                      try {
                        if (!navigator.clipboard?.writeText) {
                          throw new Error('Clipboard access is unavailable in this browser.');
                        }
                        await navigator.clipboard.writeText(successPopup.code);
                        setCodeCopyMessage('Code copied.');
                      } catch (copyError) {
                        setCodeCopyMessage(copyError.message || 'Unable to copy the code.');
                      }
                    }}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-800 transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  The request succeeded, but the API did not include the code in its response.
                </p>
              )}
              {codeCopyMessage && (
                <p
                  role="status"
                  className={`mt-2 text-sm ${
                    codeCopyMessage === 'Code copied.'
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {codeCopyMessage}
                </p>
              )}
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSuccessPopup(null)}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  Close
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
