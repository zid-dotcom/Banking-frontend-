import React, { useEffect, useRef, useState } from 'react';
import { Building2, CreditCard, FileText, Loader2, QrCode, RefreshCw, ShieldCheck, Upload, UserPlus } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import FeedbackModal from '../../components/dashboard/FeedbackModal';
import StaffSubmittedMemberRegistrations from '../../components/dashboard/StaffSubmittedMemberRegistrations';
import branchMemberRegistryIllustration from '../../assets/Branch Member Registry Illustration.png';
import {
  getPublicMemberRegistrationSettings,
  getMemberRegistrationReferralCode,
  resolveMemberRegistrationQrUrl,
  submitMemberRegistrationApplication,
} from '../../services/memberRegistrationApiService';

const EMPTY_FIELDS = {
  full_name: '',
  date_of_birth: '',
  phone: '',
  email: '',
  address: '',
  aadhaar_number: '',
  pan_number: '',
  nominee_name: '',
  nominee_relationship: '',
  nominee_date_of_birth: '',
  nominee_phone: '',
  nominee_aadhaar_number: '',
  referral_code: '',
  payment_method: '',
  payment_transaction_id: '',
};

const APPLICANT_DOCUMENTS = [
  { name: 'aadhaar_front', label: 'Aadhaar front', accept: 'image/*,.pdf' },
  { name: 'aadhaar_back', label: 'Aadhaar back', accept: 'image/*,.pdf' },
  {
    name: 'member_photo',
    label: 'Passport-size member photo',
    accept: 'image/png,image/jpeg,image/webp',
    maxSize: 5 * 1024 * 1024,
    imageOnly: true,
    passportPhoto: true,
  },
  {
    name: 'member_signature',
    label: 'Member signature',
    accept: 'image/png,image/jpeg,image/webp',
    maxSize: 5 * 1024 * 1024,
    imageOnly: true,
  },
];

const NOMINEE_DOCUMENTS = [
  {
    name: 'nominee_aadhaar_front',
    label: 'Nominee Aadhaar front',
    accept: 'image/png,image/jpeg,image/webp',
    maxSize: 6 * 1024 * 1024,
    imageOnly: true,
  },
  {
    name: 'nominee_aadhaar_back',
    label: 'Nominee Aadhaar back',
    accept: 'image/png,image/jpeg,image/webp',
    maxSize: 6 * 1024 * 1024,
    imageOnly: true,
  },
];

const PAYMENT_RECEIPT = { name: 'payment_screenshot', label: 'Payment receipt', accept: 'image/*,.pdf' };
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const INPUT_CLASS = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-teal-500 focus:bg-white';

function getImageDimensions(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const imageUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(imageUrl);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error('The selected file is not a valid image.'));
    };
    image.src = imageUrl;
  });
}

async function validateImageDocument(document, file) {
  if (!IMAGE_TYPES.includes(file.type)) {
    return 'Choose a PNG, JPEG, or WebP image.';
  }
  if (file.size > document.maxSize) {
    return `The file must be no larger than ${document.maxSize / (1024 * 1024)} MB.`;
  }
  try {
    if (document.passportPhoto) {
      const { width, height } = await getImageDimensions(file);
      const aspectRatio = width / height;
      if (Math.abs(aspectRatio - (35 / 45)) > 0.05) {
        return 'Use a portrait photo with a passport-size 35:45 aspect ratio.';
      }
    } else {
      await getImageDimensions(file);
    }
  } catch (error) {
    return error.message || 'The selected file is not a valid image.';
  }
  return '';
}

