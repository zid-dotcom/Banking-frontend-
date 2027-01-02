import React, { useState, useEffect } from 'react';
import { i18n } from '../../i18n/index.js';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Landmark,
  FileText,
  Users,
  Settings,
  LogOut,
  Building2,
  ShieldCheck,
  CreditCard,
  History,
  TrendingUp,
  Award,
  HelpCircle,
  X,
  UserCheck,
  User,
  PiggyBank,
  Coins,
  Headset,
  AlertOctagon,
  ShieldAlert,
  Calculator,
  Scale,
  KeyRound,
  Target,
  QrCode,
  Receipt,
  UserPlus,
  CalendarDays,
  BarChart3,
  ArrowUpRight,
  Sprout,
  MapPin,
  Leaf,
  Layers,
  Package,
  ClipboardList,
  PackageCheck,
  Truck,
  ShoppingBag,
  Boxes,
  ShoppingCart,
  Wheat,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import {
  getMemberUnreadCount,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../../services/memberService';
import {
  getBranchAdminEmergencyUnreadCount,
  getSuperadminEmergencyUnreadCount,
  EMERGENCY_UNREAD_UPDATED_EVENT,
} from '../../services/emergencyService';
import { getStaffCustomerServicePendingCount } from '../../services/serviceRequestService';
import {
  getBranchAccountantPendingCashApplications,
  getBranchAccountantPendingPayments,
  getBranchManagerPendingMemberApprovals,
  getDistrictAccountantPendingPayments,
} from '../../services/memberRegistrationApiService';

function getMemberRegistrationPendingCount(response) {
  if (Array.isArray(response)) return response.length;
  const applications = response?.applications
    || response?.pending_applications
    || response?.items
    || response?.results
    || response?.data?.applications
    || response?.data;
  if (Array.isArray(applications)) return applications.length;
  const count = response?.pending_count
    ?? response?.total_pending
    ?? response?.count
    ?? response?.data?.pending_count
    ?? response?.data?.count;
  return Number.isFinite(Number(count)) ? Number(count) : 0;
}

const SIDEBAR_MESSAGES = {
  branchDashboard: { id: 'sidebar.branchDashboard', message: 'Branch Dashboard' },
  staffDashboard: { id: 'sidebar.staffDashboard', message: 'Staff Dashboard' },
  dashboard: { id: 'sidebar.dashboard', message: 'Dashboard' },
  myProfile: { id: 'sidebar.myProfile', message: 'My Profile' },
  nomineeDetails: { id: 'sidebar.nomineeDetails', message: 'Nominee Details' },
  branchNominees: { id: 'sidebar.branchNominees', message: 'Branch Nominees' },
  savingsSchemes: { id: 'sidebar.savingsSchemes', message: 'Savings Schemes' },
  fdMisSchemes: { id: 'sidebar.fdMisSchemes', message: 'FD / MIS Schemes' },
  investmentSchemes: { id: 'sidebar.investmentSchemes', message: 'Investment Schemes' },
  loanSchemes: { id: 'sidebar.loanSchemes', message: 'Loan Schemes' },
  announcements: { id: 'sidebar.announcements', message: 'Announcements' },
  notifications: { id: 'sidebar.notifications', message: 'Notifications' },
  securityEvents: { id: 'sidebar.securityEvents', message: 'Security Events' },
  passwordUpdate: { id: 'sidebar.passwordUpdate', message: 'Password Update' },
  branchMembers: { id: 'sidebar.branchMembers', message: 'Branch Members' },
  membershipFeeSettings: { id: 'sidebar.membershipFeeSettings', message: 'Membership Fee Settings' },
  branchStaff: { id: 'sidebar.branchStaff', message: 'Branch Staff' },
  monthlyTargets: { id: 'sidebar.monthlyTargets', message: 'Monthly Targets' },
  serviceRequests: { id: 'sidebar.serviceRequests', message: 'Service Requests' },
  emergencyCases: { id: 'sidebar.emergencyCases', message: 'Emergency Cases' },
  memberPasswordUpdate: { id: 'sidebar.memberPasswordUpdate', message: 'Member Password Update' },
  branches: { id: 'sidebar.branches', message: 'Branches' },
  branchAdmins: { id: 'sidebar.branchAdmins', message: 'Branch Admins' },
  staffRoles: { id: 'sidebar.staffRoles', message: 'Staff Roles' },
  staffMembers: { id: 'sidebar.staffMembers', message: 'Staff Members' },
  pendingLogins: { id: 'sidebar.pendingLogins', message: 'Pending Logins' },
  userLogins: { id: 'sidebar.userLogins', message: 'User Logins' },
  employeeRegistry: { id: 'sidebar.employeeRegistry', message: 'Employee Registry' },
  officesDesignations: { id: 'sidebar.officesDesignations', message: 'Offices & Designations' },
  costCentres: { id: 'sidebar.costCentres', message: 'Cost Centres' },
  depositSchemes: { id: 'sidebar.depositSchemes', message: 'FD / MIS Schemes' },
  schemes: { id: 'sidebar.schemes', message: 'Schemes' },
  memberRegistrationSettings: { id: 'sidebar.memberRegistrationSettings', message: 'Member Registration Settings' },
  memberRegistrationApplications: { id: 'sidebar.memberRegistrationApplications', message: 'Member Registration' },
  memberRegistrationReview: { id: 'sidebar.memberRegistrationReview', message: 'Registration Applications' },
  cashPaymentReview: { id: 'sidebar.cashPaymentReview', message: 'Registration Applications' },
  myApplications: { id: 'sidebar.myApplications', message: 'My Applications' },
  myMemberRegistrations: { id: 'sidebar.myMemberRegistrations', message: 'Member Registrations' },
  mySavingsApplications: { id: 'sidebar.mySavingsApplications', message: 'Savings Applications' },
  myShareApplications: { id: 'sidebar.myShareApplications', message: 'Share Application' },
  myInvestmentEnrollments: { id: 'sidebar.myInvestmentEnrollments', message: 'Investment Enrollments' },
  dailyCashManagement: { id: 'sidebar.dailyCashManagement', message: 'Daily Cash Operations' },
  branchHoliday: { id: 'sidebar.branchHoliday', message: 'Branch Holiday' },
  onlineTransactionReports: { id: 'sidebar.onlineTransactionReports', message: 'Online Transaction Reports' },
};

const BRANCH_MANAGER_SCHEME_ITEMS = [
  { id: 'schemes', label: 'All Schemes', icon: Landmark, path: '/branch-manager/schemes' },
  { id: 'savings_schemes', label: 'Savings Schemes', icon: PiggyBank, path: '/branch-manager/savings-schemes' },
  { id: 'fd_mis_schemes', label: 'FD / MIS Schemes', icon: Coins, path: '/branch-manager/fd-mis-schemes' },
  { id: 'investment_schemes', label: 'Investment Schemes', icon: TrendingUp, path: '/branch-manager/investment-schemes' },
  { id: 'loan_schemes', label: 'Loan Schemes', icon: Landmark, path: '/branch-manager/loan-schemes' },
];

const BRANCH_MANAGER_APPLICATION_ITEMS = [
  { id: 'fd_account_applications', label: 'FD/MIS Applications', icon: Coins, path: '/branch-manager/fd-mis-applications' },
];

const SUPER_ADMIN_AGRICULTURE_GROUPS = [
  {
    id: 'farmer_management',
    label: 'Farmer Management',
    items: [
      { id: 'agriculture_farmers', label: 'Farmer Registration', icon: Sprout, path: '/super-admin/agriculture/farmers' },
      { id: 'agriculture_land', label: 'Land Registration', icon: MapPin, path: '/super-admin/agriculture/land' },
    ],
  },
  {
    id: 'crop_and_cultivation',
    label: 'Crop & Cultivation',
    items: [
      { id: 'agriculture_crops', label: 'Crop Management', icon: Leaf, path: '/super-admin/agriculture/crops' },
      { id: 'agriculture_input_categories', label: 'Input Category Management', icon: Layers, path: '/super-admin/agriculture/input-categories' },
      { id: 'agriculture_inputs', label: 'Input Management', icon: Package, path: '/super-admin/agriculture/inputs' },
      { id: 'agriculture_cultivations', label: 'Cultivation Management', icon: ClipboardList, path: '/super-admin/agriculture/cultivations' },
      { id: 'agriculture_cultivation_inputs', label: 'Cultivation Inputs', icon: PackageCheck, path: '/super-admin/agriculture/cultivation-inputs' },
      { id: 'agriculture_cultivation_expenses', label: 'Cultivation Expense Management', icon: Receipt, path: '/super-admin/agriculture/cultivation-expenses' },
    ],
  },
  {
    id: 'harvest_management',
    label: 'Harvest Management',
    items: [
      { id: 'agriculture_harvests', label: 'Harvest Management', icon: Wheat, path: '/super-admin/agriculture/harvests' },
    ],
  },
  {
    id: 'sales_and_procurement',
    label: 'Sales & Procurement',
    items: [
      { id: 'agriculture_suppliers', label: 'Suppliers', icon: Truck, path: '/super-admin/agriculture/suppliers' },
      { id: 'agriculture_buyers', label: 'Buyers', icon: Users, path: '/super-admin/agriculture/buyers' },
      { id: 'agriculture_procurements', label: 'Procurement', icon: ShoppingBag, path: '/super-admin/agriculture/procurements' },
      { id: 'agriculture_stock', label: 'Stock Management', icon: Boxes, path: '/super-admin/agriculture/stock' },
      { id: 'agriculture_sales', label: 'Sales', icon: ShoppingCart, path: '/super-admin/agriculture/sales' },
    ],
  },
  {
    id: 'agricultural_loan',
    label: 'Agricultural Loan',
    items: [
      { id: 'agriculture_loan_schemes', label: 'Loan Schemes', icon: Landmark, path: '/super-admin/agriculture/loan-schemes' },
    ],
  },
];

export default function DashboardSidebar({
  role = 'member',
  user = {},
  activeTab = 'overview',
  onTabChange,
  isOpen = false,
  onClose
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();

  const getTranslatedLabel = (item) => {
    const keyMap = {
      overview: role === 'branch_manager' || isBranchManagerStaff
        ? 'branchDashboard'
        : (role === 'staff' ? 'staffDashboard' : 'dashboard'),
      profile: 'myProfile',
      nominee: 'nomineeDetails',
      nominees: 'branchNominees',
      cash_day: 'dailyCashManagement',
      online_transaction_reports: 'onlineTransactionReports',
      savings_schemes: 'savingsSchemes',
      fd_mis_schemes: 'fdMisSchemes',
      investment_schemes: 'investmentSchemes',
      loan_schemes: 'loanSchemes',
      announcements: 'announcements',
      notifications: 'notifications',
      security_events: 'securityEvents',
      password_update: 'passwordUpdate',
      members: role === 'branch_manager' ? 'branchMembers' : 'branchMembers',
      membership_settings: 'membershipFeeSettings',
      staff: role === 'super_admin' ? 'staffMembers' : 'branchStaff',
      monthly_targets: 'monthlyTargets',
      service_requests: 'serviceRequests',
      emergency_cases: 'emergencyCases',
      member_password_update: 'memberPasswordUpdate',
      branches: 'branches',
      branch_admins: 'branchAdmins',
      staff_roles: 'staffRoles',
      member_base: 'branchMembers',
      product_accounts: 'investmentSchemes',
      it_pending_logins: 'pendingLogins',
      it_users: 'userLogins',
      hr_employees: 'employeeRegistry',
      hr_directory: 'officesDesignations',
      cost_centres: 'costCentres',
      deposit_schemes: 'depositSchemes',
      schemes: 'schemes',
      member_registration_settings: 'memberRegistrationSettings',
      member_registration_applications: 'memberRegistrationApplications',
    };
    const key = keyMap[item.id];
    return key ? t(SIDEBAR_MESSAGES[key].id, SIDEBAR_MESSAGES[key].message) : item.label;
  };

  // Resolve user data with localStorage fallback
  const effectiveUser = (() => {
    if (user && (user.staff_role || user.name || user.account_role || user.role || user.branch)) {
      return user;
    }
    try {
      if (role === 'staff') {
        const cached = localStorage.getItem('staff_user');
        if (cached) return JSON.parse(cached);
      } else if (role === 'branch_manager') {
        const cached = localStorage.getItem('branch_user');
        if (cached) return JSON.parse(cached);
      } else if (role === 'super_admin') {
        const cached = localStorage.getItem('superadmin_user');
        if (cached) return JSON.parse(cached);
      } else if (role === 'member') {
        const cached = localStorage.getItem('member_user');
        if (cached) return JSON.parse(cached);
      }
    } catch {}
    return user || {};
  })();
  const normalizedRoleDetails = [
    effectiveUser?.staff_role?.name,
    effectiveUser?.role_name,
    effectiveUser?.account_role,
    effectiveUser?.role,
    effectiveUser?.staff_role_name,
    effectiveUser?.staff_role?.role_name,
    effectiveUser?.role_code,
    effectiveUser?.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
  const isBranchManagerStaff = role === 'staff' && normalizedRoleDetails.includes('branch manager');

  // Role based navigation menus with dedicated page routes
  const roleNavItems = {
    member: [
      { id: 'overview', label: t("sidebar.dashboard", "Dashboard"), icon: LayoutDashboard, path: '/member/dashboard' },
      { id: 'profile', label: t("sidebar.myProfile", "My Profile"), icon: User, path: '/member/profile' },
    ],
    branch_manager: [
      { id: 'overview', label: t("sidebar.branchDashboard", "Branch Dashboard"), icon: LayoutDashboard, path: '/branch-manager/dashboard' },
      { id: 'withdrawal_limit', label: 'Withdrawal Limit', icon: Scale, path: '/branch-manager/withdrawal-limit' },
      { id: 'branch_holiday', label: 'Branch Calendar', icon: CalendarDays, path: '/branch-manager/branch-holidays' },
      { id: 'section_bm_cash', isSectionHeader: true, label: 'CASH MANAGEMENT' },
      { id: 'bank_outflows', label: 'Head Office Fund Transfer', icon: ArrowUpRight, path: '/branch-manager/bank-outflows' },
      { id: 'section_bm_members', isSectionHeader: true, label: 'MEMBER MANAGEMENT' },
      { id: 'member_registration_applications', label: t("sidebar.memberRegistrationApplications", "Member Registration"), icon: UserPlus, path: '/branch-manager/member-registration' },
      { id: 'all_members', label: 'Member Directory', icon: Users, path: '/branch-manager/all-members' },
      { id: 'section_bm_apps', isSectionHeader: true, label: 'APPLICATION MANAGEMENT' },
      { id: 'member_registration_review', label: 'Registration Applications', icon: Receipt, path: '/branch-manager/member-registration-review' },
      { id: 'savings_account_applications', label: 'Savings Account Applications', icon: PiggyBank, path: '/branch-manager/savings-account-applications' },
      { id: 'share_approvals', label: 'Share Applications', icon: Coins, path: '/branch-manager/share-approvals' },
      { id: 'fd_account_applications', label: 'FD / MIS Applications', icon: Coins, path: '/branch-manager/fd-mis-applications' },
      { id: 'investment_enrollments', label: 'Investment Applications', icon: TrendingUp, path: '/branch-manager/investment-enrollments' },
      { id: 'section_bm_reports', isSectionHeader: true, label: 'REPORTS' },
      { id: 'cash_day_reports', label: 'Daily Cash Reports', icon: FileText, path: '/branch-manager/cash-day-reports' },
      { id: 'cash_day_summary', label: 'Cash Day Summary', icon: BarChart3, path: '/branch-manager/cash-day-summary' },
      { id: 'online_transaction_reports', label: 'Online Transaction Reports', icon: FileText, path: '/branch-manager/online-transaction-reports' },
      { id: 'section_bm_activities', isSectionHeader: true, label: 'MY ACTIVITIES' },
      { id: 'workflow_history', label: 'Activity Log', icon: History, path: '/branch-manager/workflow-history' },
    ],
    super_admin: [
      { id: 'overview', label: t("sidebar.dashboard", "Dashboard"), icon: LayoutDashboard, path: '/super-admin/dashboard' },
      { id: 'offices', label: t("sidebar.offices", "Offices"), icon: Building2, path: '/super-admin/offices' },
      { id: 'section_sa_org', isSectionHeader: true, label: 'ORGANIZATION & ACCESS' },
      { id: 'roles', label: t("sidebar.roles", "Roles"), icon: ShieldCheck, path: '/super-admin/roles' },
      { id: 'employees', label: t("sidebar.employees", "Employees"), icon: Users, path: '/super-admin/employees' },
      { id: 'section_sa_settings', isSectionHeader: true, label: 'SETTINGS & CONFIGURATION' },
      { id: 'account_product_codes', label: t("sidebar.accountProductCodes", "Account Product Codes"), icon: CreditCard, path: '/super-admin/account-product-codes' },
      { id: 'share_settings', label: t("sidebar.shareSettings", "Share Settings"), icon: Coins, path: '/super-admin/share-settings' },
      { id: 'member_registration_settings', label: t("sidebar.memberRegistrationSettings", "Member Registration Settings"), icon: QrCode, path: '/super-admin/member-registration-settings' },
      { id: 'section_sa_schemes', isSectionHeader: true, label: 'SCHEMES MANAGEMENT' },
      { id: 'schemes', label: t("sidebar.schemes", "Schemes"), icon: Landmark, path: '/super-admin/schemes' },
      { id: 'loan_schemes', label: t("sidebar.loanSchemes", "Loan Schemes"), icon: Landmark, path: '/super-admin/loan-schemes' },
      { id: 'investment_schemes', label: t("sidebar.investmentSchemes", "Investment Schemes"), icon: TrendingUp, path: '/super-admin/investment-schemes' },
      { id: 'deposit_schemes', label: t("sidebar.fdMisSchemes", "FD / MIS Schemes"), icon: Coins, path: '/super-admin/deposit-schemes' },
      { id: 'savings_schemes', label: t("sidebar.savingsSchemes", "Savings Schemes"), icon: PiggyBank, path: '/super-admin/savings-schemes' },
      { id: 'section_sa_reports', isSectionHeader: true, label: 'REPORTS' },
      { id: 'cash_day_reports', label: 'Daily Cash Reports', icon: FileText, path: '/super-admin/cash-day-reports' },
      { id: 'cash_day_summary', label: 'Cash Day Summary', icon: BarChart3, path: '/super-admin/cash-day-summary' },
      { id: 'online_transaction_reports', label: 'Online Transaction Reports', icon: FileText, path: '/super-admin/online-transaction-reports' },
    ],
    staff: (() => {
      const roleCode = String(effectiveUser?.role_code || '').toUpperCase();
      const staffRoleCode = String(effectiveUser?.staff_role?.code || '').toUpperCase();
      const roleStr = String(
        effectiveUser?.staff_role?.name ||
        effectiveUser?.role_name ||
        effectiveUser?.account_role ||
        effectiveUser?.role ||
        effectiveUser?.staff_role_name ||
        effectiveUser?.staff_role?.role_name ||
        ''
      ).toLowerCase();

      const isItAdmin = roleCode === 'IT_ADMIN' || roleStr.includes('it_admin') || roleStr.includes('it admin');
      const isHrHead = roleCode === 'HR_HEAD' || roleStr.includes('hr_head') || roleStr.includes('hr head');
      const isFinanceHead = roleCode === 'FINANCE_HEAD' || roleStr.includes('finance_head') || roleStr.includes('finance head');
      const isBranchManager =
        roleCode === 'BRANCH_MANAGER' ||
        staffRoleCode === 'BRANCH_MANAGER' ||
        normalizedRoleDetails.includes('branch manager');
      const isFieldAssistant =
        roleCode === 'FIELD_ASSISTANT' ||
        staffRoleCode === 'FIELD_ASSISTANT' ||
        roleStr.includes('field_assistant') ||
        roleStr.includes('field assistant');
      const registrationReviewItem = {
        id: 'member_registration_review',
        label: 'Registration Applications',
        icon: Receipt,
        path: '/staff/member-registration-review',
      };
      const savingsAccountApplicationsItem = {
        id: 'savings_account_applications',
        label: 'Savings Account Applications',
        icon: PiggyBank,
        path: '/staff/account-applications/savings',
      };
      const fdAccountApplicationsItem = {
        id: 'fd_account_applications',
        label: 'FD / MIS Applications',
        icon: Coins,
        path: '/staff/account-applications/fd-mis',
      };
      const onlineSavingsAccountApplicationsItem = {
        ...savingsAccountApplicationsItem,
        path: '/staff/account-applications/online/savings',
      };
      const districtSavingsAccountApplicationsItem = {
        ...savingsAccountApplicationsItem,
        path: '/staff/account-applications/district/savings',
      };
      const districtFdAccountApplicationsItem = {
        ...fdAccountApplicationsItem,
        path: '/staff/account-applications/district/fd-mis',
      };
      const accountantFdAccountApplicationsItem = {
        ...fdAccountApplicationsItem,
        path: '/staff/account-applications/accountant/fd-mis',
      };
      const branchManagerSavingsApplicationsItem = {
        ...savingsAccountApplicationsItem,
        label: 'Savings Account Applications',
        path: '/staff/account-applications/manager/savings',
      };
      const branchManagerFdApplicationsItem = {
        ...fdAccountApplicationsItem,
        path: '/staff/account-applications/manager/fd-mis',
      };
      const cashierInvestmentEnrollmentsItem = {
        id: 'investment_enrollments',
        label: 'Investment Applications',
        icon: TrendingUp,
        path: '/staff/investment-enrollments/cashier',
      };
      const accountantInvestmentEnrollmentsItem = {
        id: 'investment_enrollments',
        label: 'Investment Applications',
        icon: TrendingUp,
        path: '/staff/investment-enrollments/accountant',
      };
      const managerInvestmentEnrollmentsItem = {
        id: 'investment_enrollments',
        label: 'Investment Applications',
        icon: TrendingUp,
        path: '/staff/investment-enrollments/manager',
      };
      const districtInvestmentApprovalsItem = {
        id: 'district_investment_approvals',
        label: 'Investment Applications',
        icon: TrendingUp,
        path: '/staff/investment-enrollments/district-accountant',
      };
      const collectionAgentCollectionsItem = {
        id: 'collection_agent_collections',
        label: 'Investment Collections',
        icon: TrendingUp,
        path: '/staff/collection-agent/collections',
      };
      const workflowHistoryItem = {
        id: 'workflow_history',
        label: 'Activity Log',
        icon: History,
        path: '/staff/workflow-history',
      };
      const branchCashDayItem = {
        id: 'cash_day',
        label: 'Daily Cash Operations',
        icon: Scale,
        path: '/staff/cash-day',
      };
      const cashDayReportsItem = {
        id: 'cash_day_reports',
        label: 'Daily Cash Reports',
        icon: FileText,
        path: '/staff/cash-day-reports',
      };
      const branchHolidayItem = {
        id: 'branch_holiday',
        label: 'Branch Calendar',
        icon: CalendarDays,
        path: '/staff/branch-holiday',
      };
      const branchManagerHolidayItem = {
        id: 'branch_holiday',
        label: 'Branch Calendar',
        icon: CalendarDays,
        path: '/staff/branch-manager-holidays',
      };
      const branchManagerWithdrawalLimitItem = {
        id: 'withdrawal_limit',
        label: 'Withdrawal Limit',
        icon: Scale,
        path: '/staff/branch-manager/withdrawal-limit',
      };
      const branchManagerCashDayReportsItem = {
        ...cashDayReportsItem,
        path: '/staff/branch-manager/cash-day-reports',
      };
      const accountantCashDaySummaryItem = {
        id: 'cash_day_summary',
        label: 'Cash Day Summary',
        icon: BarChart3,
        path: '/staff/cash-day-summary',
      };
      const accountantBankOutflowsItem = {
        id: 'bank_outflows',
        label: 'Head Office Fund Transfer',
        icon: ArrowUpRight,
        path: '/staff/bank-outflows',
      };
      const branchManagerCashDaySummaryItem = {
        id: 'cash_day_summary',
        label: 'Cash Day Summary',
        icon: BarChart3,
        path: '/staff/branch-manager/cash-day-summary',
      };
      const branchManagerBankOutflowsItem = {
        id: 'bank_outflows',
        label: 'Head Office Fund Transfer',
        icon: ArrowUpRight,
        path: '/staff/branch-manager/bank-outflows',
      };
      const onlineTransactionReportsItem = {
        id: 'online_transaction_reports',
        label: 'Online Transaction Reports',
        icon: FileText,
        path: '/staff/online-transaction-reports',
      };
      const branchManagerOnlineTransactionReportsItem = {
        ...onlineTransactionReportsItem,
        path: '/staff/branch-manager/online-transaction-reports',
      };
      const cashierBranchHolidayItem = {
        id: 'branch_holiday',
        label: 'Branch Calendar',
        icon: CalendarDays,
        path: '/staff/cashier-holidays',
      };
      const cashPaymentReviewItem = {
        id: 'cash_payment_review',
        label: 'Registration Applications',
        icon: Receipt,
        path: '/staff/cash-payment-review',
      };
      const memberRegistrationItem = {
        id: 'member_registration_applications',
        label: i18n.t("sidebar.memberRegistrationApplications", "Member Registration"),
        icon: UserPlus,
        path: '/staff/member-registration',
      };
      const allMembersItem = {
        id: 'all_members',
        label: 'Member Directory',
        icon: Users,
        path: '/staff/all-members',
      };
      const districtAccountantAllMembersItem = {
        ...allMembersItem,
        path: '/staff/all-members/district',
      };
      const branchAccountantAllMembersItem = {
        ...allMembersItem,
        path: '/staff/all-members/branch-accountant',
      };
      const shareVerificationItem = {
        id: 'share_verification',
        label: 'Share Applications',
        icon: Coins,
        path: '/staff/share-verification',
      };
      const shareApprovalsItem = {
        id: 'share_approvals',
        label: 'Share Applications',
        icon: Coins,
        path: '/staff/share-approvals',
      };
      const shareCashReceiptsItem = {
        id: 'share_cash_receipts',
        label: 'Share Applications',
        icon: Coins,
        path: '/staff/share-cash-receipts',
      };
      const memberManagementHeader = {
        id: 'section_member_management',
        isSectionHeader: true,
        label: 'MEMBER MANAGEMENT',
      };
      const cashManagementHeader = {
        id: 'section_cash_management',
        isSectionHeader: true,
        label: 'CASH MANAGEMENT',
      };
      const reportsHeader = {
        id: 'section_reports',
        isSectionHeader: true,
        label: 'REPORTS',
      };
      const myActivitiesHeader = {
        id: 'section_my_activities',
        isSectionHeader: true,
        label: 'MY ACTIVITIES',
      };
      const applicationManagementHeader = {
        id: 'section_application_management',
        isSectionHeader: true,
        label: 'APPLICATION MANAGEMENT',
      };

      if (isItAdmin) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          memberRegistrationItem,
          { id: 'it_pending_logins', label: i18n.t("sidebar.pendingLogins", "Pending Logins"), icon: KeyRound, path: '/staff/it-admin/pending-logins' },
          { id: 'it_users', label: i18n.t("sidebar.userLogins", "User Logins"), icon: UserCheck, path: '/staff/it-admin/users' },
        ];
      }

      if (isHrHead) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          memberRegistrationItem,
          { id: 'hr_employees', label: i18n.t("sidebar.employeeRegistry", "Employee Registry"), icon: Users, path: '/staff/hr/employees' },
          { id: 'hr_directory', label: i18n.t("sidebar.officesDesignations", "Offices & Designations"), icon: Building2, path: '/staff/hr/directory' },
        ];
      }

      if (isFinanceHead) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          memberRegistrationItem,
          { id: 'cost_centres', label: i18n.t("sidebar.costCentres", "Cost Centres"), icon: Calculator, path: '/staff/finance/cost-centres' },
        ];
      }

      if (isBranchManager) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          branchManagerWithdrawalLimitItem,
          branchManagerHolidayItem,
          cashManagementHeader,
          branchManagerBankOutflowsItem,
          memberManagementHeader,
          memberRegistrationItem,
          allMembersItem,
          applicationManagementHeader,
          registrationReviewItem,
          branchManagerSavingsApplicationsItem,
          shareApprovalsItem,
          branchManagerFdApplicationsItem,
          managerInvestmentEnrollmentsItem,
          reportsHeader,
          branchManagerCashDayReportsItem,
          branchManagerCashDaySummaryItem,
          branchManagerOnlineTransactionReportsItem,
          myActivitiesHeader,
          workflowHistoryItem,
        ];
      }

      const isAccountant = roleStr.includes('accountant')
        || roleStr.includes('auditor')
        || roleCode.includes('ACCOUNTANT')
        || staffRoleCode.includes('ACCOUNTANT');
      const isDistrictAccountant = roleStr.includes('district')
        || roleCode.includes('DISTRICT')
        || staffRoleCode.includes('DISTRICT');
      const isBranchAccountant = (
        roleStr.includes('accountant')
        || roleCode.includes('ACCOUNTANT')
        || staffRoleCode.includes('ACCOUNTANT')
      ) && !isDistrictAccountant;
      const isCashier = roleStr.includes('cashier')
        || roleStr.includes('teller')
        || roleCode.includes('CASHIER')
        || staffRoleCode.includes('CASHIER');
      const isCustomerService =
        roleStr.includes('customer') ||
        roleStr.includes('cso') ||
        roleStr.includes('support') ||
        (roleStr.includes('service') && !roleStr.includes('cashier'));
      const isCollectionAgent =
        roleStr.includes('collection') ||
        (roleStr.includes('agent') && !roleStr.includes('customer'));
      if (isFieldAssistant) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          memberRegistrationItem,
        ];
      }

      if (isCustomerService) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          memberRegistrationItem,
          { id: 'service_requests', label: i18n.t("sidebar.serviceRequests", "Service Requests"), icon: Headset, path: '/staff/service-requests' },
        ];
      }
      if (isAccountant) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          ...(isBranchAccountant ? [branchHolidayItem] : []),
          ...(isBranchAccountant
            ? [
                cashManagementHeader,
                branchCashDayItem,
                accountantBankOutflowsItem,
              ]
            : []),
          memberManagementHeader,
          memberRegistrationItem,
          ...(isBranchAccountant ? [branchAccountantAllMembersItem] : []),
          ...(isDistrictAccountant ? [districtAccountantAllMembersItem] : []),
          applicationManagementHeader,
          registrationReviewItem,
          ...(isBranchAccountant
            ? [onlineSavingsAccountApplicationsItem, shareVerificationItem, accountantFdAccountApplicationsItem, accountantInvestmentEnrollmentsItem]
            : isDistrictAccountant
              ? [districtSavingsAccountApplicationsItem, shareVerificationItem, districtFdAccountApplicationsItem, districtInvestmentApprovalsItem]
              : []),
          ...(isBranchAccountant
            ? [
                reportsHeader,
                cashDayReportsItem,
                accountantCashDaySummaryItem,
                onlineTransactionReportsItem,
              ]
            : []),
          myActivitiesHeader,
          workflowHistoryItem,
        ];
      }
      // Dedicated sidebar menu for Collection Agent
      if (isCollectionAgent) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          collectionAgentCollectionsItem,
          memberRegistrationItem,
          { id: 'share_applications', label: 'Shares', icon: Coins, path: '/staff/shares' },
        ];
      }
      if (isCashier) {
        return [
          { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
          cashierBranchHolidayItem,
          cashManagementHeader,
          branchCashDayItem,
          memberManagementHeader,
          memberRegistrationItem,
          applicationManagementHeader,
          cashPaymentReviewItem,
          savingsAccountApplicationsItem,
          shareCashReceiptsItem,
          fdAccountApplicationsItem,
          cashierInvestmentEnrollmentsItem,
          reportsHeader,
          cashDayReportsItem,
          myActivitiesHeader,
          workflowHistoryItem,
        ];
      }
      // General Cashier / Teller / Default Staff
      return [
        { id: 'overview', label: i18n.t("sidebar.staffDashboard", "Staff Dashboard"), icon: LayoutDashboard, path: '/staff/dashboard' },
        memberRegistrationItem,
      ];
    })()
  };

  const currentNavItems = roleNavItems[role] || roleNavItems.member;
  const canIssueMemberActivationCode = role === 'super_admin' || role === 'branch_manager' || isBranchManagerStaff;
  const memberActivationPath = role === 'super_admin'
    ? '/super-admin/member-activation'
    : role === 'branch_manager'
      ? '/branch-manager/member-activation'
      : '/staff/member-activation';
  const staffSchemeItems = [
    { id: 'schemes', label: 'All Schemes', icon: Landmark, path: '/staff/schemes' },
    { id: 'savings_schemes', label: 'Savings Schemes', icon: PiggyBank, path: '/staff/savings-schemes' },
    { id: 'fd_mis_schemes', label: 'FD / MIS Schemes', icon: Coins, path: '/staff/fd-schemes' },
    { id: 'investment_schemes', label: 'Investment Schemes', icon: TrendingUp, path: '/staff/investment-schemes' },
    { id: 'loan_schemes', label: 'Loan Schemes', icon: Landmark, path: '/staff/loan-schemes' },
  ];

  const branchDisplayName =
    typeof effectiveUser?.branch === 'string'
      ? effectiveUser.branch
      : (effectiveUser?.office_name || effectiveUser?.office || effectiveUser?.branch_name || effectiveUser?.branch?.name || effectiveUser?.branch?.branch_name || 'Society Branch');

  const rawStaffTitle = effectiveUser?.role_name || effectiveUser?.staff_role?.name || effectiveUser?.staff_role_name || 'Branch Staff';
  const staffTitle = /cashier\/teller/i.test(String(rawStaffTitle)) ? 'Cashier' : rawStaffTitle;

  const roleLabels = {
    member: { title: t("nav.memberPortal", "Member Portal"), badge: 'Active Member', color: 'bg-teal-50 text-[#0f766e]' },
    branch_manager: { title: t("nav.branchManager", "Branch Manager"), badge: branchDisplayName, color: 'bg-teal-50 text-[#0f766e]' },
    super_admin: { title: t("login.superAdmin.portalTitleLine1", "Super Admin"), badge: 'Apex Society Authority', color: 'bg-teal-50 text-[#0f766e]' },
    staff: { title: staffTitle, badge: branchDisplayName, color: 'bg-teal-50 text-[#0f766e]' },
  };

  const currentRoleInfo = roleLabels[role] || roleLabels.member;
  const currentStaffRoleName = [
    effectiveUser?.staff_role?.name,
    effectiveUser?.role_name,
    effectiveUser?.account_role,
    effectiveUser?.role,
    effectiveUser?.staff_role_name,
    effectiveUser?.role_code,
    effectiveUser?.staff_role?.code,
  ].filter(Boolean).join(' ').toLowerCase();
  const isCollectionAgentStaff = role === 'staff' && (
    currentStaffRoleName.includes('collection')
    || (currentStaffRoleName.includes('agent') && !currentStaffRoleName.includes('customer'))
  );
  const hasMemberRegistrationReview = role === 'branch_manager'
    || (role === 'staff' && (
      currentStaffRoleName.includes('accountant')
      || currentStaffRoleName.includes('auditor')
      || currentStaffRoleName.includes('branch_manager')
      || currentStaffRoleName.includes('branch manager')
    ));
  const isDistrictAccountant = currentStaffRoleName.includes('district');
  const isBranchAccountant = role === 'staff'
    && !isDistrictAccountant
    && !isBranchManagerStaff
    && currentStaffRoleName.includes('accountant');
  const normalizedCurrentStaffRoleName = currentStaffRoleName.replace(/[_-]+/g, ' ');
  const isStateAccountant = role === 'staff' && normalizedCurrentStaffRoleName.includes('state accountant');
  const showApprovedMembersSection = role === 'super_admin'
    || (role === 'staff' && (
      normalizedCurrentStaffRoleName.includes('district manager')
      || normalizedCurrentStaffRoleName.includes('state accountant')
      || normalizedCurrentStaffRoleName.includes('state manager')
      || normalizedCurrentStaffRoleName.includes('state coordinator')
    ));

  // Member Notification Real-time Counter (for sidebar menu badge)
  const [unreadCount, setUnreadCount] = useState(0);
  const [emergencyUnreadCount, setEmergencyUnreadCount] = useState(0);
  const [staffPendingCount, setStaffPendingCount] = useState(0);
  const [registrationReviewPendingCount, setRegistrationReviewPendingCount] = useState(0);
  const [isAgricultureOpen, setIsAgricultureOpen] = useState(
    () => role === 'super_admin' && location.pathname.startsWith('/super-admin/agriculture')
  );
  const showOnlyAgricultureSidebar = role === 'super_admin' && isAgricultureOpen;

  // Poll / refresh unread count for member & emergency cases & staff service requests
  useEffect(() => {
    let isMounted = true;

    const refreshMemberUnread = () => {
      if (role === 'member') {
        getMemberUnreadCount()
          .then((count) => {
            if (isMounted) setUnreadCount(typeof count === 'number' ? count : 0);
          })
          .catch(() => {});
      }
    };

    const refreshStaffPending = () => {
      const roleStr = String(user?.staff_role?.name || user?.account_role || user?.role || '').toLowerCase();
      const isCustomerService =
        roleStr.includes('customer') ||
        roleStr.includes('cso') ||
        roleStr.includes('support') ||
        (roleStr.includes('service') && !roleStr.includes('cashier'));

      if (role === 'staff' && isCustomerService) {
        getStaffCustomerServicePendingCount()
          .then((count) => {
            if (isMounted) setStaffPendingCount(typeof count === 'number' ? count : 0);
          })
          .catch(() => {});
      }
    };

    const refreshRegistrationReviewCount = () => {
      if (!hasMemberRegistrationReview) {
        setRegistrationReviewPendingCount(0);
        return;
      }

      const request = role === 'branch_manager' || isBranchManagerStaff
        ? getBranchManagerPendingMemberApprovals()
        : isDistrictAccountant
          ? getDistrictAccountantPendingPayments()
          : getBranchAccountantPendingPayments();
      if (isBranchAccountant) {
        Promise.all([request, getBranchAccountantPendingCashApplications()])
          .then(([onlineResponse, cashResponse]) => {
            if (isMounted) {
              const onlineCount = getMemberRegistrationPendingCount(onlineResponse);
              const cashCount = getMemberRegistrationPendingCount(cashResponse);
              setRegistrationReviewPendingCount(onlineCount + cashCount);
            }
          })
          .catch((error) => {
            console.warn('Could not load member registration review count:', error);
          });
        return;
      }
      request
        .then((response) => {
          if (isMounted) setRegistrationReviewPendingCount(getMemberRegistrationPendingCount(response));
        })
        .catch((error) => {
          console.warn('Could not load member registration review count:', error);
        });
    };

    const refreshEmergencyUnread = () => {
      if (role === 'branch_manager' || role === 'branch_admin') {
        getBranchAdminEmergencyUnreadCount()
          .then((res) => {
            const count = typeof res === 'number' ? res : (res?.unread_count || 0);
            if (isMounted) setEmergencyUnreadCount(count);
          })
          .catch(() => {});
      } else if (role === 'super_admin') {
        getSuperadminEmergencyUnreadCount()
          .then((res) => {
            const count = typeof res === 'number' ? res : (res?.total_unread_count ?? res?.unread_count ?? 0);
            if (isMounted) setEmergencyUnreadCount(count);
          })
          .catch(() => {});
      }
    };

    refreshMemberUnread();
    refreshEmergencyUnread();
    refreshStaffPending();
    refreshRegistrationReviewCount();

    const registrationReviewUpdated = () => refreshRegistrationReviewCount();
    const registrationReviewInterval = window.setInterval(refreshRegistrationReviewCount, 30000);
    window.addEventListener('member-registration-pending-updated', registrationReviewUpdated);

    const handleNotificationsUpdated = (e) => {
      if (role === 'member') {
        if (typeof e?.detail?.unreadCount === 'number') {
          if (isMounted) setUnreadCount(e.detail.unreadCount);
        } else {
          refreshMemberUnread();
        }
      }
    };

    const handleEmergencyUpdated = (e) => {
      const detail = e?.detail;
      const targetRole = detail?.role;
      const isBranchTarget = targetRole === 'branch_manager' || targetRole === 'branch_admin';
      const isSuperTarget = targetRole === 'super_admin';
      const isCurrentBranch = role === 'branch_manager' || role === 'branch_admin';
      const isCurrentSuper = role === 'super_admin';

      const roleMatches = !targetRole || (isBranchTarget && isCurrentBranch) || (isSuperTarget && isCurrentSuper);

      if (roleMatches) {
        if (typeof detail?.count === 'number') {
          if (isMounted) setEmergencyUnreadCount(detail.count);
        } else {
          refreshEmergencyUnread();
        }
      }
    };

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT || 'member-notifications-updated', handleNotificationsUpdated);
    window.addEventListener(EMERGENCY_UNREAD_UPDATED_EVENT || 'emergency-unread-updated', handleEmergencyUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT || 'member-notifications-updated', handleNotificationsUpdated);
      window.removeEventListener(EMERGENCY_UNREAD_UPDATED_EVENT || 'emergency-unread-updated', handleEmergencyUpdated);
      window.clearInterval(registrationReviewInterval);
      window.removeEventListener('member-registration-pending-updated', registrationReviewUpdated);
    };
  }, [role, location.pathname, hasMemberRegistrationReview, isDistrictAccountant, isBranchManagerStaff, isBranchAccountant]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('access_token');
    localStorage.removeItem('superadmin_token');
    localStorage.removeItem('superadmin_user');
    localStorage.removeItem('auth_token');
    sessionStorage.removeItem('auth_expired_message');

    if (role === 'member') {
      localStorage.removeItem('member_token');
      localStorage.removeItem('member_user');
      navigate('/member-login');
    } else if (role === 'branch_manager') {
      localStorage.removeItem('branch_token');
      localStorage.removeItem('branch_user');
      localStorage.removeItem('branch_manager_user');
      localStorage.removeItem('staff_token');
      localStorage.removeItem('staff_user');
      navigate('/staff-login');
    } else if (role === 'staff') {
      localStorage.removeItem('staff_token');
      localStorage.removeItem('staff_user');
      navigate('/staff-login');
    } else {
      navigate('/super-admin/login');
    }
  };

  return (
    <>
      {/* Mobile Backdrop overlay */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Panel */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-72 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-4 min-h-[78px] sm:min-h-[86px] lg:min-h-[92px] border-b border-slate-100 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2dd4bf] to-[#14b8a6] flex items-center justify-center text-white shadow-sm shadow-teal-500/25">
              <Landmark className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="flex items-baseline leading-none">
                <span className="font-extrabold text-lg text-slate-900 tracking-tight">{t("branchAdminLogin.aurum", "Aurum")}</span>
                <span className="font-extrabold text-lg text-[#14b8a6] tracking-tight">{t("branchAdminLogin.fx", "FX")}</span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium truncate max-w-[150px]">
                {t("dashboardSidebar.coOperativeSociety", "Co-operative Society")}
              </p>
            </div>
          </Link>

          {/* Close button on mobile */}
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Role Badge */}
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">{currentRoleInfo.title}</span>
            <span className="w-2 h-2 rounded-full bg-[#2dd4bf] ring-4 ring-teal-100" />
          </div>
          <p className="text-[11px] text-[#0f766e] font-semibold mt-0.5">{currentRoleInfo.badge}</p>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
          {!showOnlyAgricultureSidebar && (
            <>
              <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {t("sidebar.menuNavigation", "MENU NAVIGATION")}
              </div>

              {currentNavItems.map((item) => {
            if (item.isSectionHeader) {
              return (
                <div
                  key={item.id}
                  className="mt-4 border-t border-slate-100 px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400"
                >
                  {item.label}
                </div>
              );
            }
            const Icon = item.icon;
            const isActive = activeTab === item.id || (item.path && location.pathname === item.path);
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.path && location.pathname !== item.path) {
                    navigate(item.path);
                  }
                  if (onTabChange) onTabChange(item.id);
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                    : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                }`}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className={`min-w-0 flex-1 text-left ${
                  item.id === 'member_registration_review' ||
                  item.id === 'agriculture_cultivation_expenses'
                    ? 'whitespace-normal leading-tight'
                    : 'truncate whitespace-nowrap'
                }`}>
                  {getTranslatedLabel(item)}
                </span>
                {item.id === 'notifications' && role === 'member' && unreadCount > 0 && (
                  <span
                    className={`ml-auto shrink-0 px-2 py-0.5 text-[10px] font-black rounded-full shadow-2xs ${
                      isActive ? 'bg-white text-rose-600' : 'bg-rose-500 text-white animate-pulse'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
                {item.id === 'emergency_cases' && emergencyUnreadCount > 0 && (
                  <span
                    className={`ml-auto shrink-0 px-2 py-0.5 text-[10px] font-black rounded-full shadow-2xs ${
                      isActive ? 'bg-white text-rose-600' : 'bg-rose-500 text-white animate-pulse'
                    }`}
                  >
                    {emergencyUnreadCount}
                  </span>
                )}
                {item.id === 'service_requests' && role === 'staff' && staffPendingCount > 0 && (
                  <span
                    className={`ml-auto shrink-0 px-2 py-0.5 text-[10px] font-black rounded-full shadow-2xs ${
                      isActive ? 'bg-white text-amber-700' : 'bg-amber-500 text-white animate-pulse'
                    }`}
                  >
                    {staffPendingCount}
                  </span>
                )}
                {item.id === 'member_registration_review' && registrationReviewPendingCount > 0 && (
                  <span
                    className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black shadow-2xs ${
                      isActive ? 'bg-white text-rose-600' : 'animate-pulse bg-rose-500 text-white'
                    }`}
                  >
                    {registrationReviewPendingCount}
                  </span>
                )}
              </button>
            );
          })}

          {canIssueMemberActivationCode && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Member Activation
              </div>
              <button
                type="button"
                onClick={() => {
                  if (location.pathname !== memberActivationPath) navigate(memberActivationPath);
                  if (onTabChange) onTabChange('member_activation_code');
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'member_activation_code' || location.pathname === memberActivationPath
                    ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                    : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                }`}
              >
                <KeyRound className={`w-4 h-4 flex-shrink-0 ${
                  activeTab === 'member_activation_code' || location.pathname === memberActivationPath
                    ? 'text-white'
                    : 'text-slate-400'
                }`} />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">Member Code Activation</span>
              </button>
            </div>
          )}

          {isCollectionAgentStaff && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t(SIDEBAR_MESSAGES.myApplications.id, SIDEBAR_MESSAGES.myApplications.message)}
              </div>
              {[
                {
                  id: 'my_member_registrations',
                  label: t(SIDEBAR_MESSAGES.myMemberRegistrations.id, SIDEBAR_MESSAGES.myMemberRegistrations.message),
                  icon: UserPlus,
                  path: `/${role === 'branch_manager' ? 'branch-manager' : 'staff'}/my-applications/member-registrations`,
                },
                {
                  id: 'my_savings_applications',
                  label: t(SIDEBAR_MESSAGES.mySavingsApplications.id, SIDEBAR_MESSAGES.mySavingsApplications.message),
                  icon: PiggyBank,
                  path: `/${role === 'branch_manager' ? 'branch-manager' : 'staff'}/my-applications/savings`,
                },
                ...(role === 'staff' ? [{
                  id: 'my_share_applications',
                  label: t(SIDEBAR_MESSAGES.myShareApplications.id, SIDEBAR_MESSAGES.myShareApplications.message),
                  icon: Coins,
                  path: '/staff/my-applications/shares',
                }, {
                  id: 'my_investment_enrollments',
                  label: t(SIDEBAR_MESSAGES.myInvestmentEnrollments.id, SIDEBAR_MESSAGES.myInvestmentEnrollments.message),
                  icon: TrendingUp,
                  path: '/staff/my-applications/investments',
                }] : []),
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id || location.pathname === item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (location.pathname !== item.path) navigate(item.path);
                      if (onTabChange) onTabChange(item.id);
                      if (onClose) onClose();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                        : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                      {getTranslatedLabel(item)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {(role === 'branch_manager' || isBranchManagerStaff) && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                EXPLORE BANKING PRODUCTS
              </div>
              {BRANCH_MANAGER_SCHEME_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id || location.pathname === item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (location.pathname !== item.path) navigate(item.path);
                      if (onTabChange) onTabChange(item.id);
                      if (onClose) onClose();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                        : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                      {getTranslatedLabel(item)}
                    </span>
                  </button>
                );
              })}

              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  AGRICULTURE
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (location.pathname !== '/staff/agriculture/farmers') {
                      navigate('/staff/agriculture/farmers');
                    }
                    if (onTabChange) onTabChange('agriculture_farmers');
                    if (onClose) onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    activeTab === 'agriculture_farmers' || location.pathname === '/staff/agriculture/farmers'
                      ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                  }`}
                >
                  <Sprout
                    className={`w-4 h-4 flex-shrink-0 ${
                      activeTab === 'agriculture_farmers' || location.pathname === '/staff/agriculture/farmers'
                        ? 'text-white'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">Farmer Registration</span>
                </button>
              </div>
            </div>
          )}

          {role === 'staff' && !isBranchManagerStaff && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                EXPLORE BANKING PRODUCTS
              </div>
              {staffSchemeItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id || location.pathname === item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (location.pathname !== item.path) navigate(item.path);
                      if (onTabChange) onTabChange(item.id);
                      if (onClose) onClose();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                        : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                      {getTranslatedLabel(item)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {showApprovedMembersSection && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                APPROVED RECORDS
              </div>
              <button
                type="button"
                onClick={() => {
                  const path = role === 'super_admin'
                    ? '/super-admin/approved-members'
                    : role === 'branch_manager'
                      ? '/branch-manager/approved-members'
                      : '/staff/approved-members';
                  if (location.pathname !== path) navigate(path);
                  if (onTabChange) onTabChange('approved_members');
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'approved_members' || location.pathname.endsWith('/approved-members')
                    ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                    : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                }`}
              >
                <UserCheck className={`h-4 w-4 flex-shrink-0 ${
                  activeTab === 'approved_members' || location.pathname.endsWith('/approved-members')
                    ? 'text-white'
                    : 'text-slate-400'
                }`} />
                <span className="min-w-0 flex-1 text-left leading-snug">
                  {role === 'super_admin'
                    ? 'Approved Member Registrations'
                    : t("sidebar.approvedMembers", "Branch Manager Approved Members")}
                </span>
              </button>
              {role === 'super_admin' && [
                {
                  id: 'approved_savings_applications',
                  label: 'Approved Savings Accounts',
                  icon: PiggyBank,
                  path: '/super-admin/approved-savings-applications',
                },
                {
                  id: 'approved_shares',
                  label: 'Approved Share Applications',
                  icon: Coins,
                  path: '/super-admin/approved-shares',
                },
                {
                  id: 'approved_fd_accounts',
                  label: 'Approved FD/MIS Accounts',
                  icon: Coins,
                  path: '/super-admin/approved-fd-accounts',
                },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id || location.pathname === item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (location.pathname !== item.path) navigate(item.path);
                      if (onTabChange) onTabChange(item.id);
                      if (onClose) onClose();
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                        : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="min-w-0 flex-1 text-left leading-snug">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {role === 'staff' && !isBranchManagerStaff && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                AGRICULTURE
              </div>
              <button
                type="button"
                onClick={() => {
                  if (location.pathname !== '/staff/agriculture/farmers') {
                    navigate('/staff/agriculture/farmers');
                  }
                  if (onTabChange) onTabChange('agriculture_farmers');
                  if (onClose) onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'agriculture_farmers' || location.pathname === '/staff/agriculture/farmers'
                    ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                    : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                }`}
              >
                <Sprout
                  className={`w-4 h-4 flex-shrink-0 ${
                    activeTab === 'agriculture_farmers' || location.pathname === '/staff/agriculture/farmers'
                      ? 'text-white'
                      : 'text-slate-400'
                  }`}
                />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">Farmer Registration</span>
              </button>
              {isCollectionAgentStaff && (
                <button
                  type="button"
                  onClick={() => {
                    if (location.pathname !== '/staff/agriculture/loan-applications') {
                      navigate('/staff/agriculture/loan-applications');
                    }
                    if (onTabChange) onTabChange('agriculture_loan_applications');
                    if (onClose) onClose();
                  }}
                  className={`mt-1 w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    activeTab === 'agriculture_loan_applications' ||
                    location.pathname === '/staff/agriculture/loan-applications'
                      ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 flex-shrink-0 ${
                      activeTab === 'agriculture_loan_applications' ||
                      location.pathname === '/staff/agriculture/loan-applications'
                        ? 'text-white'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                    Loan Applications
                  </span>
                </button>
              )}
              {isDistrictAccountant && (
                <button
                  type="button"
                  onClick={() => {
                    if (location.pathname !== '/staff/agriculture/loan-verifications') {
                      navigate('/staff/agriculture/loan-verifications');
                    }
                    if (onTabChange) onTabChange('agriculture_loan_verifications');
                    if (onClose) onClose();
                  }}
                  className={`mt-1 w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    activeTab === 'agriculture_loan_verifications' ||
                    location.pathname === '/staff/agriculture/loan-verifications'
                      ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                  }`}
                >
                  <ShieldCheck
                    className={`w-4 h-4 flex-shrink-0 ${
                      activeTab === 'agriculture_loan_verifications' ||
                      location.pathname === '/staff/agriculture/loan-verifications'
                        ? 'text-white'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                    Loan Verifications
                  </span>
                </button>
              )}
              {isStateAccountant && (
                <button
                  type="button"
                  onClick={() => {
                    if (location.pathname !== '/staff/agriculture/loan-approvals') {
                      navigate('/staff/agriculture/loan-approvals');
                    }
                    if (onTabChange) onTabChange('agriculture_loan_approvals');
                    if (onClose) onClose();
                  }}
                  className={`mt-1 w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    activeTab === 'agriculture_loan_approvals' ||
                    location.pathname === '/staff/agriculture/loan-approvals'
                      ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 flex-shrink-0 ${
                      activeTab === 'agriculture_loan_approvals' ||
                      location.pathname === '/staff/agriculture/loan-approvals'
                        ? 'text-white'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                    Loan Approvals
                  </span>
                </button>
              )}
            </div>
          )}
            </>
          )}

          {role === 'super_admin' && (
            <div className={showOnlyAgricultureSidebar ? 'space-y-1' : 'mt-4 border-t border-slate-100 pt-4'}>
              {showOnlyAgricultureSidebar && (
                <button
                  type="button"
                  onClick={() => setIsAgricultureOpen(false)}
                  className="mb-2 w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-teal-700 bg-teal-50/70 hover:bg-teal-100/80 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Banking</span>
                </button>
              )}

              <button
                type="button"
                aria-expanded={isAgricultureOpen}
                onClick={() => setIsAgricultureOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  showOnlyAgricultureSidebar
                    ? 'bg-teal-50 text-[#0f766e] border border-teal-200/70'
                    : 'text-slate-500 hover:bg-teal-50/70 hover:text-[#0f766e]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sprout className="w-4 h-4 flex-shrink-0 text-teal-600" />
                  <span>AGRICULTURE</span>
                </span>
                {isAgricultureOpen ? (
                  <ChevronDown className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 flex-shrink-0" />
                )}
              </button>

              {isAgricultureOpen && (
                <div className="mt-2 space-y-4">
                  {SUPER_ADMIN_AGRICULTURE_GROUPS.map((group) => (
                    <div key={group.id} className="space-y-1">
                      <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {group.label}
                      </div>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id || location.pathname === item.path;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              if (location.pathname !== item.path) navigate(item.path);
                              if (onTabChange) onTabChange(item.id);
                              if (onClose) onClose();
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-r from-[#14b8a6] to-[#2dd4bf] text-white shadow-md shadow-teal-500/20'
                                : 'text-slate-600 hover:bg-teal-50/70 hover:text-[#0f766e]'
                            }`}
                          >
                            <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                            <span className={`min-w-0 flex-1 text-left ${
                              item.id === 'agriculture_cultivation_expenses'
                                ? 'whitespace-normal leading-tight'
                                : 'truncate whitespace-nowrap'
                            }`}>
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {role !== 'super_admin' && role !== 'branch_manager' && role !== 'staff' && role !== 'member' && (
            <>
              <div className="pt-4 px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {t("sidebar.supportHelp", "SUPPORT & HELP")}
              </div>
              <Link
                to="/contact"
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-slate-400" />
                <span>{t("sidebar.societyHelpdesk", "Society Helpdesk")}</span>
              </Link>
            </>
          )}
        </div>

        {/* User Profile & Bottom Logout Button */}
        {(() => {
  const { t } = useTranslation();
          const resolvedSidebarName =
            user?.full_name ||
            user?.name ||
            user?.username ||
            (role === 'super_admin' ? t("login.superAdmin.portalTitleLine1", "Super Admin") : role === 'staff' ? t("dashboardModule.monthlyTargets.staffMember", "Staff Member") : role === 'branch_manager' ? t("nav.branchManager", "Branch Manager") : t("dashboardModule.accountTransactions.roleMember", "Member"));

          const rawSidebarRole =
            user?.staff_role?.name ||
            user?.account_role ||
            user?.role_name ||
            user?.role ||
            (role === 'super_admin' ? t("login.superAdmin.portalTitleLine1", "Super Admin") : role === 'staff' ? t("dashboardModule.branchOverview.tabStaff", "Staff") : role === 'branch_manager' ? t("nav.branchManager", "Branch Manager") : (user?.id ? `Member #${user.id}` : t("dashboardModule.accountTransactions.roleMember", "Member")));

          const resolvedSidebarRole =
            /cashier\/teller/i.test(String(rawSidebarRole)) ? t("branchManagerCashReconciliation.cashier", "Cashier") : rawSidebarRole;

          const resolvedSidebarAvatar =
            user?.avatarText ||
            (resolvedSidebarName ? resolvedSidebarName.trim().charAt(0).toUpperCase() : (role === 'super_admin' ? t("dashboardSidebar.sa", "SA") : 'U'));

          return (
            <div className="p-4 border-t border-slate-100 bg-slate-50/50">
              <div
                className="flex items-center gap-3 mb-3 p-1.5 -m-1.5 rounded-xl transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-teal-50 text-[#0f766e] font-bold flex items-center justify-center text-sm border border-teal-200/60 group-hover:scale-105 transition-transform">
                  {resolvedSidebarAvatar}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate group-hover:text-teal-700 transition-colors">
                    {resolvedSidebarName}
                  </p>
                  <p className="text-[11px] text-[#0d9488] font-bold truncate capitalize">
                    {resolvedSidebarRole}
                  </p>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200/70 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t("sidebar.signOut", "Sign Out")}</span>
              </button>
            </div>
          );
        })()}
      </aside>
    </>
  );
}
