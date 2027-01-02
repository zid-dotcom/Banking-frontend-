import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Features from './pages/Features';
import Loans from './pages/Loans';
import Blog from './pages/Blog';
import Contact from './pages/Contact';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import AgroCooperative from './pages/AgroCooperative';
import SuperAdminLogin from './pages/SuperAdminLogin';
import MemberLogin from './pages/MemberLogin';
import StaffLogin from './pages/StaffLogin';
import MemberDashboard from './pages/dashboard/MemberDashboard';
import MemberSavingsSchemes from './pages/dashboard/MemberSavingsSchemes';
import MemberInvestmentSchemes from './pages/dashboard/MemberInvestmentSchemes';
import MemberAccountTransactions from './pages/dashboard/MemberAccountTransactions';
import MemberFdMisSchemes from './pages/dashboard/MemberFdMisSchemes';
import MemberLoanSchemes from './pages/dashboard/MemberLoanSchemes';
import MemberHelpdesk from './pages/dashboard/MemberHelpdesk';
import MemberAnnouncements from './pages/dashboard/MemberAnnouncements';
import MemberNotifications from './pages/dashboard/MemberNotifications';
import MemberNominee from './pages/dashboard/MemberNominee';
import MyProfile from './pages/dashboard/MyProfile';
import MemberSecurityEvents from './pages/dashboard/MemberSecurityEvents';
import StaffDashboard from './pages/dashboard/StaffDashboard';
import StaffMyApplications from './pages/dashboard/StaffMyApplications';
import StaffSharesPage from './pages/dashboard/StaffSharesPage';
import StaffShareWorkflowPage from './pages/dashboard/StaffShareWorkflowPage';
import StaffCashReconciliation from './pages/dashboard/StaffCashReconciliation';
import StaffBranchHoliday from './pages/dashboard/StaffBranchHoliday';
import BranchCashDayHolidays from './pages/dashboard/BranchCashDayHolidays';
import CashDayReports from './pages/dashboard/CashDayReports';
import CashDaySummary from './pages/dashboard/CashDaySummary';
import AccountantBankOutflows from './pages/dashboard/AccountantBankOutflows';
import BranchManagerBankOutflows from './pages/dashboard/BranchManagerBankOutflows';
import OnlineTransactionReports from './pages/dashboard/OnlineTransactionReports';
import StaffCashOperations from './pages/dashboard/StaffCashOperations';
import StaffServiceRequests from './pages/dashboard/StaffServiceRequests';
import StaffMembers from './pages/dashboard/StaffMembers';
import StaffAnnouncements from './pages/dashboard/StaffAnnouncements';
import StaffMonthlyTargets from './pages/dashboard/StaffMonthlyTargets';
import AccountantProductAccounts from './pages/dashboard/AccountantProductAccounts';

import BranchManagerMembers from './pages/dashboard/BranchManagerMembers';
import BranchManagerAllMembers from './pages/dashboard/BranchManagerAllMembers';
import BranchManagerStaff from './pages/dashboard/BranchManagerStaff';
import BranchManagerMonthlyTargets from './pages/dashboard/BranchManagerMonthlyTargets';
import BranchManagerCashTransactions from './pages/dashboard/BranchManagerCashTransactions';
import BranchManagerCashReconciliation from './pages/dashboard/BranchManagerCashReconciliation';
import BranchManagerNominees from './pages/dashboard/BranchManagerNominees';
import BranchManagerAnnouncements from './pages/dashboard/BranchManagerAnnouncements';
import BranchManagerServiceRequests from './pages/dashboard/BranchManagerServiceRequests';
import BranchManagerEmergencyCases from './pages/dashboard/BranchManagerEmergencyCases';
import BranchManagerSecurityEvents from './pages/dashboard/BranchManagerSecurityEvents';
import BranchManagerMemberPasswordUpdate from './pages/dashboard/BranchManagerMemberPasswordUpdate';
import BranchManagerMembershipSettings from './pages/dashboard/BranchManagerMembershipSettings';
import BranchManagerWithdrawalLimit from './pages/dashboard/BranchManagerWithdrawalLimit';

