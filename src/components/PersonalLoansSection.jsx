import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import agroCropLoanImg from '../assets/agro-crop-loan.jpg';
import agroEquipmentLoanImg from '../assets/agro-equipment-loan.jpg';
import agroStorageLoanImg from '../assets/agro-storage-loan.jpg';


export default function PersonalLoansSection() {
  const { t } = useTranslation();

  const LOAN_PURPOSES = [
    {
      id: 1,
      title: t("agroLoans.cropCultivationTitle", "Crop & Cultivation Loans"),
      description: t("agroLoans.cropCultivationDesc", "Seasonal working capital for seeds, organic inputs, drip irrigation, and sustainable farming."),
      image: agroCropLoanImg,
      buttonText: t("common.findOutMore", "Find out more")
    },
    {
      id: 2,
      title: t("agroLoans.farmEquipmentTitle", "Agri-Equipment & Tractor Loans"),
      description: t("agroLoans.farmEquipmentDesc", "Affordable cooperative financing for tractors, harvesters, and modern farm mechanization."),
      image: agroEquipmentLoanImg,
      buttonText: t("common.findOutMore", "Find out more")
    },
    {
      id: 3,
      title: t("agroLoans.agroStorageTitle", "Agri-Produce & Storage Loans"),
      description: t("agroLoans.agroStorageDesc", "Post-harvest warehouse credit and cooperative marketing support to maximize farmer returns."),
      image: agroStorageLoanImg,
      buttonText: t("common.findOutMore", "Find out more")
    }
  ];

  return (
    <section className="py-20 lg:py-28 bg-white select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header - Left-aligned starting from the left edge */}
        <div className="text-left mb-12 sm:mb-14">
          <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-serif font-bold text-slate-900 leading-[1.15]">
            {t("agroLoans.title", "Agricultural loans for every farming need")}
          </h2>
          <p className="text-sm sm:text-base text-slate-400 mt-2.5 font-normal">
            {t("agroLoans.subtitle", "Empowering agro-cooperative members and rural farming communities")}
          </p>
        </div>

        {/* 3 Purpose Cards matching reference layout and alignment */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {LOAN_PURPOSES.map((item) => (
            <div
              key={item.id}
              className="flex flex-col bg-[#f3f5f7] overflow-hidden shadow-none transition-all duration-300 group"
            >
              {/* Image Thumbnail */}
              <div className="h-64 sm:h-72 w-full overflow-hidden">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>

              {/* Card Body: Left-aligned, matching reference sizing */}
              <div className="bg-[#f3f5f7] p-8 sm:p-10 text-left flex flex-col justify-between flex-1">
                <div>
                  <h3 className="font-serif font-bold text-2xl lg:text-[26px] text-slate-800 mb-3 sm:mb-4 text-left leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-slate-500 leading-relaxed mb-8 font-normal text-left">
                    {item.description}
                  </p>
                </div>

                {/* Left-Aligned Signature Teal Action Button */}
                <div className="pt-2 text-left">
                  <Link
                    to="/loans"
                    className="inline-flex items-center justify-center bg-[#00b4a7] hover:bg-[#009e93] text-white font-medium text-sm sm:text-[15px] px-6 sm:px-7 py-3 rounded-[3px] transition-colors cursor-pointer tracking-normal shadow-xs hover:shadow-md"
                  >
                    {item.buttonText}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
