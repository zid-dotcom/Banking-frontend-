import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import {
  createBuyer,
  createProcurement,
  createSale,
  createSupplier,
  getProcurementDetail,
  getSaleDetail,
  getStockMovements,
  listBuyers,
  listProcurements,
  listSales,
  listSuppliers,
  listTradeHarvests,
  listTradeStock,
  updateProcurementStatus,
  updateSaleStatus,
} from '../../services/agricultureTradeService';
import { listCrops } from '../../services/agricultureCropService';
import { listAgricultureInputs } from '../../services/agricultureInputService';
import { listFarmers } from '../../services/agricultureFarmerService';
import { listCultivations } from '../../services/agricultureCultivationService';

const SECTION_META = {
  suppliers: {
    tabId: 'agriculture_suppliers',
    title: 'Suppliers',
    subtitle: 'Register and manage agriculture suppliers for crop and input procurement.',
    icon: Truck,
  },
  buyers: {
    tabId: 'agriculture_buyers',
    title: 'Buyers',
    subtitle: 'Register and manage buyers for crop and agriculture input sales.',
    icon: Users,
  },
  procurements: {
    tabId: 'agriculture_procurements',
    title: 'Procurement',
    subtitle: 'Create procurements from farmers or suppliers, inspect details, and update approval status.',
    icon: ShoppingBag,
  },
  stock: {
    tabId: 'agriculture_stock',
    title: 'Stock Management',
    subtitle: 'Track available crop and input stock balances and inspect stock movement history.',
    icon: Boxes,
  },
  sales: {
    tabId: 'agriculture_sales',
    title: 'Sales',
    subtitle: 'Create crop and input sales from stock, inspect details, and update approval status.',
    icon: ShoppingCart,
  },
};

const ITEM_TYPES = ['CROP', 'INPUT'];
const PAYMENT_METHODS = ['CASH', 'BANK', 'UPI', 'CHEQUE'];
const PAYMENT_STATUSES = ['PENDING', 'PAID', 'PARTIAL'];
const TRADE_STATUSES = ['SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED'];
const TRADE_DECISION_STATUSES = ['APPROVED', 'REJECTED'];
const BUYER_TYPES = ['CUSTOMER', 'WHOLESALER', 'RETAILER', 'DEALER', 'PROCESSOR', 'SOCIETY', 'OTHER'];
const UNITS = ['KG', 'QUINTAL', 'TONNE', 'BAG', 'PACKET', 'CRATE', 'LITRE', 'NUMBER', 'UNIT'];

const STATUS_STYLES = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  INACTIVE: 'border-slate-200 bg-slate-100 text-slate-600',
  DRAFT: 'border-slate-200 bg-slate-100 text-slate-600',
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-700',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  PARTIAL: 'border-amber-200 bg-amber-50 text-amber-700',
  PAID: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-300 bg-slate-100 text-slate-700',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white disabled:opacity-60';

const SELECT_FILTER_CLASS =
  'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 focus:bg-white';

const EMPTY_SUPPLIER_FORM = {
  supplier_name: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
};

const EMPTY_BUYER_FORM = {
  buyer_name: '',
  buyer_type: 'CUSTOMER',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_PROCUREMENT_FORM = {
  item_type: '',
  crop_id: '',
  input_id: '',
  harvest_id: '',
  farmer_id: '',
  supplier_id: '',
  procurement_date: todayIso(),
  quantity: '',
  unit: '',
  unit_price: '',
  payment_method: '',
  payment_status: '',
  transaction_reference: '',
  storage_location: '',
  remarks: '',
};

const EMPTY_SALE_FORM = {
  item_type: 'CROP',
  item_id: '',
  buyer_id: '',
  farmer_id: '',
  stock_id: '',
  sale_date: todayIso(),
  quantity: '',
  unit: '',
  unit_price: '',
  payment_method: 'CASH',
  payment_status: 'PENDING',
  transaction_reference: '',
  remarks: '',
};

function cleanString(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed ? trimmed : null;
}

function toOptionalInt(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function extractFarmersList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.farmers)) return data.farmers;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFarmerLabel(farmer) {
  if (!farmer) return '—';
  return (
    farmer.full_name ||
    farmer.farmer_name ||
    farmer.member_name ||
    farmer.name ||
    farmer.farmer_code ||
    `Farmer #${farmer.id}`
  );
}

function formatCropLabel(crop) {
  if (!crop) return '—';
  return crop.crop_name || crop.name || crop.crop_code || `Crop #${crop.id}`;
}

function formatInputLabel(item) {
  if (!item) return '—';
  return item.input_name || item.name || item.item_name || item.input_code || `Input #${item.id}`;
}

function formatStockQty(stock) {
  const value =
    stock?.available_quantity ??
    stock?.quantity_on_hand ??
    stock?.current_quantity ??
    stock?.quantity ??
    0;
  return value;
}

function StatusBadge({ status }) {
  const key = String(status || 'PENDING').toUpperCase();
  const cls = STATUS_STYLES[key] || STATUS_STYLES.PENDING;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase whitespace-nowrap ${cls}`}
    >
      {key}
    </span>
  );
}

function PaginationBar({ count, offset, disableNext, onPrev, onNext }) {
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
      <span>
        Showing {count} record{count === 1 ? '' : 's'} (offset {offset})
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={offset === 0}
          onClick={onPrev}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={disableNext}
          onClick={onNext}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function ModalShell({ title, subtitle, onClose, maxWidth = 'max-w-3xl', children }) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} max-h-[90vh] overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl flex flex-col`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-teal-100 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] px-6 py-4">
          <div>
            <h2 className="text-lg font-black text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-white/80 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto p-6">{children}</div>
      </section>
    </div>
  );
}