import SuperAdminDashboard from './pages/dashboard/SuperAdminDashboard';
import SuperAdminOffices from './pages/dashboard/SuperAdminOffices';
import SuperAdminAccountProductCodes from './pages/dashboard/SuperAdminAccountProductCodes';
import SuperAdminShareSettings from './pages/dashboard/SuperAdminShareSettings';
import SuperAdminApprovedRecordsPage from './pages/dashboard/SuperAdminApprovedRecordsPage';
import SuperAdminRoles from './pages/dashboard/SuperAdminRoles';
import SuperAdminEmployees from './pages/dashboard/SuperAdminEmployees';
import SuperAdminUsers from './pages/dashboard/SuperAdminUsers';
import AgricultureFarmersPage from './pages/dashboard/AgricultureFarmersPage';
import AgricultureLandPage from './pages/dashboard/AgricultureLandPage';
import AgricultureCropsPage from './pages/dashboard/AgricultureCropsPage';
import AgricultureInputCategoriesPage from './pages/dashboard/AgricultureInputCategoriesPage';
import AgricultureInputsPage from './pages/dashboard/AgricultureInputsPage';
import AgricultureCultivationsPage from './pages/dashboard/AgricultureCultivationsPage';
import AgricultureCultivationInputsPage from './pages/dashboard/AgricultureCultivationInputsPage';
import AgricultureCultivationExpensesPage from './pages/dashboard/AgricultureCultivationExpensesPage';
import AgricultureHarvestsPage from './pages/dashboard/AgricultureHarvestsPage';
import AgricultureTradePage from './pages/dashboard/AgricultureTradePage';
import AgricultureLoanSchemesPage from './pages/dashboard/AgricultureLoanSchemesPage';
import AgricultureLoanVerificationsPage from './pages/dashboard/AgricultureLoanVerificationsPage';
import AgricultureLoanApplicationsPage from './pages/dashboard/AgricultureLoanApplicationsPage';
import AgricultureLoanApprovalsPage from './pages/dashboard/AgricultureLoanApprovalsPage';
import ItAdminPendingLogins from './pages/dashboard/ItAdminPendingLogins';
import ItAdminUsers from './pages/dashboard/ItAdminUsers';
import HrHeadEmployees from './pages/dashboard/HrHeadEmployees';
import HrHeadDirectory from './pages/dashboard/HrHeadDirectory';
import CostCentres from './pages/dashboard/CostCentres';
import SuperAdminBranches from './pages/dashboard/SuperAdminBranches';
import SuperAdminBranchAdmin from './pages/dashboard/SuperAdminBranchAdmin';
import SuperAdminStaff from './pages/dashboard/SuperAdminStaff';
import SuperAdminMembers from './pages/dashboard/SuperAdminMembers';
import SuperAdminSchemeCatalogue from './pages/dashboard/SuperAdminSchemeCatalogue';
import SuperAdminMemberRegistrationSettings from './pages/dashboard/SuperAdminMemberRegistrationSettings';
import MemberActivationCodePage from './pages/dashboard/MemberActivationCodePage';
import StaffMemberRegistrationApplication from './pages/dashboard/StaffMemberRegistrationApplication';
import MemberRegistrationPaymentReview from './pages/dashboard/MemberRegistrationPaymentReview';
import CashPaymentReview from './pages/dashboard/CashPaymentReview';
import StaffAccountApplicationsPage from './pages/dashboard/StaffAccountApplicationsPage';
import StaffInvestmentEnrollmentsPage from './pages/dashboard/StaffInvestmentEnrollmentsPage';
import CollectionAgentInvestmentCollections from './pages/dashboard/CollectionAgentInvestmentCollections';
import StaffWorkflowHistoryPage from './pages/dashboard/StaffWorkflowHistoryPage';
import ApprovedMembersPage from './pages/dashboard/ApprovedMembersPage';
import StaffSchemeCatalogue from './pages/dashboard/StaffSchemeCatalogue';
import SuperAdminStaffRoles from './pages/dashboard/SuperAdminStaffRoles';
import PasswordUpdate from './pages/dashboard/PasswordUpdate';
import SuperAdminMonthlyTargets from './pages/dashboard/SuperAdminMonthlyTargets';
import SuperAdminCashTransactions from './pages/dashboard/SuperAdminCashTransactions';
import SuperAdminCashReconciliation from './pages/dashboard/SuperAdminCashReconciliation';
import SuperAdminAnnouncements from './pages/dashboard/SuperAdminAnnouncements';
import SuperAdminServiceRequests from './pages/dashboard/SuperAdminServiceRequests';
import SuperAdminEmergencyCases from './pages/dashboard/SuperAdminEmergencyCases';
import SuperAdminSecurityEvents from './pages/dashboard/SuperAdminSecurityEvents';
import EnquiryModal from './components/EnquiryModal';
import PortalModal from './components/PortalModal';
import ChatWithUsWidget from './components/ChatWithUsWidget';
import SideActionToolbar from './components/SideActionToolbar';
import { ArrowUp } from 'lucide-react';

// Scroll to top on route change
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function BranchManagerDashboardRedirect() {
  let user = {};
  try {
    user = JSON.parse(localStorage.getItem('staff_user') || '{}');
  } catch {
    user = {};
  }
  const role = String(user.role_code || user.role_name || user.role || '').toLowerCase();
  const isBranchManager = role.includes('branch_manager') || role.includes('branch manager');
  const hasStaffToken = Boolean(localStorage.getItem('access_token') || localStorage.getItem('staff_token'));

  return <Navigate to={isBranchManager && hasStaffToken ? '/staff/dashboard' : '/staff-login'} replace />;
}