function formatCurrency(value) {
  const amount = Number(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function StaffMemberRegistrationApplication({ portal = 'staff' }) {
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [documents, setDocuments] = useState({});
  const [documentErrors, setDocumentErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('new');
  const [registrationSettings, setRegistrationSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState('');
  const [settingsRetry, setSettingsRetry] = useState(0);
  const [referralFeedback, setReferralFeedback] = useState('');
  const [referralChecking, setReferralChecking] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;
    getPublicMemberRegistrationSettings()
      .then((data) => {
        if (isCurrent) {
          setRegistrationSettings(data);
          if (Number(data?.membership_fee) > 0 && resolveMemberRegistrationQrUrl(data?.qr_image_url)) {
            setSettingsError('');
          } else {
            const message = 'Membership fee or payment QR has not been configured. Contact an administrator.';
            setSettingsError(message);
            setFeedback({ type: 'error', title: 'Payment setup unavailable', message });
          }
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          const message = requestError.message || 'Unable to load registration fee and payment QR.';
          setSettingsError(message);
          setFeedback({ type: 'error', title: 'Payment settings unavailable', message });
        }
      })
      .finally(() => {
        if (isCurrent) setSettingsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [settingsRetry]);

  const qrImageUrl = resolveMemberRegistrationQrUrl(registrationSettings?.qr_image_url);
  const membershipFee = Number(registrationSettings?.membership_fee ?? 0);
  const shareAmount = Number(registrationSettings?.share_amount ?? 0);
  const initialShareCount = Number(registrationSettings?.initial_share_count ?? 0);
  const initialShareTotal = Number(
    registrationSettings?.initial_share_total ?? shareAmount * initialShareCount,
  );
  const totalDue = Number(registrationSettings?.total_due ?? membershipFee + initialShareTotal);
  const settingsReady = Number(registrationSettings?.membership_fee) > 0 && Boolean(qrImageUrl);
  const isOnlinePayment = fields.payment_method === 'online';

  const setField = (event) => {
    const { name, value } = event.target;
    setFields((previous) => ({ ...previous, [name]: value }));
    if (name === 'referral_code') setReferralFeedback('');
  };

  const handleDocumentChange = async (event, document) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setDocuments((previous) => ({ ...previous, [document.name]: null }));
      return;
    }

    const error = document.imageOnly ? await validateImageDocument(document, file) : '';
    if (error) {
      event.target.value = '';
      setDocuments((previous) => ({ ...previous, [document.name]: null }));
      setDocumentErrors((previous) => ({ ...previous, [document.name]: error }));
      return;
    }

    setDocuments((previous) => ({ ...previous, [document.name]: file }));
    setDocumentErrors((previous) => ({ ...previous, [document.name]: '' }));
  };

  const validateReferralCode = async () => {
    const referralCode = fields.referral_code.trim();
    if (!referralCode) {
      setReferralFeedback('');
      return;
    }
    if (referralCode.length < 4 || referralCode.length > 20) {
      setReferralFeedback('');
      setFeedback({
        type: 'error',
        title: 'Invalid referral code',
        message: 'Referral code must be between 4 and 20 characters.',
      });
      return;
    }

    setReferralChecking(true);
    setReferralFeedback('');
    try {
      const result = await getMemberRegistrationReferralCode(referralCode);
      setReferralFeedback(result?.message || result?.full_name || result?.name
        ? `Referral code verified${result.full_name || result.name ? `: ${result.full_name || result.name}` : '.'}`
        : 'Referral code verified.');
    } catch (requestError) {
      setReferralFeedback('');
      setFeedback({
        type: 'error',
        title: 'Referral code could not be verified',
        message: requestError.message || 'Unable to verify this referral code.',
      });
    } finally {
      setReferralChecking(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback(null);

    if (formRef.current && !formRef.current.checkValidity()) {
      const invalidField = Array.from(formRef.current.elements).find(
        (element) => element.willValidate && !element.validity.valid,
      );
      const isAadhaar = ['aadhaar_number', 'nominee_aadhaar_number'].includes(invalidField?.name);
      setFeedback({
        type: 'error',
        title: isAadhaar ? 'Invalid Aadhaar number' : 'Please check the form',
        message: isAadhaar
          ? 'Enter a valid 12-digit Aadhaar number.'
          : invalidField?.validationMessage || 'Complete all required fields and correct invalid values.',
      });
      invalidField?.focus();
      return;
    }

    if (isOnlinePayment && !settingsReady) {
      setFeedback({
        type: 'error',
        title: 'Payment settings unavailable',
        message: 'Registration payment details are not available. Please retry or contact an administrator.',
      });
      return;
    }
    if (!/^\d{12}$/.test(fields.aadhaar_number)) {
      setFeedback({ type: 'error', title: 'Invalid Aadhaar number', message: 'Enter a valid 12-digit Aadhaar number.' });
      return;
    }
    const requiredDocuments = [
      ...APPLICANT_DOCUMENTS,
      ...NOMINEE_DOCUMENTS,
      ...(isOnlinePayment ? [PAYMENT_RECEIPT] : []),
    ];
    const missingDocument = requiredDocuments.find(({ name }) => !documents[name]);
    if (missingDocument) {
      setFeedback({
        type: 'error',
        title: 'Required document missing',
        message: `Upload the ${missingDocument.label.toLowerCase()} to continue.`,
      });
      return;
    }
    for (const document of requiredDocuments.filter(({ imageOnly }) => imageOnly)) {
      const imageError = await validateImageDocument(document, documents[document.name]);
      if (imageError) {
        setDocumentErrors((previous) => ({ ...previous, [document.name]: imageError }));
        setFeedback({
          type: 'error',
          title: 'Invalid image',
          message: `${document.label}: ${imageError}`,
        });
        return;
      }
    }
    if (fields.referral_code.trim() && (fields.referral_code.trim().length < 4 || fields.referral_code.trim().length > 20)) {
      setFeedback({
        type: 'error',
        title: 'Invalid referral code',
        message: 'Referral code must be between 4 and 20 characters.',
      });
      return;
    }

    const payload = new FormData();
    Object.entries(fields).forEach(([name, value]) => {
      if (!isOnlinePayment && name === 'payment_transaction_id') return;
      if (value.trim()) payload.append(name, value.trim());
    });
    requiredDocuments.forEach(({ name }) => payload.append(name, documents[name]));

    setSubmitting(true);
    try {
      const result = await submitMemberRegistrationApplication(payload);
      setFields(EMPTY_FIELDS);
      setDocuments({});
      setDocumentErrors({});
      setReferralFeedback('');
      formRef.current?.reset();
      const details = [
        result?.application_code && `Application code: ${result.application_code}`,
        result?.branch_office_code && `Branch: ${result.branch_office_code}`,
        result?.membership_fee !== undefined && `Membership fee: ₹${result.membership_fee}`,
        result?.payment_status && `Payment status: ${result.payment_status}`,
        result?.application_status && `Application status: ${result.application_status}`,
      ].filter(Boolean);
      setFeedback({
        type: 'success',
        title: 'Application submitted successfully',
        message: details.join('\n') || 'The member application was submitted successfully.',
      });
    } catch (requestError) {
      setFeedback({
        type: 'error',
        title: 'Application submission failed',
        message: requestError.message || 'Unable to submit the member application.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  let user = {};
  try {
    const storedUser = portal === 'branch_manager'
      ? localStorage.getItem('staff_user') || localStorage.getItem('branch_user')
      : localStorage.getItem('staff_user');
    user = JSON.parse(storedUser || '{}');
  } catch {
    user = {};
  }

  return (
    <DashboardLayout role={portal} user={user} activeTab="member_registration_applications">
      <div className="w-full space-y-6 pb-12">
        <section className="relative overflow-hidden rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#d8f6f0] via-[#e5faf5] to-[#cbf3eb] p-6 shadow-sm sm:p-7 lg:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="relative z-10 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-3.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-[#0f766e]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00b4a7]" />
                <span>{portal === 'branch_manager' ? 'Branch Manager Portal' : 'Staff Portal'}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-xs font-semibold border border-teal-200/80 shadow-2xs text-slate-700">
                <UserPlus className="w-3.5 h-3.5 text-teal-600" />
                <span>Member Onboarding</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/95 backdrop-blur-xs text-xs font-semibold border border-emerald-200 shadow-2xs text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Active</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-1.5 h-8 sm:h-9 bg-[#00b4a7] rounded-full flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
                New Member Application
              </h1>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-xl">
              Enter applicant details, KYC documents, and payment references to submit a new membership application for review.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                <FileText className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-slate-500 font-medium">Verification:</span>
                <span className="font-bold text-slate-900">KYC &amp; Payment Review</span>
              </div>

              {registrationSettings?.total_registration_amount !== undefined && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                  <CreditCard className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-slate-500 font-medium">Registration Fee:</span>
                  <span className="font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200/60">
                    {formatCurrency(registrationSettings.total_registration_amount)}
                  </span>
                </div>
              )}

              {(user?.branch?.name || user?.branch_name || user?.office_name) && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-teal-200/70 shadow-2xs text-xs text-slate-700 backdrop-blur-xs">
                  <Building2 className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-slate-500 font-medium">Branch:</span>
                  <span className="font-bold text-slate-900">{user?.branch?.name || user?.branch_name || user?.office_name}</span>
                </div>
              )}
            </div>
          </div>

          <div className="relative z-10 my-[-10px] sm:my-[-20px] lg:my-[-30px] flex justify-end pointer-events-none">
            <img
              src={branchMemberRegistryIllustration}
              alt="Branch Member Registry Illustration"
              className="h-44 sm:h-52 lg:h-64 w-auto object-contain drop-shadow-md select-none"
            />
          </div>

          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-teal-200/30 blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-emerald-200/30 blur-3xl pointer-events-none" />
        </section>

        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-teal-200/80 bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveSubTab('new')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeSubTab === 'new'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
            }`}
          >
            New Member Application
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('submitted')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeSubTab === 'submitted'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
            }`}
          >
            Submitted Member Registrations
          </button>
        </div>

        {activeSubTab === 'submitted' ? (
          <StaffSubmittedMemberRegistrations />
        ) : (
        <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <section>
            <h2 className="mb-4 text-lg font-black text-slate-900">Applicant information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-bold text-slate-700">Full name *
                <input name="full_name" required minLength={2} maxLength={150} value={fields.full_name} onChange={setField} placeholder="e.g. Anjali Menon" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Phone number *
                <input name="phone" type="tel" required minLength={7} maxLength={16} value={fields.phone} onChange={setField} placeholder="e.g. 9876543210" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Date of birth
                <input name="date_of_birth" type="date" value={fields.date_of_birth} onChange={setField} className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Email
                <input name="email" type="email" maxLength={254} value={fields.email} onChange={setField} placeholder="e.g. anjali@example.com" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700 sm:col-span-2">Residential address *
                <textarea name="address" required minLength={5} maxLength={2000} rows={3} value={fields.address} onChange={setField} placeholder="House number, street, locality, district, state and PIN code" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Aadhaar number *
                <input
                  name="aadhaar_number"
                  inputMode="numeric"
                  pattern="[0-9]{12}"
                  maxLength={12}
                  required
                  value={fields.aadhaar_number}
                  onChange={setField}
                  placeholder="12-digit Aadhaar number"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="text-sm font-bold text-slate-700">PAN number <span className="font-medium text-slate-400">(optional)</span>
                <input name="pan_number" maxLength={10} value={fields.pan_number} onChange={setField} placeholder="e.g. ABCDE1234F" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Referral code <span className="font-medium text-slate-400">(optional)</span>
                <input name="referral_code" minLength={4} maxLength={20} value={fields.referral_code} onChange={setField} onBlur={validateReferralCode} placeholder="Enter referral code" className={INPUT_CLASS} />
                {referralChecking && <span className="mt-1 block text-xs font-medium text-slate-500">Checking referral code...</span>}
                {!referralChecking && referralFeedback && <span className={`mt-1 block text-xs font-medium ${referralFeedback.startsWith('Referral code verified') ? 'text-emerald-700' : 'text-rose-700'}`}>{referralFeedback}</span>}
              </label>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="mb-4 text-lg font-black text-slate-900">Nominee details</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-bold text-slate-700">Nominee name *
                <input name="nominee_name" required minLength={2} maxLength={150} value={fields.nominee_name} onChange={setField} placeholder="e.g. Rahul Menon" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Relationship *
                <input name="nominee_relationship" required maxLength={60} value={fields.nominee_relationship} onChange={setField} placeholder="e.g. Spouse" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Date of birth *
                <input name="nominee_date_of_birth" type="date" required value={fields.nominee_date_of_birth} onChange={setField} className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Nominee phone *
                <input name="nominee_phone" type="tel" required minLength={7} maxLength={16} value={fields.nominee_phone} onChange={setField} placeholder="e.g. 9876543210" className={INPUT_CLASS} />
              </label>
              <label className="text-sm font-bold text-slate-700">Nominee Aadhaar number *
                <input
                  name="nominee_aadhaar_number"
                  inputMode="numeric"
                  pattern="[0-9]{12}"
                  maxLength={12}
                  required
                  value={fields.nominee_aadhaar_number}
                  onChange={setField}
                  placeholder="12-digit Aadhaar number"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              {NOMINEE_DOCUMENTS.map((document) => (
                <label key={document.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-700">
                  <span className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-teal-700" />{document.label} *</span>
                  <span className="mb-2 block text-xs font-medium text-slate-500">PNG, JPEG, or WebP; up to 6 MB.</span>
                  <input
                    type="file"
                    accept={document.accept}
                    required
                    onChange={(event) => handleDocumentChange(event, document)}
                    className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2.5 file:py-2 file:font-bold file:text-teal-800"
                  />
                  {documents[document.name] && <span className="mt-2 block truncate text-xs font-medium text-slate-500">{documents[document.name].name}</span>}
                  {documentErrors[document.name] && <span className="mt-2 block text-xs font-semibold text-rose-700">{documentErrors[document.name]}</span>}
                </label>
              ))}
            </div>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="mb-4 text-lg font-black text-slate-900">Applicant documents</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {APPLICANT_DOCUMENTS.map((document) => (
                <label key={document.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-700">
                  <span className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-teal-700" />{document.label} *</span>
                  {document.passportPhoto && (
                    <span className="mb-2 block text-xs font-medium text-slate-500">PNG, JPEG, or WebP; up to 5 MB; 35:45 portrait ratio.</span>
                  )}
                  {document.name === 'member_signature' && (
                    <span className="mb-2 block text-xs font-medium text-slate-500">PNG, JPEG, or WebP; up to 5 MB.</span>
                  )}
                  <input
                    type="file"
                    accept={document.accept}
                    required
                    onChange={(event) => handleDocumentChange(event, document)}
                    className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2.5 file:py-2 file:font-bold file:text-teal-800"
                  />
                  {documents[document.name] && <span className="mt-2 block truncate text-xs font-medium text-slate-500">{documents[document.name].name}</span>}
                  {documentErrors[document.name] && <span className="mt-2 block text-xs font-semibold text-rose-700">{documentErrors[document.name]}</span>}
                </label>
              ))}
            </div>
          </section>

          <section className="border-t border-slate-100 pt-6">
            <h2 className="mb-4 text-lg font-black text-slate-900">Payment method</h2>
            {settingsLoading ? (
              <p className="mb-5 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading registration charges...
              </p>
            ) : registrationSettings && (
              <div className="mb-5 rounded-2xl border border-teal-100 bg-teal-50/60 p-4 sm:p-5">
                <h3 className="mb-3 text-sm font-black text-slate-900">Registration charges</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-600">Membership Fee</dt>
                    <dd className="font-semibold text-slate-900">{formatCurrency(membershipFee)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-600">Share Price</dt>
                    <dd className="text-right font-semibold text-slate-900">
                      {formatCurrency(initialShareTotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-teal-200 pt-2">
                    <dt className="font-black text-slate-900">Total Estimate</dt>
                    <dd className="text-lg font-black text-teal-800">{formatCurrency(totalDue)}</dd>
                  </div>
                </dl>
              </div>
            )}
            <label className="mb-5 block max-w-sm text-sm font-bold text-slate-700">Payment method *
              <select name="payment_method" required value={fields.payment_method} onChange={setField} className={INPUT_CLASS}>
                <option value="" disabled>Please select a payment method</option>
                <option value="online">Online Payment</option>
                <option value="cash">Cash Payment</option>
              </select>
            </label>
            {isOnlinePayment && (
              <>
                <h3 className="mb-4 text-lg font-black text-slate-900">Payment and documents</h3>
            <div className="mb-5 grid gap-4 rounded-2xl border border-teal-100 bg-teal-50/60 p-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
              <div>
                <p className="text-sm font-bold text-slate-800">Total amount to pay</p>
                {settingsLoading ? (
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading payment details...</p>
                ) : settingsError ? (
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsLoading(true);
                        setSettingsError('');
                        setSettingsRetry((previous) => previous + 1);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-teal-800 underline"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry
                    </button>
                  </div>
                ) : settingsReady ? (
                  <>
                    <p className="mt-1 text-2xl font-black text-teal-800">{formatCurrency(totalDue)}</p>
                    <p className="mt-1 text-xs text-slate-600">Scan this QR code to pay the total shown above, then enter the transaction ID and upload the receipt.</p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">Payment setup is unavailable. Retry loading or contact an administrator.</p>
                )}
              </div>
              <div className="flex min-h-40 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                {settingsLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
                ) : qrImageUrl ? (
                  <img src={qrImageUrl} alt="Membership fee payment QR code" className="max-h-36 max-w-full object-contain" />
                ) : (
                  <div className="text-center text-xs text-slate-400"><QrCode className="mx-auto mb-2 h-7 w-7" />Payment QR unavailable</div>
                )}
              </div>
            </div>
            <label className="mb-5 block text-sm font-bold text-slate-700">Payment transaction ID *
              <input name="payment_transaction_id" required minLength={3} maxLength={120} value={fields.payment_transaction_id} onChange={setField} placeholder="e.g. UPI transaction reference" className={INPUT_CLASS} />
            </label>
              </>
            )}
            {isOnlinePayment && (
              <div className="max-w-sm">
                <label className="block rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-700">
                  <span className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-teal-700" />{PAYMENT_RECEIPT.label} *</span>
                  <input
                    type="file"
                    accept={PAYMENT_RECEIPT.accept}
                    required
                    onChange={(event) => setDocuments((previous) => ({ ...previous, [PAYMENT_RECEIPT.name]: event.target.files?.[0] || null }))}
                    className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-2.5 file:py-2 file:font-bold file:text-teal-800"
                  />
                  {documents[PAYMENT_RECEIPT.name] && <span className="mt-2 block truncate text-xs font-medium text-slate-500">{documents[PAYMENT_RECEIPT.name].name}</span>}
                </label>
              </div>
            )}
          </section>

          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button type="submit" disabled={submitting || (isOnlinePayment && (settingsLoading || !settingsReady))} className="flex items-center gap-2 rounded-xl bg-[#00a99d] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {submitting ? 'Submitting...' : 'Submit application'}
            </button>
          </div>
        </form>
        )}
      </div>
      {feedback && (
        <FeedbackModal
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}
    </DashboardLayout>
  );
}