export default function AgricultureTradePage({ section = 'suppliers' }) {
  const activeTab = SECTION_META[section] ? section : 'suppliers';
  const sectionMeta = SECTION_META[activeTab];
  const SectionIcon = sectionMeta.icon;

  const user = useMemo(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('superadmin_user') || 'null') ||
        JSON.parse(localStorage.getItem('user') || '{}')
      );
    } catch {
      return {};
    }
  }, []);

  // Toast & generic status
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Master / lookup lists
  const [suppliers, setSuppliers] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [procurements, setProcurements] = useState([]);
  const [stockList, setStockList] = useState([]);
  const [sales, setSales] = useState([]);
  const [crops, setCrops] = useState([]);
  const [inputs, setInputs] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [cultivations, setCultivations] = useState([]);
  const [harvests, setHarvests] = useState([]);

  // Loading & errors
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Filters
  const [supplierStatusFilter, setSupplierStatusFilter] = useState('ACTIVE');
  const [supplierSkip, setSupplierSkip] = useState(0);
  const [buyerStatusFilter, setBuyerStatusFilter] = useState('ACTIVE');
  const [buyerSkip, setBuyerSkip] = useState(0);

  const [procFilters, setProcFilters] = useState({
    item_type: '',
    status: '',
    farmer_id: '',
    supplier_id: '',
  });
  const [procSkip, setProcSkip] = useState(0);
  const pageLimit = 10;

  const [stockFilters, setStockFilters] = useState({ item_type: '', item_id: '' });
  const [stockSkip, setStockSkip] = useState(0);

  const [saleFilters, setSaleFilters] = useState({
    item_type: '',
    status: '',
    farmer_id: '',
    buyer_id: '',
  });
  const [saleSkip, setSaleSkip] = useState(0);

  // Modals
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierForm, setSupplierForm] = useState(EMPTY_SUPPLIER_FORM);

  const [buyerModalOpen, setBuyerModalOpen] = useState(false);
  const [buyerForm, setBuyerForm] = useState(EMPTY_BUYER_FORM);

  const [procurementModalOpen, setProcurementModalOpen] = useState(false);
  const [procurementForm, setProcurementForm] = useState(EMPTY_PROCUREMENT_FORM);
  const [procurementError, setProcurementError] = useState('');

  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleForm, setSaleForm] = useState(EMPTY_SALE_FORM);
  const [saleError, setSaleError] = useState('');

  const [detailModal, setDetailModal] = useState(null); // { kind: 'procurement'|'sale', data, loading }
  const [confirmSubmitTrade, setConfirmSubmitTrade] = useState(null); // { kind: 'procurement'|'sale', record }
  const [statusModal, setStatusModal] = useState(null); // { kind: 'procurement'|'sale', record }
  const [nextStatus, setNextStatus] = useState('APPROVED');
  const [rejectionReason, setRejectionReason] = useState('');

  const [movementsModal, setMovementsModal] = useState(null); // { stock, movements, loading, error }

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  // Lookup data for dropdowns & name resolution
  const loadLookups = useCallback(async () => {
    const [cropRes, inputRes, farmerRes, cultRes, harvestRes] = await Promise.all([
      listCrops({ limit: 100 }).catch(() => []),
      listAgricultureInputs({ limit: 100 }).catch(() => []),
      listFarmers({ limit: 100 }).catch(() => []),
      listCultivations({ limit: 100 }).catch(() => []),
      listTradeHarvests({ limit: 100 }).catch(() => []),
    ]);
    setCrops(Array.isArray(cropRes) ? cropRes : []);
    setInputs(Array.isArray(inputRes) ? inputRes : []);
    setFarmers(extractFarmersList(farmerRes));
    setCultivations(Array.isArray(cultRes) ? cultRes : []);
    setHarvests(Array.isArray(harvestRes) ? harvestRes : []);
  }, []);

  const loadSuppliers = useCallback(async () => {
    const data = await listSuppliers({ status: supplierStatusFilter });
    setSuppliers(Array.isArray(data) ? data : []);
  }, [supplierStatusFilter]);

  const loadBuyers = useCallback(async () => {
    const data = await listBuyers({ status: buyerStatusFilter });
    setBuyers(Array.isArray(data) ? data : []);
  }, [buyerStatusFilter]);

  const loadProcurements = useCallback(async () => {
    const data = await listProcurements({
      ...procFilters,
      skip: procSkip,
      limit: pageLimit,
    });
    setProcurements(Array.isArray(data) ? data : []);
  }, [procFilters, procSkip]);

  const loadStock = useCallback(async () => {
    const data = await listTradeStock({
      item_type: stockFilters.item_type,
      item_id: stockFilters.item_id,
    });
    setStockList(Array.isArray(data) ? data : []);
  }, [stockFilters]);

  const loadSales = useCallback(async () => {
    const data = await listSales({
      ...saleFilters,
      skip: saleSkip,
      limit: pageLimit,
    });
    setSales(Array.isArray(data) ? data : []);
  }, [saleFilters, saleSkip]);

  const refreshActiveTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'suppliers') await loadSuppliers();
      else if (activeTab === 'buyers') await loadBuyers();
      else if (activeTab === 'procurements') {
        await Promise.all([loadProcurements(), loadSuppliers()]);
      } else if (activeTab === 'stock') await loadStock();
      else if (activeTab === 'sales') {
        await Promise.all([loadSales(), loadBuyers(), loadStock()]);
      }
    } catch (err) {
      setError(err.message || 'Unable to load trade data.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, loadSuppliers, loadBuyers, loadProcurements, loadStock, loadSales]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void refreshActiveTab();
  }, [refreshActiveTab]);

  const visibleSuppliers = useMemo(
    () => suppliers.slice(supplierSkip, supplierSkip + pageLimit),
    [suppliers, supplierSkip]
  );
  const visibleBuyers = useMemo(
    () => buyers.slice(buyerSkip, buyerSkip + pageLimit),
    [buyers, buyerSkip]
  );
  const visibleStock = useMemo(
    () => stockList.slice(stockSkip, stockSkip + pageLimit),
    [stockList, stockSkip]
  );

  // Maps for readable labels
  const suppliersById = useMemo(
    () => Object.fromEntries(suppliers.map((s) => [String(s.id), s])),
    [suppliers]
  );
  const buyersById = useMemo(
    () => Object.fromEntries(buyers.map((b) => [String(b.id), b])),
    [buyers]
  );
  const farmersById = useMemo(
    () => Object.fromEntries(farmers.map((f) => [String(f.id), f])),
    [farmers]
  );
  const cropsById = useMemo(
    () => Object.fromEntries(crops.map((c) => [String(c.id), c])),
    [crops]
  );
  const inputsById = useMemo(
    () => Object.fromEntries(inputs.map((i) => [String(i.id), i])),
    [inputs]
  );
  const cultivationsById = useMemo(
    () => Object.fromEntries(cultivations.map((c) => [String(c.id), c])),
    [cultivations]
  );
  const harvestsById = useMemo(
    () => Object.fromEntries(harvests.map((h) => [String(h.id), h])),
    [harvests]
  );

  const getHarvestMeta = useCallback(
    (harvest) => {
      if (!harvest) return { cropId: null, farmerId: null };
      const cult = cultivationsById[String(harvest.cultivation_id)];
      return {
        cropId: harvest.crop_id ?? cult?.crop_id ?? null,
        farmerId: harvest.farmer_id ?? cult?.farmer_id ?? null,
      };
    },
    [cultivationsById]
  );

  const approvedHarvests = useMemo(
    () => harvests.filter((h) => String(h.status || '').toUpperCase() === 'APPROVED'),
    [harvests]
  );

  const matchingApprovedHarvests = useMemo(() => {
    return approvedHarvests.filter((h) => {
      const meta = getHarvestMeta(h);
      if (procurementForm.crop_id && meta.cropId && String(meta.cropId) !== String(procurementForm.crop_id)) {
        return false;
      }
      if (procurementForm.farmer_id && meta.farmerId && String(meta.farmerId) !== String(procurementForm.farmer_id)) {
        return false;
      }
      return true;
    });
  }, [approvedHarvests, getHarvestMeta, procurementForm.crop_id, procurementForm.farmer_id]);

  const resolveItemName = useCallback(
    (itemType, cropId, inputId, fallbackItemId) => {
      const normalized = String(itemType || '').toUpperCase();
      if (normalized === 'CROP') {
        const id = cropId ?? fallbackItemId;
        if (!id) return '—';
        return formatCropLabel(cropsById[String(id)]) || `Crop #${id}`;
      }
      if (normalized === 'INPUT') {
        const id = inputId ?? fallbackItemId;
        if (!id) return '—';
        return formatInputLabel(inputsById[String(id)]) || `Input #${id}`;
      }
      return fallbackItemId ? `#${fallbackItemId}` : '—';
    },
    [cropsById, inputsById]
  );

  // Handlers: Suppliers
  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createSupplier({
        supplier_name: String(supplierForm.supplier_name || '').trim(),
        contact_person: cleanString(supplierForm.contact_person),
        phone: cleanString(supplierForm.phone),
        email: cleanString(supplierForm.email),
        address: cleanString(supplierForm.address),
      });
      showToast('Supplier created successfully.');
      setSupplierModalOpen(false);
      setSupplierForm(EMPTY_SUPPLIER_FORM);
      await loadSuppliers();
    } catch (err) {
      showToast(err.message || 'Failed to create supplier.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers: Buyers
  const handleCreateBuyer = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createBuyer({
        buyer_name: String(buyerForm.buyer_name || '').trim(),
        buyer_type: String(buyerForm.buyer_type || 'CUSTOMER').trim() || 'CUSTOMER',
        contact_person: cleanString(buyerForm.contact_person),
        phone: cleanString(buyerForm.phone),
        email: cleanString(buyerForm.email),
        address: cleanString(buyerForm.address),
      });
      showToast('Buyer created successfully.');
      setBuyerModalOpen(false);
      setBuyerForm(EMPTY_BUYER_FORM);
      await loadBuyers();
    } catch (err) {
      showToast(err.message || 'Failed to create buyer.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers: Procurement
  const handleProcurementHarvestChange = (nextHarvestId) => {
    setProcurementError('');
    if (!nextHarvestId) {
      setProcurementForm((p) => ({ ...p, harvest_id: '' }));
      return;
    }
    const selected = harvestsById[String(nextHarvestId)];
    const meta = getHarvestMeta(selected);
    setProcurementForm((p) => ({
      ...p,
      harvest_id: String(nextHarvestId),
      crop_id: meta.cropId ? String(meta.cropId) : p.crop_id,
      farmer_id: meta.farmerId ? String(meta.farmerId) : p.farmer_id,
      unit: selected?.unit || p.unit,
    }));
  };

  const handleProcurementCropChange = (nextCropId) => {
    setProcurementError('');
    setProcurementForm((p) => {
      const selectedHarvest = p.harvest_id ? harvestsById[String(p.harvest_id)] : null;
      const meta = getHarvestMeta(selectedHarvest);
      const keepHarvest =
        !selectedHarvest || !nextCropId || !meta.cropId || String(meta.cropId) === String(nextCropId);
      return {
        ...p,
        crop_id: nextCropId,
        harvest_id: keepHarvest ? p.harvest_id : '',
      };
    });
  };

  const handleProcurementFarmerChange = (nextFarmerId) => {
    setProcurementError('');
    setProcurementForm((p) => {
      const selectedHarvest = p.harvest_id ? harvestsById[String(p.harvest_id)] : null;
      const meta = getHarvestMeta(selectedHarvest);
      const keepHarvest =
        !selectedHarvest || !nextFarmerId || !meta.farmerId || String(meta.farmerId) === String(nextFarmerId);
      return {
        ...p,
        farmer_id: nextFarmerId,
        harvest_id: keepHarvest ? p.harvest_id : '',
      };
    });
  };

  const handleCreateProcurement = async (e) => {
    e.preventDefault();
    setProcurementError('');
    if (!procurementForm.item_type) {
      setProcurementError('Please select an item type.');
      return;
    }
    const isCrop = procurementForm.item_type === 'CROP';
    const cropId = isCrop ? toOptionalInt(procurementForm.crop_id) : null;
    const inputId = !isCrop ? toOptionalInt(procurementForm.input_id) : null;
    if (isCrop && !cropId) {
      setProcurementError('Please select a crop for crop procurement.');
      return;
    }
    if (!isCrop && !inputId) {
      setProcurementError('Please select an input item for input procurement.');
      return;
    }
    if (!procurementForm.payment_method) {
      setProcurementError('Please select a payment method.');
      return;
    }
    if (!procurementForm.payment_status) {
      setProcurementError('Please select a payment status.');
      return;
    }

    setSubmitting(true);
    try {
      await createProcurement({
        item_type: procurementForm.item_type,
        crop_id: cropId,
        input_id: inputId,
        harvest_id: isCrop ? toOptionalInt(procurementForm.harvest_id) : null,
        farmer_id: isCrop ? toOptionalInt(procurementForm.farmer_id) : null,
        supplier_id: !isCrop ? toOptionalInt(procurementForm.supplier_id) : null,
        procurement_date: procurementForm.procurement_date,
        quantity: Number(procurementForm.quantity),
        unit: String(procurementForm.unit || '').trim(),
        unit_price: Number(procurementForm.unit_price),
        payment_method: procurementForm.payment_method,
        payment_status: procurementForm.payment_status,
        transaction_reference:
          procurementForm.payment_method === 'CASH'
            ? null
            : cleanString(procurementForm.transaction_reference),
        storage_location: cleanString(procurementForm.storage_location) || 'MAIN',
        remarks: cleanString(procurementForm.remarks),
      });
      showToast('Procurement created successfully.');
      setProcurementError('');
      setProcurementModalOpen(false);
      setProcurementForm({ ...EMPTY_PROCUREMENT_FORM, procurement_date: todayIso() });
      await Promise.all([loadProcurements(), loadStock()]);
    } catch (err) {
      const message = err.message || 'Failed to create procurement.';
      setProcurementError(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers: Sale
  const handleSaleStockChange = (nextStockId) => {
    setSaleError('');
    const selected = stockList.find((s) => String(s.id) === String(nextStockId));
    if (!selected) {
      setSaleForm((prev) => ({
        ...prev,
        stock_id: '',
        item_type: '',
        item_id: '',
        buyer_id: '',
        farmer_id: '',
        unit: '',
      }));
      return;
    }
    const nextItemType = selected.item_type ? String(selected.item_type).toUpperCase() : '';
    const nextItemId = selected.item_id ?? selected.crop_id ?? selected.input_id ?? '';
    setSaleForm((prev) => ({
      ...prev,
      stock_id: String(selected.id),
      item_type: nextItemType,
      item_id: nextItemId ? String(nextItemId) : '',
      buyer_id: '',
      farmer_id: '',
      unit: selected.unit || prev.unit,
    }));
  };

  const handleCreateSale = async (e) => {
    e.preventDefault();
    setSaleError('');
    const stockId = toOptionalInt(saleForm.stock_id);
    const itemId = toOptionalInt(saleForm.item_id);
    if (!stockId) {
      setSaleError('Please select a stock entry.');
      return;
    }
    if (!itemId) {
      setSaleError('Selected stock entry is missing item details.');
      return;
    }

    const isCropSale = saleForm.item_type === 'CROP';
    const buyerId = isCropSale ? toOptionalInt(saleForm.buyer_id) : null;
    const farmerId = !isCropSale ? toOptionalInt(saleForm.farmer_id) : null;
    if (isCropSale && !buyerId) {
      setSaleError('Please select a buyer for crop sale.');
      return;
    }
    if (!isCropSale && !farmerId) {
      setSaleError('Please select a farmer for input sale.');
      return;
    }

    setSubmitting(true);
    try {
      await createSale({
        item_type: saleForm.item_type,
        item_id: itemId,
        buyer_id: buyerId,
        farmer_id: farmerId,
        stock_id: stockId,
        sale_date: saleForm.sale_date,
        quantity: Number(saleForm.quantity),
        unit: String(saleForm.unit || '').trim(),
        unit_price: Number(saleForm.unit_price),
        payment_method: saleForm.payment_method,
        payment_status: saleForm.payment_status,
        transaction_reference:
          saleForm.payment_method === 'CASH'
            ? null
            : cleanString(saleForm.transaction_reference),
        remarks: cleanString(saleForm.remarks),
      });
      showToast('Sale created successfully.');
      setSaleError('');
      setSaleModalOpen(false);
      setSaleForm({ ...EMPTY_SALE_FORM, sale_date: todayIso() });
      await Promise.all([loadSales(), loadStock()]);
    } catch (err) {
      const message = err.message || 'Failed to create sale.';
      setSaleError(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Detail modal handler (Procurement / Sale)
  const openDetailModal = async (kind, record) => {
    setDetailModal({ kind, data: record, loading: true });
    try {
      const fresh =
        kind === 'procurement'
          ? await getProcurementDetail(record.id)
          : await getSaleDetail(record.id);
      if (fresh) setDetailModal({ kind, data: fresh, loading: false });
      else setDetailModal({ kind, data: record, loading: false });
    } catch (err) {
      showToast(err.message || `Failed to load ${kind} details.`, 'error');
      setDetailModal({ kind, data: record, loading: false });
    }
  };

  // Status update modal handler (Procurement / Sale)
  const openStatusModal = (kind, record) => {
    setStatusModal({ kind, record });
    setNextStatus('APPROVED');
    setRejectionReason('');
  };

  const handleConfirmSubmitTrade = async () => {
    if (!confirmSubmitTrade) return;
    setSubmitting(true);
    try {
      const payload = { status: 'SUBMITTED', rejection_reason: null };
      const updated =
        confirmSubmitTrade.kind === 'procurement'
          ? await updateProcurementStatus(confirmSubmitTrade.record.id, payload)
          : await updateSaleStatus(confirmSubmitTrade.record.id, payload);

      showToast(
        `${confirmSubmitTrade.kind === 'procurement' ? 'Procurement' : 'Sale'} submitted for approval.`
      );
      if (
        detailModal &&
        detailModal.kind === confirmSubmitTrade.kind &&
        detailModal.data?.id === confirmSubmitTrade.record.id
      ) {
        setDetailModal({
          kind: confirmSubmitTrade.kind,
          data: updated || { ...detailModal.data, status: 'SUBMITTED' },
          loading: false,
        });
      }
      setConfirmSubmitTrade(null);
      if (confirmSubmitTrade.kind === 'procurement') {
        await Promise.all([loadProcurements(), loadStock()]);
      } else {
        await Promise.all([loadSales(), loadStock()]);
      }
    } catch (err) {
      showToast(err.message || 'Failed to submit record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSubmitting(true);
    try {
      const payload = {
        status: nextStatus,
        rejection_reason:
          nextStatus === 'REJECTED' || nextStatus === 'CANCELLED'
            ? cleanString(rejectionReason)
            : null,
      };
      const updated =
        statusModal.kind === 'procurement'
          ? await updateProcurementStatus(statusModal.record.id, payload)
          : await updateSaleStatus(statusModal.record.id, payload);

      showToast(
        `${statusModal.kind === 'procurement' ? 'Procurement' : 'Sale'} marked ${nextStatus}.`
      );
      if (detailModal && detailModal.kind === statusModal.kind && detailModal.data?.id === statusModal.record.id) {
        setDetailModal({
          kind: statusModal.kind,
          data: updated || { ...detailModal.data, status: nextStatus, rejection_reason: payload.rejection_reason },
          loading: false,
        });
      }
      setStatusModal(null);
      setRejectionReason('');
      if (statusModal.kind === 'procurement') {
        await Promise.all([loadProcurements(), loadStock()]);
      } else {
        await Promise.all([loadSales(), loadStock()]);
      }
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Stock movements handler
  const openMovementsModal = async (stock) => {
    setMovementsModal({ stock, movements: [], loading: true, error: '' });
    try {
      const movements = await getStockMovements(stock.id);
      setMovementsModal({ stock, movements: Array.isArray(movements) ? movements : [], loading: false, error: '' });
    } catch (err) {
      setMovementsModal({
        stock,
        movements: [],
        loading: false,
        error: err.message || 'Unable to load stock movements.',
      });
    }
  };

  const renderPrimaryAction = () => {
    if (activeTab === 'suppliers') {
      return (
        <button
          type="button"
          onClick={() => setSupplierModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </button>
      );
    }
    if (activeTab === 'buyers') {
      return (
        <button
          type="button"
          onClick={() => setBuyerModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Buyer</span>
        </button>
      );
    }
    if (activeTab === 'procurements') {
      return (
        <button
          type="button"
          onClick={() => {
            setProcurementError('');
            setProcurementModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Procurement</span>
        </button>
      );
    }
    if (activeTab === 'sales') {
      return (
        <button
          type="button"
          onClick={() => {
            setSaleError('');
            setSaleModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14b8a6] to-[#0d9488] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Sale</span>
        </button>
      );
    }
    return null;
  };

  const sectionStats = useMemo(() => {
    if (activeTab === 'suppliers') {
      return [
        { label: 'Total Listed', value: suppliers.length, tone: 'slate' },
        {
          label: 'Active',
          value: suppliers.filter((s) => String(s.status || '').toUpperCase() === 'ACTIVE').length,
          tone: 'emerald',
        },
        {
          label: 'Inactive',
          value: suppliers.filter((s) => String(s.status || '').toUpperCase() !== 'ACTIVE').length,
          tone: 'amber',
        },
      ];
    }
    if (activeTab === 'buyers') {
      return [
        { label: 'Total Listed', value: buyers.length, tone: 'slate' },
        {
          label: 'Active',
          value: buyers.filter((b) => String(b.status || '').toUpperCase() === 'ACTIVE').length,
          tone: 'emerald',
        },
        {
          label: 'Inactive',
          value: buyers.filter((b) => String(b.status || '').toUpperCase() !== 'ACTIVE').length,
          tone: 'amber',
        },
      ];
    }
    if (activeTab === 'procurements') {
      const totalAmount = procurements.reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0);
      return [
        { label: 'Procurements', value: procurements.length, tone: 'teal' },
        {
          label: 'Approved',
          value: procurements.filter((p) => String(p.status || '').toUpperCase() === 'APPROVED').length,
          tone: 'emerald',
        },
        {
          label: 'Submitted',
          value: procurements.filter((p) => String(p.status || '').toUpperCase() === 'SUBMITTED').length,
          tone: 'sky',
        },
        { label: 'Total Value', value: formatMoney(totalAmount), tone: 'slate' },
      ];
    }
    if (activeTab === 'stock') {
      return [
        { label: 'Stock Entries', value: stockList.length, tone: 'teal' },
        {
          label: 'Crop Stock',
          value: stockList.filter((s) => String(s.item_type || '').toUpperCase() === 'CROP').length,
          tone: 'emerald',
        },
        {
          label: 'Input Stock',
          value: stockList.filter((s) => String(s.item_type || '').toUpperCase() === 'INPUT').length,
          tone: 'sky',
        },
      ];
    }
    const totalSales = sales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);
    return [
      { label: 'Sales', value: sales.length, tone: 'teal' },
      {
        label: 'Approved',
        value: sales.filter((s) => String(s.status || '').toUpperCase() === 'APPROVED').length,
        tone: 'emerald',
      },
      {
        label: 'Submitted',
        value: sales.filter((s) => String(s.status || '').toUpperCase() === 'SUBMITTED').length,
        tone: 'sky',
      },
      { label: 'Total Value', value: formatMoney(totalSales), tone: 'slate' },
    ];
  }, [activeTab, suppliers, buyers, procurements, stockList, sales]);

  const statToneClass = {
    slate: { box: 'border-slate-200/80 bg-white', label: 'text-slate-400', value: 'text-slate-900' },
    teal: { box: 'border-teal-200/80 bg-teal-50/40', label: 'text-teal-700', value: 'text-teal-800' },
    emerald: { box: 'border-emerald-200/80 bg-emerald-50/40', label: 'text-emerald-700', value: 'text-emerald-800' },
    sky: { box: 'border-sky-200/80 bg-sky-50/40', label: 'text-sky-700', value: 'text-sky-800' },
    amber: { box: 'border-amber-200/80 bg-amber-50/40', label: 'text-amber-700', value: 'text-amber-700' },
  };

  return (
    <DashboardLayout role="super_admin" user={user} activeTab={sectionMeta.tabId}>
      <div className="space-y-6">
        {toast && (
          <div
            className={`fixed top-5 right-5 z-[120] flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
              toast.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Header Banner */}
        <section className="rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] via-[#ecfcf8] to-[#d4f6ef] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/70 bg-white/90 px-3 py-1 text-xs font-bold text-teal-800">
              <SectionIcon className="h-3.5 w-3.5 text-teal-600" />
              <span>Super Admin Portal • Agriculture</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              {sectionMeta.title}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              {sectionMeta.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshActiveTab()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Section Stats */}
        <section
          className={`grid grid-cols-1 sm:grid-cols-3 gap-4 ${
            sectionStats.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          {sectionStats.map((stat) => {
            const cls = statToneClass[stat.tone] || statToneClass.slate;
            return (
              <div key={stat.label} className={`rounded-2xl border p-4 shadow-2xs ${cls.box}`}>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${cls.label}`}>
                  {stat.label}
                </p>
                <p className={`mt-1 text-2xl font-black ${cls.value}`}>{stat.value}</p>
              </div>
            );
          })}
        </section>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* SUPPLIERS TAB */}
        {activeTab === 'suppliers' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                <select
                  value={supplierStatusFilter}
                  onChange={(e) => {
                    setSupplierSkip(0);
                    setSupplierStatusFilter(e.target.value);
                  }}
                  className={SELECT_FILTER_CLASS}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="">All</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-500">{suppliers.length} supplier(s)</span>
                {renderPrimaryAction()}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Supplier Name</th>
                      <th className="px-4 py-3">Contact Person</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Address</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        </td>
                      </tr>
                    ) : suppliers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          No suppliers found. Click <strong>Add Supplier</strong> to create one.
                        </td>
                      </tr>
                    ) : (
                      visibleSuppliers.map((s) => (
                        <tr key={s.id} className="hover:bg-teal-50/30">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">
                            {s.supplier_code || `#${s.id}`}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800">{s.supplier_name}</td>
                          <td className="px-4 py-3 text-slate-600">{s.contact_person || '—'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.phone || '—'}</td>
                          <td className="px-4 py-3 text-slate-600">{s.email || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 max-w-[220px] truncate">{s.address || '—'}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={s.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={visibleSuppliers.length}
                offset={supplierSkip}
                disableNext={supplierSkip + pageLimit >= suppliers.length}
                onPrev={() => setSupplierSkip((prev) => Math.max(0, prev - pageLimit))}
                onNext={() => setSupplierSkip((prev) => prev + pageLimit)}
              />
            </div>
          </section>
        )}

        {/* BUYERS TAB */}
        {activeTab === 'buyers' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</label>
                <select
                  value={buyerStatusFilter}
                  onChange={(e) => {
                    setBuyerSkip(0);
                    setBuyerStatusFilter(e.target.value);
                  }}
                  className={SELECT_FILTER_CLASS}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="">All</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-500">{buyers.length} buyer(s)</span>
                {renderPrimaryAction()}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Buyer Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Contact Person</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        </td>
                      </tr>
                    ) : buyers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          No buyers found. Click <strong>Add Buyer</strong> to create one.
                        </td>
                      </tr>
                    ) : (
                      visibleBuyers.map((b) => (
                        <tr key={b.id} className="hover:bg-teal-50/30">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">
                            {b.buyer_code || `#${b.id}`}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800">{b.buyer_name}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {b.buyer_type || 'CUSTOMER'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{b.contact_person || '—'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">{b.phone || '—'}</td>
                          <td className="px-4 py-3 text-slate-600">{b.email || '—'}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={visibleBuyers.length}
                offset={buyerSkip}
                disableNext={buyerSkip + pageLimit >= buyers.length}
                onPrev={() => setBuyerSkip((prev) => Math.max(0, prev - pageLimit))}
                onNext={() => setBuyerSkip((prev) => prev + pageLimit)}
              />
            </div>
          </section>
        )}

        {/* PROCUREMENTS TAB */}
        {activeTab === 'procurements' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <select
                value={procFilters.item_type}
                onChange={(e) => {
                  setProcSkip(0);
                  setProcFilters((p) => ({ ...p, item_type: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Item Types</option>
                {ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <select
                value={procFilters.status}
                onChange={(e) => {
                  setProcSkip(0);
                  setProcFilters((p) => ({ ...p, status: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Statuses</option>
                {TRADE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={procFilters.farmer_id}
                onChange={(e) => {
                  setProcSkip(0);
                  setProcFilters((p) => ({ ...p, farmer_id: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Farmers</option>
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>{formatFarmerLabel(f)}</option>
                ))}
              </select>

              <select
                value={procFilters.supplier_id}
                onChange={(e) => {
                  setProcSkip(0);
                  setProcFilters((p) => ({ ...p, supplier_id: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Suppliers</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.supplier_name}</option>
                ))}
              </select>

              <div className="ml-auto">{renderPrimaryAction()}</div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1120px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Code</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">Source</th>
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Quantity</th>
                      <th className="px-4 py-3.5">Total Amount</th>
                      <th className="px-4 py-3.5">Payment Type</th>
                      <th className="px-4 py-3.5">Payment Status</th>
                      <th className="px-4 py-3.5 text-center">Details</th>
                      <th className="px-4 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        </td>
                      </tr>
                    ) : procurements.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                          No procurements found. Click <strong>New Procurement</strong> to record one.
                        </td>
                      </tr>
                    ) : (
                      procurements.map((p) => {
                        const sourceLabel = p.supplier_id
                          ? suppliersById[String(p.supplier_id)]?.supplier_name || `Supplier #${p.supplier_id}`
                          : p.farmer_id
                          ? formatFarmerLabel(farmersById[String(p.farmer_id)]) || `Farmer #${p.farmer_id}`
                          : '—';
                        return (
                          <tr key={p.id} className="hover:bg-teal-50/20">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                              {p.procurement_code || `#${p.id}`}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                {p.item_type}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                              {resolveItemName(p.item_type, p.crop_id, p.input_id)}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{sourceLabel}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                              {formatDate(p.procurement_date)}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                              {p.quantity} {p.unit}
                            </td>
                            <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                              {formatMoney(p.total_amount)}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                              {p.payment_method || '—'}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <StatusBadge status={p.payment_status} />
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => void openDetailModal('procurement', p)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>View</span>
                              </button>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <StatusBadge status={p.status} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={procurements.length}
                offset={procSkip}
                disableNext={procurements.length < pageLimit}
                onPrev={() => setProcSkip((prev) => Math.max(0, prev - pageLimit))}
                onNext={() => setProcSkip((prev) => prev + pageLimit)}
              />
            </div>
          </section>
        )}

        {/* STOCK TAB */}
        {activeTab === 'stock' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <select
                value={stockFilters.item_type}
                onChange={(e) => {
                  setStockSkip(0);
                  setStockFilters((s) => ({ ...s, item_type: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Item Types</option>
                {ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <input
                type="number"
                min="1"
                placeholder="Filter by Item ID"
                value={stockFilters.item_id}
                onChange={(e) => {
                  setStockSkip(0);
                  setStockFilters((s) => ({ ...s, item_id: e.target.value }));
                }}
                className="w-56 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item Type</th>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Storage Location</th>
                      <th className="px-4 py-3">Quantity</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-4 py-3.5 text-center">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        </td>
                      </tr>
                    ) : stockList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                          No stock entries found. Approve a procurement to add stock.
                        </td>
                      </tr>
                    ) : (
                      visibleStock.map((s) => (
                        <tr key={s.id} className="hover:bg-teal-50/20">
                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                              {s.item_type || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-800">
                            {s.item_name || resolveItemName(s.item_type, s.crop_id, s.input_id, s.item_id)}
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">{s.storage_location || 'MAIN'}</td>
                          <td className="px-4 py-3.5 font-bold text-slate-900">
                            {formatStockQty(s)} {s.unit || ''}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500">
                            {formatDateTime(s.updated_at || s.created_at)}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => void openMovementsModal(s)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                              <span>Movements</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={visibleStock.length}
                offset={stockSkip}
                disableNext={stockSkip + pageLimit >= stockList.length}
                onPrev={() => setStockSkip((prev) => Math.max(0, prev - pageLimit))}
                onNext={() => setStockSkip((prev) => prev + pageLimit)}
              />
            </div>
          </section>
        )}

        {/* SALES TAB */}
        {activeTab === 'sales' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
              <select
                value={saleFilters.item_type}
                onChange={(e) => {
                  setSaleSkip(0);
                  setSaleFilters((s) => ({ ...s, item_type: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Item Types</option>
                {ITEM_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <select
                value={saleFilters.status}
                onChange={(e) => {
                  setSaleSkip(0);
                  setSaleFilters((s) => ({ ...s, status: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Statuses</option>
                {TRADE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={saleFilters.farmer_id}
                onChange={(e) => {
                  setSaleSkip(0);
                  setSaleFilters((s) => ({ ...s, farmer_id: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Farmers</option>
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>{formatFarmerLabel(f)}</option>
                ))}
              </select>

              <select
                value={saleFilters.buyer_id}
                onChange={(e) => {
                  setSaleSkip(0);
                  setSaleFilters((s) => ({ ...s, buyer_id: e.target.value }));
                }}
                className={SELECT_FILTER_CLASS}
              >
                <option value="">All Buyers</option>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>{b.buyer_name}</option>
                ))}
              </select>

              <div className="ml-auto">{renderPrimaryAction()}</div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1120px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Code</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">Buyer / Farmer</th>
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Quantity</th>
                      <th className="px-4 py-3.5">Total Amount</th>
                      <th className="px-4 py-3.5">Payment Type</th>
                      <th className="px-4 py-3.5">Payment Status</th>
                      <th className="px-4 py-3.5 text-center">Details</th>
                      <th className="px-4 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-600" />
                        </td>
                      </tr>
                    ) : sales.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                          No sales found. Click <strong>New Sale</strong> to record one.
                        </td>
                      </tr>
                    ) : (
                      sales.map((s) => {
                        const partyLabel = s.buyer_id
                          ? buyersById[String(s.buyer_id)]?.buyer_name || `Buyer #${s.buyer_id}`
                          : s.farmer_id
                          ? formatFarmerLabel(farmersById[String(s.farmer_id)]) || `Farmer #${s.farmer_id}`
                          : '—';
                        return (
                          <tr key={s.id} className="hover:bg-teal-50/20">
                            <td className="px-4 py-3.5 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                              {s.sale_code || `#${s.id}`}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                {s.item_type}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                              {resolveItemName(s.item_type, null, null, s.item_id)}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{partyLabel}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                              {formatDate(s.sale_date)}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                              {s.quantity} {s.unit}
                            </td>
                            <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                              {formatMoney(s.total_amount)}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                              {s.payment_method || '—'}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <StatusBadge status={s.payment_status} />
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => void openDetailModal('sale', s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>View</span>
                              </button>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <StatusBadge status={s.status} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                count={sales.length}
                offset={saleSkip}
                disableNext={sales.length < pageLimit}
                onPrev={() => setSaleSkip((prev) => Math.max(0, prev - pageLimit))}
                onNext={() => setSaleSkip((prev) => prev + pageLimit)}
              />
            </div>
          </section>
        )}
      </div>

      {/* CREATE SUPPLIER MODAL */}
      {supplierModalOpen && (
        <ModalShell
          title="Create Supplier"
          subtitle="Enter supplier contact and address details."
          onClose={() => !submitting && setSupplierModalOpen(false)}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleCreateSupplier} className="space-y-4">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Supplier Name *
              <input
                type="text"
                required
                minLength={2}
                maxLength={150}
                value={supplierForm.supplier_name}
                onChange={(e) => setSupplierForm((p) => ({ ...p, supplier_name: e.target.value }))}
                placeholder="e.g. Green Harvest Traders"
                className={INPUT_CLASS}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Contact Person
                <input
                  type="text"
                  value={supplierForm.contact_person}
                  onChange={(e) => setSupplierForm((p) => ({ ...p, contact_person: e.target.value }))}
                  placeholder="e.g. Rajesh Kumar"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Phone
                <input
                  type="text"
                  value={supplierForm.phone}
                  onChange={(e) => setSupplierForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="e.g. 9876543210"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Email
              <input
                type="email"
                value={supplierForm.email}
                onChange={(e) => setSupplierForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="e.g. supplier@example.com"
                className={INPUT_CLASS}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Address
              <textarea
                rows={2}
                value={supplierForm.address}
                onChange={(e) => setSupplierForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="e.g. Market Road, Kozhikode, Kerala"
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSupplierModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Supplier</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* CREATE BUYER MODAL */}
      {buyerModalOpen && (
        <ModalShell
          title="Create Buyer"
          subtitle="Enter buyer type, contact, and address details."
          onClose={() => !submitting && setBuyerModalOpen(false)}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleCreateBuyer} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Buyer Name *
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={buyerForm.buyer_name}
                  onChange={(e) => setBuyerForm((p) => ({ ...p, buyer_name: e.target.value }))}
                  placeholder="e.g. Malabar Agro Mart"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Buyer Type
                <select
                  value={buyerForm.buyer_type}
                  onChange={(e) => setBuyerForm((p) => ({ ...p, buyer_type: e.target.value }))}
                  className={INPUT_CLASS}
                >
                  {BUYER_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Contact Person
                <input
                  type="text"
                  value={buyerForm.contact_person}
                  onChange={(e) => setBuyerForm((p) => ({ ...p, contact_person: e.target.value }))}
                  placeholder="e.g. Suresh Nair"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Phone
                <input
                  type="text"
                  value={buyerForm.phone}
                  onChange={(e) => setBuyerForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="e.g. 9876543210"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Email
              <input
                type="email"
                value={buyerForm.email}
                onChange={(e) => setBuyerForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="e.g. buyer@example.com"
                className={INPUT_CLASS}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Address
              <textarea
                rows={2}
                value={buyerForm.address}
                onChange={(e) => setBuyerForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="e.g. Town Hall Road, Thrissur, Kerala"
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setBuyerModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Buyer</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* CREATE PROCUREMENT MODAL */}
      {procurementModalOpen && (
        <ModalShell
          title="Create Procurement"
          subtitle="Record crop or input procurement details and payment info."
          onClose={() => !submitting && setProcurementModalOpen(false)}
        >
          <form onSubmit={handleCreateProcurement} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Item Type *
                <select
                  required
                  value={procurementForm.item_type}
                  onChange={(e) =>
                    setProcurementForm((p) => ({
                      ...p,
                      item_type: e.target.value,
                      crop_id: '',
                      input_id: '',
                      harvest_id: '',
                      farmer_id: '',
                      supplier_id: '',
                    }))
                  }
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Please select item type</option>
                  {ITEM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'CROP' ? 'Crop' : 'Input'}
                    </option>
                  ))}
                </select>
              </label>

              {procurementForm.item_type === 'CROP' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Crop *
                  <select
                    required
                    value={procurementForm.crop_id}
                    onChange={(e) => handleProcurementCropChange(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select crop...</option>
                    {crops.map((c) => (
                      <option key={c.id} value={c.id}>{formatCropLabel(c)}</option>
                    ))}
                  </select>
                </label>
              )}

              {procurementForm.item_type === 'INPUT' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Input Item *
                  <select
                    required
                    value={procurementForm.input_id}
                    onChange={(e) => setProcurementForm((p) => ({ ...p, input_id: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select input...</option>
                    {inputs.map((i) => (
                      <option key={i.id} value={i.id}>{formatInputLabel(i)}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Procurement Date *
                <input
                  type="date"
                  required
                  value={procurementForm.procurement_date}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, procurement_date: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </label>

              {procurementForm.item_type === 'CROP' && (
                <>
                  <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                    Harvest
                    <select
                      value={procurementForm.harvest_id}
                      onChange={(e) => handleProcurementHarvestChange(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">
                        {matchingApprovedHarvests.length > 0
                          ? 'Select approved harvest...'
                          : 'No matching approved harvests'}
                      </option>
                      {matchingApprovedHarvests.map((h) => {
                        const meta = getHarvestMeta(h);
                        const cropLabel = meta.cropId ? formatCropLabel(cropsById[String(meta.cropId)]) : '';
                        const farmerLabel = meta.farmerId ? formatFarmerLabel(farmersById[String(meta.farmerId)]) : '';
                        const qtyLabel = h.marketable_quantity ?? h.harvested_quantity;
                        const label = [
                          h.harvest_code || `Harvest #${h.id}`,
                          cropLabel,
                          farmerLabel,
                          qtyLabel ? `${qtyLabel} ${h.unit || ''}`.trim() : '',
                        ]
                          .filter(Boolean)
                          .join(' • ');
                        return (
                          <option key={h.id} value={h.id}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                    Farmer
                    <select
                      value={procurementForm.farmer_id}
                      onChange={(e) => handleProcurementFarmerChange(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select farmer...</option>
                      {farmers.map((f) => (
                        <option key={f.id} value={f.id}>{formatFarmerLabel(f)}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              {procurementForm.item_type === 'INPUT' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Supplier
                  <select
                    value={procurementForm.supplier_id}
                    onChange={(e) => setProcurementForm((p) => ({ ...p, supplier_id: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.supplier_name}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Quantity *
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={procurementForm.quantity}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, quantity: e.target.value }))}
                  placeholder="e.g. 100"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Unit *
                <select
                  required
                  value={procurementForm.unit}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, unit: e.target.value }))}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Select unit...</option>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Unit Price (₹) *
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={procurementForm.unit_price}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, unit_price: e.target.value }))}
                  placeholder="e.g. 45.50"
                  className={INPUT_CLASS}
                />
              </label>

              <div className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Total Amount</span>
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-sm font-black text-teal-800">
                  <span>
                    {procurementForm.quantity !== '' &&
                    procurementForm.unit_price !== '' &&
                    Number.isFinite(Number(procurementForm.quantity)) &&
                    Number.isFinite(Number(procurementForm.unit_price))
                      ? formatMoney(
                          Number(procurementForm.quantity) * Number(procurementForm.unit_price)
                        )
                      : '—'}
                  </span>
                  {procurementForm.quantity !== '' &&
                    procurementForm.unit_price !== '' &&
                    Number.isFinite(Number(procurementForm.quantity)) &&
                    Number.isFinite(Number(procurementForm.unit_price)) && (
                      <span className="text-[10px] font-semibold text-teal-700/80">
                        {procurementForm.quantity} × {procurementForm.unit_price}
                      </span>
                    )}
                </div>
              </div>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Payment Method *
                <select
                  required
                  value={procurementForm.payment_method}
                  onChange={(e) => {
                    const nextMethod = e.target.value;
                    setProcurementForm((p) => ({
                      ...p,
                      payment_method: nextMethod,
                      transaction_reference: nextMethod === 'CASH' ? '' : p.transaction_reference,
                    }));
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Select payment method...</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Payment Status *
                <select
                  required
                  value={procurementForm.payment_status}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, payment_status: e.target.value }))}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Select payment status...</option>
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Storage Location
                <input
                  type="text"
                  value={procurementForm.storage_location}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, storage_location: e.target.value }))}
                  placeholder="e.g. MAIN Warehouse"
                  className={INPUT_CLASS}
                />
              </label>

              {procurementForm.payment_method && procurementForm.payment_method !== 'CASH' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                  Transaction Reference
                  <input
                    type="text"
                    value={procurementForm.transaction_reference}
                    onChange={(e) => setProcurementForm((p) => ({ ...p, transaction_reference: e.target.value }))}
                    placeholder="e.g. UTR123456789"
                    className={INPUT_CLASS}
                  />
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                Remarks
                <textarea
                  rows={2}
                  value={procurementForm.remarks}
                  onChange={(e) => setProcurementForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="e.g. Procured Grade A paddy stock"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            {procurementError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{procurementError}</span>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setProcurementModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Procurement</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* CREATE SALE MODAL */}
      {saleModalOpen && (
        <ModalShell
          title="Create Sale"
          subtitle="Record crop or input sale from available stock."
          onClose={() => !submitting && setSaleModalOpen(false)}
        >
          <form onSubmit={handleCreateSale} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                Stock Entry *
                <select
                  required
                  value={saleForm.stock_id}
                  onChange={(e) => handleSaleStockChange(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select available stock...</option>
                  {stockList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.item_type} • {s.item_name || resolveItemName(s.item_type, s.crop_id, s.input_id, s.item_id)} • Qty: {formatStockQty(s)} {s.unit || ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Sale Date *
                <input
                  type="date"
                  required
                  value={saleForm.sale_date}
                  onChange={(e) => setSaleForm((p) => ({ ...p, sale_date: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </label>

              {saleForm.stock_id && saleForm.item_type === 'CROP' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Buyer *
                  <select
                    required
                    value={saleForm.buyer_id}
                    onChange={(e) => {
                      setSaleError('');
                      setSaleForm((p) => ({ ...p, buyer_id: e.target.value }));
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select buyer...</option>
                    {buyers.map((b) => (
                      <option key={b.id} value={b.id}>{b.buyer_name}</option>
                    ))}
                  </select>
                </label>
              )}

              {saleForm.stock_id && saleForm.item_type === 'INPUT' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Farmer *
                  <select
                    required
                    value={saleForm.farmer_id}
                    onChange={(e) => {
                      setSaleError('');
                      setSaleForm((p) => ({ ...p, farmer_id: e.target.value }));
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select farmer...</option>
                    {farmers.map((f) => (
                      <option key={f.id} value={f.id}>{formatFarmerLabel(f)}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Quantity *
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={saleForm.quantity}
                  onChange={(e) => setSaleForm((p) => ({ ...p, quantity: e.target.value }))}
                  placeholder="e.g. 25"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Unit *
                <select
                  required
                  value={saleForm.unit}
                  onChange={(e) => setSaleForm((p) => ({ ...p, unit: e.target.value }))}
                  className={INPUT_CLASS}
                >
                  <option value="" disabled>Select unit...</option>
                  {saleForm.unit && !UNITS.includes(saleForm.unit) && (
                    <option value={saleForm.unit}>{saleForm.unit}</option>
                  )}
                  {UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Unit Price (₹) *
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={saleForm.unit_price}
                  onChange={(e) => setSaleForm((p) => ({ ...p, unit_price: e.target.value }))}
                  placeholder="e.g. 60.00"
                  className={INPUT_CLASS}
                />
              </label>

              <div className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Total Amount</span>
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-sm font-black text-teal-800">
                  <span>
                    {saleForm.quantity !== '' &&
                    saleForm.unit_price !== '' &&
                    Number.isFinite(Number(saleForm.quantity)) &&
                    Number.isFinite(Number(saleForm.unit_price))
                      ? formatMoney(Number(saleForm.quantity) * Number(saleForm.unit_price))
                      : '—'}
                  </span>
                  {saleForm.quantity !== '' &&
                    saleForm.unit_price !== '' &&
                    Number.isFinite(Number(saleForm.quantity)) &&
                    Number.isFinite(Number(saleForm.unit_price)) && (
                      <span className="text-[10px] font-semibold text-teal-700/80">
                        {saleForm.quantity} × {saleForm.unit_price}
                      </span>
                    )}
                </div>
              </div>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Payment Method
                <select
                  value={saleForm.payment_method}
                  onChange={(e) => {
                    const nextMethod = e.target.value;
                    setSaleForm((p) => ({
                      ...p,
                      payment_method: nextMethod,
                      transaction_reference: nextMethod === 'CASH' ? '' : p.transaction_reference,
                    }));
                  }}
                  className={INPUT_CLASS}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Payment Status
                <select
                  value={saleForm.payment_status}
                  onChange={(e) => setSaleForm((p) => ({ ...p, payment_status: e.target.value }))}
                  className={INPUT_CLASS}
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              {saleForm.payment_method && saleForm.payment_method !== 'CASH' && (
                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-2">
                  Transaction Reference
                  <input
                    type="text"
                    value={saleForm.transaction_reference}
                    onChange={(e) => setSaleForm((p) => ({ ...p, transaction_reference: e.target.value }))}
                    placeholder="e.g. INV-2027-001 / UTR987654"
                    className={INPUT_CLASS}
                  />
                </label>
              )}

              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2 lg:col-span-3">
                Remarks
                <textarea
                  rows={2}
                  value={saleForm.remarks}
                  onChange={(e) => setSaleForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="e.g. Delivered to wholesale buyer"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            {saleError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saleError}</span>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSaleModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Sale</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* DETAIL MODAL (PROCUREMENT / SALE) */}
      {detailModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  {detailModal.kind === 'procurement' ? 'Procurement' : 'Sales'}
                </p>
                <h2 className="text-lg font-black text-slate-900">
                  {detailModal.data?.procurement_code ||
                    detailModal.data?.sale_code ||
                    `${detailModal.kind === 'procurement' ? 'Procurement' : 'Sale'} #${detailModal.data?.id}`}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={detailModal.data?.status} />
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {detailModal.loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-600" />
                Loading {detailModal.kind} details...
              </div>
            ) : (
              <div className="space-y-5 overflow-y-auto p-6">
                <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                    {detailModal.kind === 'procurement' ? 'Procurement Summary' : 'Sale Summary'}
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      [
                        'Code',
                        detailModal.data?.procurement_code || detailModal.data?.sale_code,
                        true,
                      ],
                      [
                        'Item Type',
                        detailModal.data?.item_type === 'CROP'
                          ? 'Crop'
                          : detailModal.data?.item_type === 'INPUT'
                          ? 'Input'
                          : detailModal.data?.item_type,
                        false,
                      ],
                      [
                        'Item',
                        resolveItemName(
                          detailModal.data?.item_type,
                          detailModal.data?.crop_id,
                          detailModal.data?.input_id,
                          detailModal.data?.item_id
                        ),
                        false,
                      ],
                      ...(detailModal.kind === 'procurement'
                        ? [
                            ...(detailModal.data?.supplier_id
                              ? [
                                  [
                                    'Supplier',
                                    suppliersById[String(detailModal.data.supplier_id)]?.supplier_name ||
                                      `Supplier #${detailModal.data.supplier_id}`,
                                    false,
                                  ],
                                ]
                              : []),
                            ...(detailModal.data?.farmer_id
                              ? [
                                  [
                                    'Farmer',
                                    formatFarmerLabel(farmersById[String(detailModal.data.farmer_id)]) ||
                                      `Farmer #${detailModal.data.farmer_id}`,
                                    false,
                                  ],
                                ]
                              : []),
                            ...(detailModal.data?.harvest_id
                              ? [
                                  [
                                    'Harvest',
                                    harvestsById[String(detailModal.data.harvest_id)]?.harvest_code ||
                                      `Harvest #${detailModal.data.harvest_id}`,
                                    true,
                                  ],
                                ]
                              : []),
                            ['Storage Location', detailModal.data?.storage_location, false],
                          ]
                        : [
                            ...(detailModal.data?.buyer_id
                              ? [
                                  [
                                    'Buyer',
                                    buyersById[String(detailModal.data.buyer_id)]?.buyer_name ||
                                      `Buyer #${detailModal.data.buyer_id}`,
                                    false,
                                  ],
                                ]
                              : []),
                            ...(detailModal.data?.farmer_id
                              ? [
                                  [
                                    'Farmer',
                                    formatFarmerLabel(farmersById[String(detailModal.data.farmer_id)]) ||
                                      `Farmer #${detailModal.data.farmer_id}`,
                                    false,
                                  ],
                                ]
                              : []),
                          ]),
                      [
                        'Date',
                        formatDate(detailModal.data?.procurement_date || detailModal.data?.sale_date),
                        true,
                      ],
                      [
                        'Quantity',
                        `${detailModal.data?.quantity ?? '—'} ${detailModal.data?.unit ?? ''}`.trim(),
                        false,
                      ],
                      ['Unit Price', formatMoney(detailModal.data?.unit_price), false],
                      ['Total Amount', formatMoney(detailModal.data?.total_amount), false],
                    ].map(([label, val, mono]) => (
                      <div key={label} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                          {label}
                        </dt>
                        <dd
                          className={`mt-1 text-sm font-semibold text-slate-900 break-words ${
                            mono ? 'font-mono' : ''
                          }`}
                        >
                          {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-800">
                    Payment &amp; Approval Details
                  </h3>
                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Payment Method', detailModal.data?.payment_method, false, false],
                      [
                        'Payment Status',
                        <StatusBadge key="ps" status={detailModal.data?.payment_status} />,
                        false,
                        false,
                      ],
                      ['Status', <StatusBadge key="st" status={detailModal.data?.status} />, false, false],
                      ...(String(detailModal.data?.payment_method || '').toUpperCase() !== 'CASH'
                        ? [['Transaction Reference', detailModal.data?.transaction_reference, true, false]]
                        : []),
                      ['Approved At', formatDateTime(detailModal.data?.approved_at), false, false],
                      ['Created At', formatDateTime(detailModal.data?.created_at), false, false],
                      ...(detailModal.data?.rejection_reason
                        ? [['Rejection Reason', detailModal.data.rejection_reason, false, true]]
                        : []),
                    ].map(([label, val, mono, fullWidth]) => (
                      <div
                        key={label}
                        className={`rounded-xl border border-sky-100 bg-sky-50/40 p-3 ${
                          fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
                        }`}
                      >
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-sky-700/80">
                          {label}
                        </dt>
                        <dd
                          className={`mt-1 text-sm font-semibold text-slate-900 break-words ${
                            mono ? 'font-mono' : ''
                          }`}
                        >
                          {val !== null && val !== undefined && val !== '' ? val : '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}

            {!detailModal.loading && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4">
                <p className="text-xs text-slate-500">
                  Current status: <span className="font-bold">{detailModal.data?.status}</span>
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  {String(detailModal.data?.status || 'DRAFT').toUpperCase() === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        setConfirmSubmitTrade({ kind: detailModal.kind, record: detailModal.data })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        Submit {detailModal.kind === 'procurement' ? 'Procurement' : 'Sale'}
                      </span>
                    </button>
                  )}
                  {['SUBMITTED', 'PENDING'].includes(
                    String(detailModal.data?.status || '').toUpperCase()
                  ) && (
                    <button
                      type="button"
                      onClick={() => openStatusModal(detailModal.kind, detailModal.data)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Update Status</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM SUBMIT MODAL (PROCUREMENT / SALE) */}
      {confirmSubmitTrade && (
        <ModalShell
          title={`Confirm Submit ${confirmSubmitTrade.kind === 'procurement' ? 'Procurement' : 'Sale'}`}
          onClose={() => !submitting && setConfirmSubmitTrade(null)}
          maxWidth="max-w-md"
        >
          <p className="text-sm text-slate-600">
            Are you sure you want to submit{' '}
            <span className="font-mono font-bold text-slate-900">
              {confirmSubmitTrade.record.procurement_code ||
                confirmSubmitTrade.record.sale_code ||
                `#${confirmSubmitTrade.record.id}`}
            </span>{' '}
            for approval?
          </p>
          <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmSubmitTrade(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmSubmitTrade()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Confirm Submit</span>
            </button>
          </div>
        </ModalShell>
      )}

      {/* STATUS UPDATE MODAL (PROCUREMENT / SALE) */}
      {statusModal && (
        <ModalShell
          title={`Update ${statusModal.kind === 'procurement' ? 'Procurement' : 'Sale'} Status`}
          subtitle="Select the new approval status for this record."
          onClose={() => !submitting && setStatusModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              Status *
              <select
                required
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className={INPUT_CLASS}
              >
                {TRADE_DECISION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'APPROVED' ? 'Approved' : 'Rejected'}
                  </option>
                ))}
              </select>
            </label>
            {nextStatus === 'REJECTED' && (
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Rejection Reason
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Enter rejection reason"
                  className={INPUT_CLASS}
                />
              </label>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStatusModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Status</span>
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* STOCK MOVEMENTS MODAL */}
      {movementsModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMovementsModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Stock Management
                </p>
                <h2 className="text-lg font-black text-slate-900">
                  {movementsModal.stock.item_name ||
                    resolveItemName(
                      movementsModal.stock.item_type,
                      movementsModal.stock.crop_id,
                      movementsModal.stock.input_id,
                      movementsModal.stock.item_id
                    )}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                  {formatStockQty(movementsModal.stock)} {movementsModal.stock.unit || ''}
                </span>
                <button
                  type="button"
                  onClick={() => setMovementsModal(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-5 overflow-y-auto p-6">
              <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-2xs">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                  Stock Summary
                </h3>
                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    [
                      'Item Type',
                      movementsModal.stock.item_type === 'CROP'
                        ? 'Crop'
                        : movementsModal.stock.item_type === 'INPUT'
                        ? 'Input'
                        : movementsModal.stock.item_type,
                    ],
                    ['Storage Location', movementsModal.stock.storage_location || 'MAIN'],
                    [
                      'Current Quantity',
                      `${formatStockQty(movementsModal.stock)} ${movementsModal.stock.unit || ''}`.trim(),
                    ],
                    [
                      'Last Updated',
                      formatDateTime(movementsModal.stock.updated_at || movementsModal.stock.created_at),
                    ],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-teal-700/80">
                        {label}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-slate-900 break-words">
                        {val !== null && val !== undefined && val !== '' ? String(val) : '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-800">
                  Movement History
                </h3>
                {movementsModal.loading ? (
                  <div className="flex items-center justify-center py-10 text-sm text-slate-500">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
                    Loading movements...
                  </div>
                ) : movementsModal.error ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    {movementsModal.error}
                  </div>
                ) : movementsModal.movements.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No movements recorded for this stock item yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-sky-100">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead className="border-b border-sky-100 bg-sky-50/60 font-bold uppercase tracking-wider text-sky-800/80">
                        <tr>
                          <th className="px-4 py-2.5">Type</th>
                          <th className="px-4 py-2.5">Reference</th>
                          <th className="px-4 py-2.5">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {movementsModal.movements.map((m, idx) => (
                          <tr key={m.id ?? idx} className="hover:bg-sky-50/30">
                            <td className="px-4 py-2.5 font-bold text-slate-800">
                              {m.movement_type || m.type || m.direction || '—'}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-600">
                              {m.reference_code || m.reference_type || m.reference_id || m.remarks || '—'}
                            </td>
                            <td className="px-4 py-2.5 text-slate-500">
                              {formatDateTime(m.created_at || m.movement_date || m.date)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-slate-200 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setMovementsModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
