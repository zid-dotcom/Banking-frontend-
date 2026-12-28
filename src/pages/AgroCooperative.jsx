import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HeartHandshake,
  Sprout,
  TrendingUp,
  Users,
  Vote,
} from 'lucide-react';
import agroHeroImg from '../assets/agroimg5.png';
import agroShowcaseImg from '../assets/Agorimg3.png';
import activityAgriDevImg from '../assets/activity-agri-dev.jpg';
import activityFarmerEmpowermentImg from '../assets/activity-farmer-empowerment.jpg';
import activityProcurementImg from '../assets/activity-procurement.jpg';
import activityFoodProcessingImg from '../assets/activity-food-processing.jpg';
import activityAgriProjectsImg from '../assets/activity-agri-projects.jpg';
import activityMarketingImg from '../assets/activity-marketing.jpg';
import benefitGovernanceImg from '../assets/benefit-governance.jpg';
import benefitSkillCirclesImg from '../assets/hero4.jpeg';
import welfareWomenImg from '../assets/hero3.jpeg';
import welfarePlantationImg from '../assets/welfare-plantation.jpg';
import { SOCIETY_INFO } from '../data/societyData';

const BENEFIT_MICRO_ENTREPRENEUR_IMG =
  'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?auto=format&fit=crop&w=900&q=80';
const BENEFIT_EMERGENCY_FUND_IMG =
  'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=1200&q=80';
const WELFARE_YOUTH_IMG =
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80';

const CORE_VALUES = [
  { title: 'Mutual aid', subtitle: 'Community emergency support' },
  { title: 'Democratic voice', subtitle: 'Equal member voting rights' },
  { title: 'Skill circles', subtitle: 'Household financial literacy' },
  { title: 'Micro support', subtitle: 'Equipment & market access' },
];

const MEMBER_BENEFITS = [
  {
    icon: Vote,
    image: benefitGovernanceImg,
    title: 'Democratic Governance',
    description:
      'Every member holds a voice and vote in annual general meetings and community welfare allocation decisions.',
  },
  {
    icon: TrendingUp,
    image: BENEFIT_MICRO_ENTREPRENEUR_IMG,
    title: 'Micro-Entrepreneur Support',
    description:
      'Guidance, peer mentoring, and market exposure for grassroots business owners and artisanal craft creators.',
  },
  {
    icon: HeartHandshake,
    image: BENEFIT_EMERGENCY_FUND_IMG,
    title: 'Community Emergency Fund',
    description:
      'Dedicated welfare fund assisting member families during medical emergencies and natural disasters.',
  },
  {
    icon: BookOpen,
    image: benefitSkillCirclesImg,
    title: 'Skill & Literacy Circles',
    description:
      'Regular financial literacy, household budgeting, and vocational skill workshops conducted for members.',
  },
];

const SOCIETY_ACTIVITIES = [
  { title: 'Agriculture Development', image: activityAgriDevImg },
  { title: 'Farmer Empowerment', image: activityFarmerEmpowermentImg },
  { title: 'Agricultural Procurement', image: activityProcurementImg },
  { title: 'Food Processing', image: activityFoodProcessingImg },
  { title: 'Agricultural Projects', image: activityAgriProjectsImg },
  { title: 'Marketing & Distribution', image: activityMarketingImg },
];

const WELFARE_INITIATIVES = [
  {
    image: welfareWomenImg,
    title: 'Women Micro-Entrepreneur Empowerment',
    description:
      'Providing training, collective purchasing power, and market stalls for over 500 self-employed women artisans.',
  },
  {
    image: WELFARE_YOUTH_IMG,
    title: 'Youth Digital Skill Scholarships',
    description:
      'Sponsoring computer diploma education for underprivileged students in partnership with Aurumfx Academy.',
  },
  {
    image: welfarePlantationImg,
    title: 'Green Community Plantation Drive',
    description:
      'Environmental stewardship program planting 5,000+ native saplings across regional urban & rural sectors.',
  },
];

