import React from 'react';

export default function SuperAdminBranchFilter({
  branches,
  branchCode,
  onBranchCodeChange,
  branchLoading,
  branchError,
}) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <label htmlFor="super-admin-report-branch" className="text-sm font-bold text-slate-700">
        Branch Office
      </label>
      <select
        id="super-admin-report-branch"
        value={branchCode}
        onChange={(event) => onBranchCodeChange(event.target.value)}
        disabled={branchLoading || Boolean(branchError)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500 sm:max-w-sm"
      >
        <option value="">Select a branch office</option>
        {branches.map((branch) => (
          <option key={branch.code} value={branch.code}>
            {branch.name || branch.code} ({branch.code})
          </option>
        ))}
      </select>
      {branchLoading && <span className="text-xs text-slate-500">Loading branch offices...</span>}
      {branchError && <span role="alert" className="text-xs font-medium text-rose-700">{branchError}</span>}
    </section>
  );
}
