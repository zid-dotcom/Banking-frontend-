import { Landmark, Loader2 } from 'lucide-react';

export default function BankTransferDetails({ settings, referenceLabel = 'payment reference', loading = false }) {
  const bankName = settings?.bank_name;
  const accountNumber = settings?.account_number || settings?.bank_account_number;
  const ifscCode = settings?.ifsc_code;
  const hasDetails = Boolean(bankName || accountNumber || ifscCode);

  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
      <header className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-sky-700">
          <Landmark className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Bank transfer details</h3>
          {loading ? (
            <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading bank transfer details...
            </p>
          ) : hasDetails ? (
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              For larger payments, you may use a bank transfer. Verify the details below before sending funds.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              Bank transfer details are not available. Please contact your branch before transferring funds.
            </p>
          )}
        </div>
      </header>
      {!loading && hasDetails && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ['Bank name', bankName],
              ['Account number', accountNumber],
              ['IFSC code', ifscCode],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-xl border border-sky-100 bg-white p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="mt-1 break-all text-sm font-bold text-slate-900">{value || '—'}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            Include your member code and {referenceLabel} in the transfer remarks, and retain the transaction receipt for verification.
          </p>
        </>
      )}
    </section>
  );
}
