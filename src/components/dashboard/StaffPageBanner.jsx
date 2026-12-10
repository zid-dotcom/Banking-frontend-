import React from 'react';
import { ShieldCheck } from 'lucide-react';

/**
 * Shared hero banner for staff and branch-manager operational pages.
 * Matches the StaffDashboard hero banner dimensions, pills, accent bar, and info chips.
 */
export default function StaffPageBanner({
  portalLabel = 'Staff Portal',
  moduleLabel,
  moduleIcon: ModuleIcon,
  statusLabel = 'Active',
  title,
  description,
  chips = [],
  actions = null,
  imageSrc = null,
  imageAlt = '',
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#d8f6f0] via-[#e5faf5] to-[#cbf3eb] p-6 shadow-sm sm:p-7 lg:p-8 min-h-[206px] sm:min-h-[226px] lg:min-h-[262px] flex flex-col justify-center">
      <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-3.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-[#0f766e]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
              <span>{portalLabel}</span>
            </div>

            {moduleLabel && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-slate-700">
                {ModuleIcon && <ModuleIcon className="w-3.5 h-3.5 text-teal-600" />}
                <span>{moduleLabel}</span>
              </div>
            )}

            {statusLabel && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/95 backdrop-blur-xs text-xs font-semibold border border-emerald-200 shadow-2xs text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>{statusLabel}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
              {title}
            </h1>
          </div>

          {description && (
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-xl">
              {description}
            </p>
          )}

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5">
              {chips.map(({ icon: ChipIcon, label, value, mono }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs"
                >
                  {ChipIcon && <ChipIcon className="w-3.5 h-3.5 text-teal-600" />}
                  <span className="text-slate-500 font-medium">{label}:</span>
                  {mono ? (
                    <span className="font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200/60">
                      {value}
                    </span>
                  ) : (
                    <span className="font-bold text-slate-900">{value}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {(actions || imageSrc) && (
          <div className="relative z-10 flex flex-wrap items-center gap-4 sm:self-start md:self-center">
            {actions}
            {imageSrc && (
              <div className="my-[-10px] sm:my-[-20px] lg:my-[-30px] flex justify-end pointer-events-none">
                <img
                  src={imageSrc}
                  alt={imageAlt || title}
                  className="h-44 sm:h-52 lg:h-64 w-auto object-contain drop-shadow-md select-none"
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-teal-200/30 blur-3xl pointer-events-none" />
      <div className="absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-emerald-200/30 blur-3xl pointer-events-none" />
    </section>
  );
}
