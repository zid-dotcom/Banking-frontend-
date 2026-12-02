import React, { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import * as api from '../../services/superadminApiService';
import { AlertCircle, Building2, Check, PlusCircle, RefreshCw, Search, X } from 'lucide-react';

export default function CostCentres({ role = 'super_admin' }) {
  const [costCentres, setCostCentres] = useState([]);
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', office_code: '' });
  const [toast, setToast] = useState(null);

  const storedUser = useMemo(() => {
    try {
      const key = role === 'super_admin' ? 'superadmin_user' : 'staff_user';
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  }, [role]);

  const currentUser = role === 'super_admin'
    ? { name: storedUser?.name || storedUser?.full_name || 'Super Admin', role: 'Super Admin', avatarText: 'SA' }
    : {
        name: storedUser?.full_name || storedUser?.name || 'Finance Head',
        role: storedUser?.role_name || 'Finance Head',
        staff_role: storedUser?.staff_role || { name: 'FINANCE_HEAD' },
        avatarText: 'FH',
      };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [centres, officeData] = await Promise.all([
        api.getCostCentres(),
        api.getOffices(),
      ]);
      setCostCentres(Array.isArray(centres) ? centres : []);
      setOffices(Array.isArray(officeData) ? officeData.filter((office) => office.office_type === 'branch') : []);
    } catch (err) {
      setError(err.message || 'Unable to load cost centres');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return costCentres;
    return costCentres.filter((item) =>
      [item.code, item.name, item.branch_code, item.office_code]
        .some((value) => String(value || '').toLowerCase().includes(query))
    );
  }, [costCentres, search]);

  const createAndOptionallyAssign = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const created = await api.createCostCentre({ code: form.code, name: form.name });
      const code = created?.code || form.code;
      if (form.office_code && code) {
        await api.assignCostCentre(code, { office_code: form.office_code });
      }
      showToast('Cost centre created successfully');
      setModalOpen(false);
      setForm({ code: '', name: '', office_code: '' });
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to create cost centre', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleAssignment = async (centre) => {
    if (!form.office_code) {
      showToast('Select a branch office first', 'error');
      return;
    }
  };

  return (
    <DashboardLayout role={role} user={currentUser} activeTab="cost_centres">
      <div className="space-y-6 animate-fadeIn pb-12">
        <div className="bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] rounded-3xl p-6 sm:p-8 border border-teal-200/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <p className="text-xs font-bold text-[#0f766e] mb-2">FINANCE COST CENTRES</p>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Cost Centres</h1>
              <p className="text-sm text-slate-600 mt-2">Create cost centres and assign or correct branch assignments.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={loadData} className="px-4 py-2.5 rounded-xl bg-white border border-teal-200 text-slate-700 font-bold text-sm flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
              <button type="button" onClick={() => setModalOpen(true)} className="px-4 py-2.5 rounded-xl bg-[#00b4a7] text-white font-bold text-sm flex items-center gap-2">
                <PlusCircle className="w-4 h-4" /> Create Cost Centre
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        )}

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code, name or branch..." className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-slate-500"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3" />Loading cost centres...</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-500">No cost centres found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr><th className="py-3.5 px-5">Code</th><th className="py-3.5 px-5">Name</th><th className="py-3.5 px-5">Assigned Branch</th><th className="py-3.5 px-5">Status</th><th className="py-3.5 px-5 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((centre) => {
                    const assigned = centre.branch_office_code || centre.branch_code || centre.office_code;
                    const assignedOffice = offices.find((office) => office.code === assigned);
                    return (
                      <tr key={centre.code} className="text-sm">
                        <td className="py-4 px-5 font-mono font-bold text-slate-900">{centre.code}</td>
                        <td className="py-4 px-5 font-semibold text-slate-800">{centre.name}</td>
                        <td className="py-4 px-5 text-slate-600">{assignedOffice ? `${assignedOffice.name} (${assigned})` : assigned || 'Unassigned'}</td>
                        <td className="py-4 px-5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${assigned ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {assigned ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            {assigned ? 'Assigned' : 'Unassigned'}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right">
                          <select defaultValue={assigned || ''} onChange={async (event) => {
                            try {
                              if (assigned) await api.correctCostCentreBranch(centre.code, { office_code: event.target.value });
                              else await api.assignCostCentre(centre.code, { office_code: event.target.value });
                              showToast('Cost centre branch updated');
                              loadData();
                            } catch (err) {
                              showToast(err.message || 'Failed to update assignment', 'error');
                            }
                          }} className="max-w-52 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                            <option value="">Select branch</option>
                            {offices.map((office) => <option key={office.code} value={office.code}>{office.name} ({office.code})</option>)}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-bold ${toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>{toast.message}</div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={(event) => event.target === event.currentTarget && setModalOpen(false)}>
          <form onSubmit={createAndOptionallyAssign} className="bg-white rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-lg font-black text-slate-900">Create Cost Centre</h2><button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-600">Code (optional)<input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} className="mt-1.5 w-full px-3 py-2.5 border border-slate-200 rounded-xl font-mono" /></label>
              <label className="text-xs font-bold text-slate-600">Name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full px-3 py-2.5 border border-slate-200 rounded-xl" /></label>
            </div>
            <label className="block text-xs font-bold text-slate-600">Assign branch (optional)<select value={form.office_code} onChange={(event) => setForm({ ...form, office_code: event.target.value })} className="mt-1.5 w-full px-3 py-2.5 border border-slate-200 rounded-xl"><option value="">Unassigned</option>{offices.map((office) => <option key={office.code} value={office.code}>{office.name} ({office.code})</option>)}</select></label>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-sm">Cancel</button><button type="submit" disabled={saving} className="px-4 py-2.5 rounded-xl bg-[#00b4a7] text-white font-bold text-sm disabled:opacity-50">{saving ? 'Saving...' : 'Create'}</button></div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