// Pop-up reveal: scales and slides in once when scrolled into view.
function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.22,1.2,0.36,1)] will-change-transform ${
        shown ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

export default function AgroCooperative({ onOpenEnquiry }) {
  return (
    <div className="bg-white">
      {/* Full-Viewport Hero Section with agroimg5.png */}
      <section className="relative min-h-[100dvh] w-full flex items-end pt-28 pb-24 sm:pb-32 lg:pb-36 overflow-hidden bg-slate-900">
        <img
          src={agroHeroImg}
          alt="AurumFX Agro Co-operative Society"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-slate-900/30" />

        <div className="relative z-10 max-w-screen-2xl mx-auto w-full px-5 sm:px-8 md:pl-24 lg:pl-28 xl:pl-32 2xl:pl-10 lg:pr-10">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 backdrop-blur-sm px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#fccb34]">
              <Sprout className="w-3.5 h-3.5" />
              <span>{SOCIETY_INFO.shortName} • Agro Co-operative Initiative</span>
            </span>

            <h1 className="mt-4 font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-[1.15] drop-shadow-sm">
              Warehouse Storage, Crop Credit &amp; Co-operative Support
            </h1>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenEnquiry && onOpenEnquiry('Agro Co-operative Support')}
                className="inline-flex items-center gap-2 rounded-[3px] bg-[#fccb34] hover:bg-[#eab924] px-7 py-3.5 text-sm sm:text-base font-bold text-slate-950 shadow-lg transition-colors cursor-pointer"
              >
                <span>Apply for Agro Support</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/loans"
                className="inline-flex items-center gap-2 rounded-[3px] border border-white/40 bg-white/10 hover:bg-white/20 backdrop-blur-xs px-7 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors"
              >
                <span>Explore Agro Loans</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Split Content Section: Left Text + Right Agorimg3.png */}
      <section className="py-16 sm:py-20 bg-[#fafbfc] border-b border-slate-100">
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <Reveal className="lg:col-span-6">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-teal-700">
              <span className="h-[1.5px] w-7 bg-teal-600" />
              <span>Agro Co-operative Mission</span>
            </div>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
              Strengthening Farmers &amp; Rural Livelihoods Together
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              {SOCIETY_INFO.fullName} connects farming families with reliable crop financing,
              scientific post-harvest storage, and fair market access—helping members grow with
              confidence every season.
            </p>
            <ul className="mt-6 space-y-3 text-sm font-medium text-slate-800">
              {[
                'Seasonal crop & agricultural equipment credit with flexible repayment',
                'Safe warehouse storage and transparent farm-gate procurement',
                'Member-owned cooperative support across rural & semi-urban branches',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors"
              >
                <span>Connect with a Branch</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </Reveal>

          <Reveal delay={120} className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-xl">
              <img
                src={agroShowcaseImg}
                alt="Farmers cultivating crops under AurumFX Agro Co-operative support"
                className="h-full max-h-[440px] w-full object-cover"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Section 1: Democratic governance & shared progress */}
      <section id="agro-governance" className="py-16 sm:py-24 bg-white">
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <Reveal className="lg:col-span-6">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-700">
              <span className="h-[1.5px] w-7 bg-amber-500" />
              <span>Community foundation</span>
            </div>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
              Democratic governance &amp; shared progress
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              <strong className="font-bold text-slate-900">
                AURUMFX MULTI STATE AGRO CO-OPERATIVE SOCIETY LTD.
              </strong>{' '}
              aims to promote democratic participation, agricultural development, economic empowerment,
              and sustainable growth through collective member engagement. Our activities are guided by
              transparency, accountability, mutual cooperation, and the society&apos;s approved bye-laws.
            </p>

            <ul className="mt-7 divide-y divide-slate-100 border-y border-slate-100">
              {[
                'One-member, one-vote democratic governance structure',
                'Transparent annual committee audits & public disclosures',
                'Dedicated community emergency welfare & micro-artisan support',
              ].map((point) => (
                <li key={point} className="flex items-center gap-3 py-3.5 text-sm font-medium text-slate-800">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={120} className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-lg shadow-slate-200/50">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-amber-400 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Cooperative core values
                </h3>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CORE_VALUES.map((val) => (
                  <div
                    key={val.title}
                    className="rounded-2xl border border-amber-200/80 bg-white p-4"
                  >
                    <h4 className="text-sm font-bold text-slate-900">{val.title}</h4>
                    <p className="mt-1 text-xs text-slate-500">{val.subtitle}</p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Section 3: Cooperative member benefits */}
      <section className="py-16 sm:py-24 bg-[#fafbfc] border-y border-slate-100">
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-10">
          <Reveal className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-3 text-xs font-semibold text-amber-700">
              <span className="h-[1.5px] w-7 bg-amber-400" />
              <span>Member advantages</span>
              <span className="h-[1.5px] w-7 bg-amber-400" />
            </div>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
              Cooperative member benefits
            </h2>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {MEMBER_BENEFITS.map((benefit, idx) => {
              const Icon = benefit.icon;
              return (
                <Reveal key={benefit.title} delay={idx * 90} className="h-full">
                  <article className="group h-full overflow-hidden rounded-2xl border border-teal-200/80 border-t-4 border-t-teal-600 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-teal-400 hover:shadow-md">
                    <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                      <img
                        src={benefit.image}
                        alt={benefit.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-3 left-3 w-9 h-9 rounded-full bg-slate-900/90 text-amber-400 flex items-center justify-center shadow-sm">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="p-5 sm:p-6">
                      <div className="h-[2px] w-8 bg-teal-600/80" />
                      <h3 className="mt-3.5 font-serif text-lg font-bold text-slate-900">
                        {benefit.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: Society Activities */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-10">
          <Reveal className="text-center max-w-2xl mx-auto">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900">
              Society Activities
            </h2>
            <div className="mt-3 mx-auto h-[2px] w-10 bg-amber-400" />
            <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              AurumFX Multi State Agro Co-operative Society Ltd. is currently preparing for its
              operational launch, with a focus on agricultural development, farmer empowerment,
              member welfare, and sustainable community growth.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SOCIETY_ACTIVITIES.map((activity, idx) => (
              <Reveal key={activity.title} delay={(idx % 3) * 100}>
                <article className="group relative h-64 overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
                  <img
                    src={activity.image}
                    alt={activity.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <h3 className="font-serif text-lg font-bold text-white">{activity.title}</h3>
                    <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-slate-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      Planned
                    </span>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: Community welfare initiatives */}
      <section className="py-16 sm:py-24 bg-[#fafbfc] border-t border-slate-100">
        <div className="max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-10">
          <Reveal className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-3 text-xs font-semibold text-amber-700">
              <span className="h-[1.5px] w-7 bg-amber-400" />
              <span>Social impact</span>
              <span className="h-[1.5px] w-7 bg-amber-400" />
            </div>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
              Community welfare initiatives
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-slate-500">
              Highlights of collective projects funded by society member contributions.
            </p>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {WELFARE_INITIATIVES.map((item, idx) => (
              <Reveal key={item.title} delay={idx * 100} className="h-full">
                <article className="group h-full overflow-hidden rounded-2xl border border-teal-200/80 border-b-4 border-b-teal-600 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-teal-400 hover:shadow-md">
                  <div className="relative h-52 w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="font-serif text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          {/* Become a Member */}
          <Reveal className="mt-20 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Membership structure
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-slate-900">
              Become a Member
            </h2>

            <div className="mt-10 mx-auto max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                { label: 'Membership fee', amount: '₹10', pill: 'Membership', delay: '0s' },
                { label: 'Share value', amount: '₹100', pill: 'Per share', delay: '-2.5s' },
              ].map((card) => (
                <div
                  key={card.label}
                  className="group relative overflow-hidden rounded-2xl p-[2px] bg-slate-200/70 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div
                    aria-hidden="true"
                    style={{
                      background:
                        'conic-gradient(from 0deg, transparent 0deg, #008579 65deg, #00b4a7 120deg, #fccb34 185deg, #f59e0b 230deg, transparent 290deg, transparent 360deg)',
                      animationDelay: card.delay,
                    }}
                    className="pointer-events-none absolute -inset-[65%] animate-[spin_5s_linear_infinite] opacity-85 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <div className="relative z-10 rounded-[14px] bg-white p-7">
                    <p className="text-xs font-bold text-teal-700">{card.label}</p>
                    <p className="mt-3 font-serif text-5xl font-black text-slate-900">{card.amount}</p>
                    <span className="mt-4 inline-flex rounded-full border border-teal-100 bg-teal-50/70 px-3.5 py-1 text-[11px] font-semibold text-teal-800">
                      {card.pill}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 mx-auto max-w-2xl rounded-xl border border-slate-200/80 bg-white px-5 py-3.5 text-xs text-slate-500 shadow-2xs">
              Membership eligibility, share subscription, voting rights and member benefits are
              subject to the society&apos;s approved bye-laws.
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