function MainApp() {
  const location = useLocation();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryData, setEnquiryData] = useState(null);
  const [portalOpen, setPortalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Isolated administrative & member login routes
  const isSuperAdminLoginRoute = location.pathname === '/super-admin/login';
  const isBranchManagerLoginRoute = 
    location.pathname === '/branch-manager-login' || 
    location.pathname === '/branch-admin-login' || 
    location.pathname === '/branch-manager/login' ||
    location.pathname === '/branch/login';
  const isMemberLoginRoute = location.pathname === '/member-login' || location.pathname === '/member/login';
  const isStaffLoginRoute = location.pathname === '/staff-login' || location.pathname === '/staff/login';

  // Isolated role-based dashboard routes
  const isDashboardRoute =
    !isSuperAdminLoginRoute &&
    !isBranchManagerLoginRoute &&
    !isMemberLoginRoute &&
    !isStaffLoginRoute && (
      location.pathname.startsWith('/member/') ||
      location.pathname.startsWith('/branch-manager/') ||
      location.pathname.startsWith('/branch-admin/') ||
      location.pathname.startsWith('/super-admin/') ||
      location.pathname.startsWith('/staff/')
    );

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleOpenEnquiry = (data = null) => {
    setEnquiryData(data);
    setEnquiryOpen(true);
  };

  const handleCloseEnquiry = () => {
    setEnquiryOpen(false);
    setEnquiryData(null);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // If on /super-admin/login, render isolated full-screen Super Admin portal
  if (isSuperAdminLoginRoute) {
    return (
      <Routes>
        <Route path="/super-admin/login" element={<SuperAdminLogin />} />
      </Routes>
    );
  }

  // Legacy Branch Manager login URLs now use the shared staff login.
  if (isBranchManagerLoginRoute) {
    return <Navigate to="/staff-login" replace />;
  }

  // If on /member-login, render isolated full-screen Member portal
  if (isMemberLoginRoute) {
    return (
      <Routes>
        <Route path="/member-login" element={<MemberLogin />} />
        <Route path="/member/login" element={<MemberLogin />} />
      </Routes>
    );
  }

  // If on /staff-login, render isolated full-screen Staff portal
  if (isStaffLoginRoute) {
    return (
      <Routes>
        <Route path="/staff-login" element={<StaffLogin />} />
        <Route path="/staff/login" element={<StaffLogin />} />
      </Routes>
    );
  }

  // If on any role dashboard route, render isolated modular dashboard view
  if (isDashboardRoute) {
    return (
      <Routes>
        {/* Super Admin Core API Routes */}
        <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
        <Route path="/super-admin/offices" element={<SuperAdminOffices />} />
        <Route path="/super-admin/account-product-codes" element={<SuperAdminAccountProductCodes />} />
        <Route path="/super-admin/share-settings" element={<SuperAdminShareSettings />} />
        <Route path="/super-admin/approved-savings-applications" element={<SuperAdminApprovedRecordsPage recordType="savings" />} />
        <Route path="/super-admin/approved-fd-accounts" element={<SuperAdminApprovedRecordsPage recordType="fd" />} />
        <Route path="/super-admin/approved-shares" element={<SuperAdminApprovedRecordsPage recordType="shares" />} />
        <Route path="/super-admin/cost-centres" element={<CostCentres role="super_admin" />} />
        <Route path="/super-admin/roles" element={<SuperAdminRoles />} />
        <Route path="/super-admin/employees" element={<SuperAdminEmployees />} />
        <Route path="/super-admin/users" element={<SuperAdminUsers />} />
        <Route path="/super-admin/member-registration-settings" element={<SuperAdminMemberRegistrationSettings />} />
        <Route path="/super-admin/member-activation" element={<MemberActivationCodePage portal="super_admin" />} />
        <Route path="/super-admin/approved-members" element={<ApprovedMembersPage role="super_admin" />} />
        <Route path="/super-admin/agriculture/farmers" element={<AgricultureFarmersPage portal="super_admin" />} />
        <Route path="/super-admin/agriculture/land" element={<AgricultureLandPage />} />
        <Route path="/super-admin/agriculture/crops" element={<AgricultureCropsPage />} />
        <Route path="/super-admin/agriculture/input-categories" element={<AgricultureInputCategoriesPage />} />
        <Route path="/super-admin/agriculture/inputs" element={<AgricultureInputsPage />} />
        <Route path="/super-admin/agriculture/cultivations" element={<AgricultureCultivationsPage />} />
        <Route path="/super-admin/agriculture/cultivation-inputs" element={<AgricultureCultivationInputsPage />} />
        <Route path="/super-admin/agriculture/cultivation-expenses" element={<AgricultureCultivationExpensesPage />} />
        <Route path="/super-admin/agriculture/harvests" element={<AgricultureHarvestsPage />} />
        <Route path="/super-admin/agriculture/suppliers" element={<AgricultureTradePage section="suppliers" />} />
        <Route path="/super-admin/agriculture/buyers" element={<AgricultureTradePage section="buyers" />} />
        <Route path="/super-admin/agriculture/procurements" element={<AgricultureTradePage section="procurements" />} />
        <Route path="/super-admin/agriculture/stock" element={<AgricultureTradePage section="stock" />} />
        <Route path="/super-admin/agriculture/sales" element={<AgricultureTradePage section="sales" />} />
        <Route path="/super-admin/agriculture/loan-schemes" element={<AgricultureLoanSchemesPage />} />
        <Route path="/staff/agriculture/loan-verifications" element={<AgricultureLoanVerificationsPage />} />
        <Route path="/staff/agriculture/loan-applications" element={<AgricultureLoanApplicationsPage />} />
        <Route path="/staff/agriculture/loan-approvals" element={<AgricultureLoanApprovalsPage />} />
        <Route path="/super-admin/agriculture/trade" element={<Navigate to="/super-admin/agriculture/suppliers" replace />} />

        {/* Super Admin Legacy Redirects */}
        <Route path="/super-admin/overview" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="/super-admin/branch-overview" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="/super-admin/branches" element={<Navigate to="/super-admin/offices" replace />} />
        <Route path="/super-admin/branch-admins" element={<Navigate to="/super-admin/users" replace />} />
        <Route path="/super-admin/branch-admin" element={<Navigate to="/super-admin/users" replace />} />
        <Route path="/super-admin/staff-roles" element={<Navigate to="/super-admin/roles" replace />} />
        <Route path="/super-admin/staff-role" element={<Navigate to="/super-admin/roles" replace />} />
        <Route path="/super-admin/staff" element={<Navigate to="/super-admin/employees" replace />} />
        <Route path="/super-admin/branch-staff" element={<Navigate to="/super-admin/employees" replace />} />
        <Route path="/super-admin/staff-members" element={<Navigate to="/super-admin/employees" replace />} />
        <Route path="/super-admin/savings-schemes" element={<SuperAdminSchemeCatalogue type="savings" />} />
        <Route path="/super-admin/savings-scheme" element={<SuperAdminSchemeCatalogue type="savings" />} />
        <Route path="/super-admin/savings" element={<SuperAdminSchemeCatalogue type="savings" />} />
        <Route path="/super-admin/investment-schemes" element={<SuperAdminSchemeCatalogue type="investment" />} />
        <Route path="/super-admin/investment-scheme" element={<SuperAdminSchemeCatalogue type="investment" />} />
        <Route path="/super-admin/investments" element={<SuperAdminSchemeCatalogue type="investment" />} />
        <Route path="/super-admin/deposit-schemes" element={<SuperAdminSchemeCatalogue type="deposit" />} />
        <Route path="/super-admin/monthly-targets" element={<SuperAdminMonthlyTargets />} />
        <Route path="/super-admin/monthly-target" element={<SuperAdminMonthlyTargets />} />
        <Route path="/super-admin/targets" element={<SuperAdminMonthlyTargets />} />
        <Route path="/super-admin/cash-transactions" element={<SuperAdminCashTransactions />} />
        <Route path="/super-admin/cash-operations" element={<SuperAdminCashTransactions />} />
        <Route path="/super-admin/cash-reconciliation" element={<SuperAdminCashReconciliation />} />
        <Route path="/super-admin/cash-reconciliations" element={<SuperAdminCashReconciliation />} />
        <Route path="/super-admin/cash-day-reports" element={<CashDayReports audience="super_admin" />} />
        <Route path="/super-admin/cash-day-summary" element={<CashDaySummary audience="super_admin" />} />
        <Route path="/super-admin/online-transaction-reports" element={<OnlineTransactionReports audience="super_admin" />} />
        <Route path="/super-admin/fd-mis-schemes" element={<SuperAdminSchemeCatalogue type="deposit" />} />
        <Route path="/super-admin/fd-mis-scheme" element={<SuperAdminSchemeCatalogue type="deposit" />} />
        <Route path="/super-admin/fd-mis" element={<SuperAdminSchemeCatalogue type="deposit" />} />
        <Route path="/super-admin/loan-schemes" element={<SuperAdminSchemeCatalogue type="loan" />} />
        <Route path="/super-admin/loan-scheme" element={<SuperAdminSchemeCatalogue type="loan" />} />
        <Route path="/super-admin/schemes" element={<SuperAdminSchemeCatalogue />} />
        <Route path="/super-admin/announcements" element={<SuperAdminAnnouncements />} />
        <Route path="/super-admin/announcement" element={<SuperAdminAnnouncements />} />
        <Route path="/super-admin/service-requests" element={<SuperAdminServiceRequests />} />
        <Route path="/super-admin/service-request" element={<SuperAdminServiceRequests />} />
        <Route path="/super-admin/emergency-cases" element={<SuperAdminEmergencyCases />} />
        <Route path="/super-admin/emergency" element={<SuperAdminEmergencyCases />} />
        <Route path="/super-admin/security-events" element={<SuperAdminSecurityEvents />} />
        <Route path="/super-admin/security" element={<SuperAdminSecurityEvents />} />
        <Route path="/super-admin/members" element={<SuperAdminMembers />} />
        <Route path="/super-admin/password-update" element={<PasswordUpdate />} />
        <Route path="/super-admin/change-password" element={<PasswordUpdate />} />

        {/* Branch Manager Routes */}
        <Route path="/branch-manager/dashboard" element={<BranchManagerDashboardRedirect />} />
        <Route path="/branch-admin/dashboard" element={<BranchManagerDashboardRedirect />} />
        <Route path="/branch-manager/branch-overview" element={<Navigate to="/branch-manager/dashboard" replace />} />
        <Route path="/branch-admin/branch-overview" element={<Navigate to="/branch-manager/dashboard" replace />} />
        <Route path="/branch-manager/overview" element={<Navigate to="/branch-manager/dashboard" replace />} />
        <Route path="/branch-admin/overview" element={<Navigate to="/branch-manager/dashboard" replace />} />
        <Route path="/branch-manager/members" element={<BranchManagerMembers />} />
        <Route path="/branch-admin/members" element={<BranchManagerMembers />} />
        <Route path="/branch-manager/withdrawal-limit" element={<BranchManagerWithdrawalLimit />} />
        <Route path="/branch-manager/all-members" element={<BranchManagerAllMembers />} />
        <Route path="/branch-admin/all-members" element={<BranchManagerAllMembers />} />
        <Route path="/branch-manager/membership-settings" element={<BranchManagerMembershipSettings />} />
        <Route path="/branch-admin/membership-settings" element={<BranchManagerMembershipSettings />} />
        <Route path="/branch-manager/member-registration-review" element={<MemberRegistrationPaymentReview portal="branch_manager" />} />
        <Route path="/branch-admin/member-registration-review" element={<MemberRegistrationPaymentReview portal="branch_manager" />} />
        <Route path="/branch-manager/savings-account-applications" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="savings" portal="branch_manager" />} />
        <Route path="/branch-admin/savings-account-applications" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="savings" portal="branch_manager" />} />
        <Route path="/branch-manager/fd-mis-applications" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="fd" portal="branch_manager" />} />
        <Route path="/branch-admin/fd-mis-applications" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="fd" portal="branch_manager" />} />
        <Route path="/branch-manager/workflow-history" element={<StaffWorkflowHistoryPage portal="branch_manager" />} />
        <Route path="/branch-admin/workflow-history" element={<StaffWorkflowHistoryPage portal="branch_manager" />} />
        <Route path="/branch-manager/approved-members" element={<ApprovedMembersPage role="branch_manager" />} />
        <Route path="/branch-admin/approved-members" element={<ApprovedMembersPage role="branch_manager" />} />
        <Route path="/branch-manager/member-registration" element={<StaffMemberRegistrationApplication portal="branch_manager" />} />
        <Route path="/branch-admin/member-registration" element={<StaffMemberRegistrationApplication portal="branch_manager" />} />
        <Route path="/branch-manager/member-activation" element={<MemberActivationCodePage portal="branch_manager" />} />
        <Route path="/branch-admin/member-activation" element={<MemberActivationCodePage portal="branch_manager" />} />
        <Route path="/branch-manager/shares" element={<StaffSharesPage portal="branch_manager" />} />
        <Route path="/branch-admin/shares" element={<StaffSharesPage portal="branch_manager" />} />
        <Route path="/branch-manager/share-approvals" element={<StaffShareWorkflowPage portal="branch_manager" reviewer="branch_manager" />} />
        <Route path="/branch-admin/share-approvals" element={<StaffShareWorkflowPage portal="branch_manager" reviewer="branch_manager" />} />
        <Route path="/branch-manager/investment-enrollments" element={<StaffInvestmentEnrollmentsPage reviewer="branch_manager" portal="branch_manager" />} />
        <Route path="/branch-admin/investment-enrollments" element={<StaffInvestmentEnrollmentsPage reviewer="branch_manager" portal="branch_manager" />} />
        <Route path="/branch-manager/nominees" element={<BranchManagerNominees />} />
        <Route path="/branch-admin/nominees" element={<BranchManagerNominees />} />
        <Route path="/branch-manager/nominee" element={<BranchManagerNominees />} />
        <Route path="/branch-admin/nominee" element={<BranchManagerNominees />} />
        <Route path="/branch-manager/staff" element={<BranchManagerStaff />} />
        <Route path="/branch-admin/staff" element={<BranchManagerStaff />} />
        <Route path="/branch-manager/schemes" element={<StaffSchemeCatalogue key="branch-manager-loan" type="loan" portal="branch_manager" />} />
        <Route path="/branch-admin/schemes" element={<StaffSchemeCatalogue key="branch-manager-loan" type="loan" portal="branch_manager" />} />
        <Route path="/branch-manager/savings-schemes" element={<StaffSchemeCatalogue key="branch-manager-savings" type="savings" portal="branch_manager" />} />
        <Route path="/branch-admin/savings-schemes" element={<StaffSchemeCatalogue key="branch-manager-savings" type="savings" portal="branch_manager" />} />
        <Route path="/branch-manager/investment-schemes" element={<StaffSchemeCatalogue key="branch-manager-investment" type="investment" portal="branch_manager" />} />
        <Route path="/branch-admin/investment-schemes" element={<StaffSchemeCatalogue key="branch-manager-investment" type="investment" portal="branch_manager" />} />
        <Route path="/branch-manager/investments" element={<StaffSchemeCatalogue key="branch-manager-investment" type="investment" portal="branch_manager" />} />
        <Route path="/branch-admin/investments" element={<StaffSchemeCatalogue key="branch-manager-investment" type="investment" portal="branch_manager" />} />
        <Route path="/branch-manager/monthly-targets" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-admin/monthly-targets" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-manager/monthly-target" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-admin/monthly-target" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-manager/targets" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-admin/targets" element={<BranchManagerMonthlyTargets />} />
        <Route path="/branch-manager/cash-transactions" element={<BranchManagerCashTransactions />} />
        <Route path="/branch-admin/cash-transactions" element={<BranchManagerCashTransactions />} />
        <Route path="/branch-manager/cash-operations" element={<BranchManagerCashTransactions />} />
        <Route path="/branch-admin/cash-operations" element={<BranchManagerCashTransactions />} />
        <Route path="/branch-manager/cash-reconciliation" element={<BranchManagerCashReconciliation />} />
        <Route path="/branch-admin/cash-reconciliation" element={<BranchManagerCashReconciliation />} />
        <Route path="/branch-manager/cash-reconciliations" element={<BranchManagerCashReconciliation />} />
        <Route path="/branch-admin/cash-reconciliations" element={<BranchManagerCashReconciliation />} />
        <Route path="/branch-manager/branch-holidays" element={<BranchCashDayHolidays audience="branch_manager" />} />
        <Route path="/branch-admin/branch-holidays" element={<BranchCashDayHolidays audience="branch_manager" />} />
        <Route path="/branch-manager/cash-day-reports" element={<CashDayReports audience="branch_manager" />} />
        <Route path="/branch-admin/cash-day-reports" element={<CashDayReports audience="branch_manager" />} />
        <Route path="/branch-manager/cash-day-summary" element={<CashDaySummary audience="branch_manager" />} />
        <Route path="/branch-admin/cash-day-summary" element={<CashDaySummary audience="branch_manager" />} />
        <Route path="/branch-manager/bank-outflows" element={<BranchManagerBankOutflows />} />
        <Route path="/branch-admin/bank-outflows" element={<BranchManagerBankOutflows />} />
        <Route path="/branch-manager/online-transaction-reports" element={<OnlineTransactionReports audience="branch_manager" />} />
        <Route path="/branch-admin/online-transaction-reports" element={<OnlineTransactionReports audience="branch_manager" />} />
        <Route path="/branch-manager/fd-mis-schemes" element={<StaffSchemeCatalogue key="branch-manager-fd" type="fd" portal="branch_manager" />} />
        <Route path="/branch-admin/fd-mis-schemes" element={<StaffSchemeCatalogue key="branch-manager-fd" type="fd" portal="branch_manager" />} />
        <Route path="/branch-manager/loan-schemes" element={<StaffSchemeCatalogue key="branch-manager-loan" type="loan" portal="branch_manager" />} />
        <Route path="/branch-admin/loan-schemes" element={<StaffSchemeCatalogue key="branch-manager-loan" type="loan" portal="branch_manager" />} />
        <Route path="/branch-manager/announcements" element={<BranchManagerAnnouncements />} />
        <Route path="/branch-admin/announcements" element={<BranchManagerAnnouncements />} />
        <Route path="/branch-manager/service-requests" element={<BranchManagerServiceRequests />} />
        <Route path="/branch-admin/service-requests" element={<BranchManagerServiceRequests />} />
        <Route path="/branch-manager/emergency-cases" element={<BranchManagerEmergencyCases />} />
        <Route path="/branch-admin/emergency-cases" element={<BranchManagerEmergencyCases />} />
        <Route path="/branch-manager/emergency" element={<BranchManagerEmergencyCases />} />
        <Route path="/branch-admin/emergency" element={<BranchManagerEmergencyCases />} />
        <Route path="/branch-manager/security-events" element={<BranchManagerSecurityEvents />} />
        <Route path="/branch-admin/security-events" element={<BranchManagerSecurityEvents />} />
        <Route path="/branch-manager/security" element={<BranchManagerSecurityEvents />} />
        <Route path="/branch-admin/security" element={<BranchManagerSecurityEvents />} />
        <Route path="/branch-manager/helpdesk" element={<BranchManagerServiceRequests />} />
        <Route path="/branch-admin/helpdesk" element={<BranchManagerServiceRequests />} />
        <Route path="/branch-manager/member-password-update" element={<BranchManagerMemberPasswordUpdate />} />
        <Route path="/branch-admin/member-password-update" element={<BranchManagerMemberPasswordUpdate />} />
        <Route path="/branch-manager/password-update" element={<PasswordUpdate />} />
        <Route path="/branch-admin/password-update" element={<PasswordUpdate />} />
        <Route path="/branch-manager/change-password" element={<PasswordUpdate />} />
        <Route path="/branch-admin/change-password" element={<PasswordUpdate />} />
        <Route path="/branch-manager/my-applications/member-registrations" element={<StaffMyApplications applicationType="member" portal="branch_manager" />} />
        <Route path="/branch-manager/my-applications/savings" element={<StaffMyApplications applicationType="savings" portal="branch_manager" />} />
        <Route path="/branch-manager/*" element={<Navigate to="/branch-manager/dashboard" replace />} />

        {/* Member Page Routes */}
        <Route path="/member/dashboard" element={<MemberDashboard />} />
        <Route path="/member/profile" element={<MyProfile />} />
        <Route path="/member/profile/full" element={<MyProfile />} />
        <Route path="/member/nominee" element={<MemberNominee />} />
        <Route path="/member/nominees" element={<MemberNominee />} />
        <Route path="/member/savings-schemes" element={<MemberSavingsSchemes />} />
        <Route path="/member/investment-schemes" element={<MemberInvestmentSchemes />} />
        <Route path="/member/investments" element={<MemberInvestmentSchemes />} />
        <Route path="/member/account-transactions" element={<Navigate to="/member/dashboard" replace />} />
        <Route path="/member/transactions" element={<Navigate to="/member/dashboard" replace />} />
        <Route path="/member/cash-transactions" element={<Navigate to="/member/dashboard" replace />} />
        <Route path="/member/fd-mis-schemes" element={<MemberFdMisSchemes />} />
        <Route path="/member/loan-schemes" element={<MemberLoanSchemes />} />
        <Route path="/member/announcements" element={<MemberAnnouncements />} />
        <Route path="/member/notifications" element={<MemberNotifications />} />
        <Route path="/member/security" element={<MemberSecurityEvents />} />
        <Route path="/member/security-events" element={<MemberSecurityEvents />} />
        <Route path="/member/helpdesk" element={<MemberHelpdesk />} />
        <Route path="/member/service-requests" element={<MemberHelpdesk />} />
        <Route path="/member/password-update" element={<PasswordUpdate />} />
        <Route path="/member/change-password" element={<PasswordUpdate />} />
        <Route path="/member/*" element={<Navigate to="/member/dashboard" replace />} />

        {/* Staff Dashboard Routes */}
        <Route path="/staff/dashboard" element={<StaffDashboard />} />
        <Route path="/staff/all-members" element={<BranchManagerAllMembers portal="staff" />} />
        <Route
          path="/staff/all-members/district"
          element={<BranchManagerAllMembers portal="staff" audience="district_accountant" />}
        />
        <Route
          path="/staff/all-members/branch-accountant"
          element={<BranchManagerAllMembers portal="staff" audience="branch_accountant" />}
        />
        <Route path="/staff/my-applications/member-registrations" element={<StaffMyApplications applicationType="member" />} />
        <Route path="/staff/my-applications/savings" element={<StaffMyApplications applicationType="savings" />} />
        <Route path="/staff/my-applications/shares" element={<StaffMyApplications applicationType="shares" />} />
        <Route path="/staff/my-applications/investments" element={<StaffMyApplications applicationType="investment" />} />
        <Route path="/staff/member-activation" element={<MemberActivationCodePage portal="staff" />} />
        <Route path="/staff/shares" element={<StaffSharesPage />} />
        <Route path="/staff/share-verification" element={<StaffShareWorkflowPage />} />
        <Route path="/staff/share-approvals" element={<StaffShareWorkflowPage reviewer="branch_manager" />} />
        <Route path="/staff/share-cash-receipts" element={<StaffShareWorkflowPage reviewer="cashier" />} />
        <Route path="/staff/member-registration" element={<StaffMemberRegistrationApplication />} />
        <Route path="/staff/member-registration-review" element={<MemberRegistrationPaymentReview />} />
        <Route path="/staff/cash-payment-review" element={<CashPaymentReview />} />
        <Route path="/staff/account-applications/savings" element={<StaffAccountApplicationsPage reviewer="cashier" accountType="savings" />} />
        <Route path="/staff/account-applications/fd-mis" element={<StaffAccountApplicationsPage reviewer="cashier" accountType="fd" />} />
        <Route path="/staff/account-applications/online/savings" element={<StaffAccountApplicationsPage reviewer="accountant" accountType="savings" />} />
        <Route path="/staff/account-applications/online/fd-mis" element={<StaffAccountApplicationsPage reviewer="accountant" accountType="fd" />} />
        <Route path="/staff/account-applications/accountant/fd-mis" element={<StaffAccountApplicationsPage reviewer="accountant" accountType="fd" />} />
        <Route path="/staff/account-applications/district/savings" element={<StaffAccountApplicationsPage reviewer="district_accountant" accountType="savings" />} />
        <Route path="/staff/account-applications/district/fd-mis" element={<StaffAccountApplicationsPage reviewer="district_accountant" accountType="fd" />} />
        <Route path="/staff/account-applications/manager/savings" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="savings" />} />
        <Route path="/staff/account-applications/manager/fd-mis" element={<StaffAccountApplicationsPage reviewer="branch_manager" accountType="fd" />} />
        <Route path="/staff/investment-enrollments/cashier" element={<StaffInvestmentEnrollmentsPage reviewer="cashier" />} />
        <Route path="/staff/investment-enrollments/accountant" element={<StaffInvestmentEnrollmentsPage reviewer="accountant" />} />
        <Route path="/staff/investment-enrollments/district-accountant" element={<StaffInvestmentEnrollmentsPage reviewer="district_accountant" />} />
        <Route path="/staff/investment-enrollments/manager" element={<StaffInvestmentEnrollmentsPage reviewer="branch_manager" />} />
        <Route path="/staff/workflow-history" element={<StaffWorkflowHistoryPage />} />
        <Route path="/staff/approved-members" element={<ApprovedMembersPage />} />
        <Route path="/staff/cashier-holidays" element={<BranchCashDayHolidays audience="cashier" />} />
        <Route path="/staff/branch-manager-holidays" element={<BranchCashDayHolidays audience="branch_manager" portalRole="staff" />} />
        <Route path="/staff/branch-manager/withdrawal-limit" element={<BranchManagerWithdrawalLimit portalRole="staff" />} />
        <Route path="/staff/cash-day-reports" element={<CashDayReports />} />
        <Route path="/staff/cash-day-summary" element={<CashDaySummary audience="accountant" />} />
        <Route path="/staff/bank-outflows" element={<AccountantBankOutflows />} />
        <Route path="/staff/branch-manager/cash-day-reports" element={<CashDayReports audience="branch_manager" portalRole="staff" />} />
        <Route path="/staff/branch-manager/cash-day-summary" element={<CashDaySummary audience="branch_manager" portalRole="staff" />} />
        <Route path="/staff/branch-manager/bank-outflows" element={<BranchManagerBankOutflows portalRole="staff" />} />
        <Route path="/staff/online-transaction-reports" element={<OnlineTransactionReports audience="accountant" />} />
        <Route path="/staff/branch-manager/online-transaction-reports" element={<OnlineTransactionReports audience="branch_manager" portalRole="staff" />} />
        <Route path="/staff/schemes" element={<StaffSchemeCatalogue key="loan" type="loan" />} />
        <Route path="/staff/loan-schemes" element={<StaffSchemeCatalogue key="loan" type="loan" />} />
        <Route path="/staff/investment-schemes" element={<StaffSchemeCatalogue key="investment" type="investment" />} />
        <Route path="/staff/fd-schemes" element={<StaffSchemeCatalogue key="fd" type="fd" />} />
        <Route path="/staff/savings-schemes" element={<StaffSchemeCatalogue key="savings" type="savings" />} />
        <Route path="/staff/it-admin/pending-logins" element={<ItAdminPendingLogins />} />
        <Route path="/staff/it-admin/users" element={<ItAdminUsers />} />
        <Route path="/staff/hr/employees" element={<HrHeadEmployees />} />
        <Route path="/staff/hr/directory" element={<HrHeadDirectory />} />
        <Route path="/staff/finance/cost-centres" element={<CostCentres role="staff" />} />
        <Route path="/staff/monthly-targets" element={<StaffMonthlyTargets />} />
        <Route path="/staff/monthly-target" element={<StaffMonthlyTargets />} />
        <Route path="/staff/targets" element={<StaffMonthlyTargets />} />
        <Route path="/staff/cash-reconciliation" element={<StaffCashReconciliation />} />
        <Route path="/staff/cash-day" element={<StaffCashReconciliation />} />
        <Route path="/staff/branch-holiday" element={<StaffBranchHoliday />} />
        <Route path="/staff/reconciliation" element={<StaffCashReconciliation />} />
        <Route path="/staff/cash-operations" element={<StaffCashOperations />} />
        <Route path="/staff/collection-agent/collections" element={<CollectionAgentInvestmentCollections />} />
        <Route path="/staff/agriculture/farmers" element={<AgricultureFarmersPage portal="staff" />} />
        <Route path="/staff/service-requests" element={<StaffServiceRequests />} />
        <Route path="/staff/helpdesk" element={<StaffServiceRequests />} />
        <Route path="/staff/customer-service" element={<StaffServiceRequests />} />
        <Route path="/staff/members" element={<StaffMembers />} />
        <Route path="/staff/view-members" element={<StaffMembers />} />
        <Route path="/staff/branch-members" element={<StaffMembers />} />
        <Route path="/staff/product-accounts" element={<AccountantProductAccounts />} />
        <Route path="/staff/fd-mis-accounts" element={<AccountantProductAccounts />} />
        <Route path="/staff/investment-accounts" element={<AccountantProductAccounts />} />
        <Route path="/staff/announcements" element={<StaffAnnouncements />} />
        <Route path="/staff/notices" element={<StaffAnnouncements />} />
        <Route path="/staff/password-update" element={<PasswordUpdate />} />
        <Route path="/staff/change-password" element={<PasswordUpdate />} />
        <Route path="/staff/*" element={<Navigate to="/staff/dashboard" replace />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative text-slate-800 bg-white font-sans selection:bg-[#ffba00] selection:text-slate-900">
      
      {/* Navbar */}
      <Navbar 
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onOpenPortalModal={() => setPortalOpen(true)} 
      />

      {/* Left Floating Action Toolbar */}
      {!mobileMenuOpen && <SideActionToolbar />}

      {/* Bottom-Right Floating "Chat with us!" Widget (Hidden when mobile menu is open) */}
      {!mobileMenuOpen && (
        <ChatWithUsWidget
          onClick={() => handleOpenEnquiry({ title: 'Online Member Help Desk' })}
        />
      )}

      {/* Back to top button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-10 right-8 z-40 w-10 h-10 rounded-full bg-[#161c28] text-[#ffba00] flex items-center justify-center shadow-lg hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Back to top"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Main Content Router */}
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/about" element={<About onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/features" element={<Features onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/agro-cooperative" element={<AgroCooperative onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/projects" element={<Projects onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/projects/:slug" element={<ProjectDetail onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/loans" element={<Loans onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/blog" element={<Blog onOpenEnquiry={handleOpenEnquiry} />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </main>

      {/* Footer */}
      <Footer />

      {/* Global Modals */}
      <EnquiryModal
        isOpen={enquiryOpen}
        onClose={handleCloseEnquiry}
        initialData={enquiryData}
      />

      <PortalModal
        isOpen={portalOpen}
        onClose={() => setPortalOpen(false)}
      />

    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <MainApp />
    </BrowserRouter>
  );
}
