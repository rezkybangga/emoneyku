'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bike,
  CalendarClock,
  Car,
  CheckCircle2,
  ClipboardList,
  Download,
  Gauge,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
  Wrench,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { ImageUploadField } from '@/components/ImageUploadField';
import { PushNotificationToggle } from '@/components/PushNotificationToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn, formatDateID, formatIDR } from '@/lib/utils';

const SERVICE_PRESETS = [
  'Ganti Oli Mesin',
  'Servis Rutin',
  'Ganti Oli Gardan',
  'Ganti Kampas Rem',
  'Ganti Ban',
  'Ganti Aki',
  'Ganti Filter Udara',
  'Tune Up',
  'Spooring & Balancing',
  'Perpanjang Pajak / STNK',
];

const PRIORITY_META = {
  high: { label: 'Prioritas Tinggi', variant: 'destructive' },
  normal: { label: 'Normal', variant: 'secondary' },
  low: { label: 'Rendah', variant: 'outline' },
};

const STATUS_META = {
  planned: { label: 'Direncanakan', variant: 'warning' },
  completed: { label: 'Selesai', variant: 'success' },
  cancelled: { label: 'Dibatalkan', variant: 'outline' },
};

function formatKm(val) {
  if (val === null || val === undefined || val === '') return '-';
  return `${new Intl.NumberFormat('id-ID').format(Number(val))} km`;
}

function VehicleCategoryBadge({ category }) {
  const isCar = category === 'car';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        isCar
          ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
      )}
    >
      {isCar ? <Car className="h-3.5 w-3.5" /> : <Bike className="h-3.5 w-3.5" />}
      <span>{isCar ? 'Mobil' : 'Sepeda Motor'}</span>
    </span>
  );
}

function VehiclesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [user, setUser] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [serviceLogs, setServiceLogs] = useState([]);
  const [servicePlans, setServicePlans] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  const [activeTab, setActiveTab] = useState('vehicles');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');

  // Dialog: Tambah / Edit Kendaraan
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vCategory, setVCategory] = useState('motorcycle');
  const [vName, setVName] = useState('');
  const [vBrand, setVBrand] = useState('');
  const [vPlate, setVPlate] = useState('');
  const [vYear, setVYear] = useState('');
  const [vOdometer, setVOdometer] = useState('');
  const [vNotes, setVNotes] = useState('');
  const [vImage, setVImage] = useState(null);
  const [vImageModified, setVImageModified] = useState(false);
  const [vSubmitting, setVSubmitting] = useState(false);
  const [vError, setVError] = useState('');

  // Dialog: Tambah / Edit Riwayat Servis
  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [lVehicleId, setLVehicleId] = useState('');
  const [lServiceName, setLServiceName] = useState('');
  const [lServiceDate, setLServiceDate] = useState(todayStr);
  const [lOdometer, setLOdometer] = useState('');
  const [lWorkshop, setLWorkshop] = useState('');
  const [lCost, setLCost] = useState('');
  const [lNotes, setLNotes] = useState('');
  const [lReceipt, setLReceipt] = useState(null);
  const [lReceiptModified, setLReceiptModified] = useState(false);
  const [lReceiptLoading, setLReceiptLoading] = useState(false);
  const [lSyncCash, setLSyncCash] = useState(false);
  const [lAccountId, setLAccountId] = useState('');
  const [lCategoryId, setLCategoryId] = useState('');
  const [lSubmitting, setLSubmitting] = useState(false);
  const [lError, setLError] = useState('');

  // Dialog: Tambah / Edit Plan Servis
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [pVehicleId, setPVehicleId] = useState('');
  const [pServiceName, setPServiceName] = useState('');
  const [pPlannedDate, setPPlannedDate] = useState('');
  const [pTargetOdometer, setPTargetOdometer] = useState('');
  const [pBudget, setPBudget] = useState('');
  const [pPriority, setPPriority] = useState('normal');
  const [pStatus, setPStatus] = useState('planned');
  const [pNotes, setPNotes] = useState('');
  const [pSubmitting, setPSubmitting] = useState(false);
  const [pError, setPError] = useState('');

  // Dialog: Tandai Plan Selesai & Catat ke Riwayat
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completingPlan, setCompletingPlan] = useState(null);
  const [cDate, setCDate] = useState(todayStr);
  const [cCost, setCCost] = useState('');
  const [cOdometer, setCOdometer] = useState('');
  const [cWorkshop, setCWorkshop] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cReceipt, setCReceipt] = useState(null);
  const [cSyncCash, setCSyncCash] = useState(false);
  const [cAccountId, setCAccountId] = useState('');
  const [cCategoryId, setCCategoryId] = useState('');
  const [cSubmitting, setCSubmitting] = useState(false);
  const [cError, setCError] = useState('');

  // Dialog: Pratinjau Foto Kendaraan / Nota Servis
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewSubtitle, setPreviewSubtitle] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [previewFilename, setPreviewFilename] = useState('foto.jpg');
  const [previewFullSize, setPreviewFullSize] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [meRes, vRes, accRes, catRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/vehicles', { cache: 'no-store' }),
        fetch('/api/accounts', { cache: 'no-store' }),
        fetch('/api/categories', { cache: 'no-store' }),
      ]);
      if (meRes.status === 401 || vRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      const vJson = await vRes.json();
      const accJson = accRes.ok ? await accRes.json() : { accounts: [] };
      const catJson = catRes.ok ? await catRes.json() : { categories: [] };
      setUser(meJson.user);
      setVehicles(vJson.vehicles || []);
      setServiceLogs(vJson.serviceLogs || []);
      setServicePlans(vJson.servicePlans || []);
      setAccounts((accJson.accounts || []).filter((a) => a.is_active));
      setExpenseCategories((catJson.categories || []).filter((c) => c.type === 'expense'));
      setSummary(vJson.summary || null);
    } finally {
      setLoading(false);
    }
  }, [router]);

  const getDefaultAccountId = () => (accounts[0] ? String(accounts[0].id) : '');
  const getDefaultCategoryId = () => {
    const transport = expenseCategories.find((c) =>
      String(c.name || '').toLowerCase().includes('transport')
    );
    return transport ? String(transport.id) : expenseCategories[0] ? String(expenseCategories[0].id) : '';
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sinkronkan submenu sidebar Transportasi (?tab=... / ?action=...)
  const tabParam = searchParams.get('tab');
  const actionParam = searchParams.get('action');

  useEffect(() => {
    if (tabParam === 'vehicles' || tabParam === 'history' || tabParam === 'plans') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (loading || !actionParam) return;
    if (actionParam === 'add-vehicle') {
      setActiveTab('vehicles');
      openCreateVehicle();
      router.replace('/vehicles?tab=vehicles', { scroll: false });
    } else if (actionParam === 'add-service') {
      setActiveTab('history');
      openCreateLog();
      router.replace('/vehicles?tab=history', { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionParam, loading]);

  // Filtered datasets
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (vehicleFilter !== 'all' && String(v.id) !== vehicleFilter) return false;
      return true;
    });
  }, [vehicles, categoryFilter, vehicleFilter]);

  const filteredLogs = useMemo(() => {
    return serviceLogs.filter((l) => {
      if (categoryFilter !== 'all' && l.vehicle_category !== categoryFilter) return false;
      if (vehicleFilter !== 'all' && String(l.vehicle_id) !== vehicleFilter) return false;
      return true;
    });
  }, [serviceLogs, categoryFilter, vehicleFilter]);

  const filteredPlans = useMemo(() => {
    return servicePlans.filter((p) => {
      if (categoryFilter !== 'all' && p.vehicle_category !== categoryFilter) return false;
      if (vehicleFilter !== 'all' && String(p.vehicle_id) !== vehicleFilter) return false;
      return true;
    });
  }, [servicePlans, categoryFilter, vehicleFilter]);

  const filteredActiveBudget = useMemo(() => {
    return filteredPlans
      .filter((p) => p.status === 'planned')
      .reduce((sum, p) => sum + Number(p.estimated_budget || 0), 0);
  }, [filteredPlans]);

  const filteredLogsTotal = useMemo(() => {
    return filteredLogs.reduce((sum, l) => sum + Number(l.cost || 0), 0);
  }, [filteredLogs]);

  // --- Handlers: Kendaraan ---
  const openCreateVehicle = (defaultCat = 'motorcycle') => {
    setEditingVehicle(null);
    setVError('');
    setVCategory(defaultCat);
    setVName('');
    setVBrand('');
    setVPlate('');
    setVYear('');
    setVOdometer('');
    setVNotes('');
    setVImage(null);
    setVImageModified(false);
    setVehicleDialogOpen(true);
  };

  const openEditVehicle = (v) => {
    setEditingVehicle(v);
    setVError('');
    setVCategory(v.category || 'motorcycle');
    setVName(v.name || '');
    setVBrand(v.brand || '');
    setVPlate(v.plate_number || '');
    setVYear(v.year !== null ? String(v.year) : '');
    setVOdometer(v.current_odometer !== null ? String(v.current_odometer) : '');
    setVNotes(v.notes || '');
    setVImage(v.image_data || null);
    setVImageModified(false);
    setVehicleDialogOpen(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    setVSubmitting(true);
    setVError('');
    try {
      const url = editingVehicle ? `/api/vehicles/${editingVehicle.id}` : '/api/vehicles';
      const method = editingVehicle ? 'PUT' : 'POST';
      const payload = {
        category: vCategory,
        name: vName,
        brand: vBrand,
        plate_number: vPlate,
        year: vYear === '' ? null : Number(vYear),
        current_odometer: vOdometer === '' ? null : Number(vOdometer),
        notes: vNotes,
      };
      if (!editingVehicle || vImageModified) {
        payload.image_data = vImage;
      }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setVError(json.message || 'Gagal menyimpan kendaraan.');
        return;
      }
      setVehicleDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setVSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (v) => {
    if (
      !window.confirm(
        `Hapus kendaraan '${v.name}' beserta seluruh riwayat dan rencana servisnya?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/vehicles/${v.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus kendaraan.' });
      return;
    }
    if (vehicleFilter === String(v.id)) setVehicleFilter('all');
    setFlash({ success: json.message });
    await loadData();
  };

  // --- Handlers: Riwayat Servis ---
  const openCreateLog = (preselectVehicleId = '') => {
    if (vehicles.length === 0) {
      setFlash({ error: 'Tambahkan kendaraan (Mobil / Sepeda Motor) terlebih dahulu sebelum mencatat servis.' });
      openCreateVehicle();
      return;
    }
    const defaultVid =
      preselectVehicleId ||
      (vehicleFilter !== 'all' ? vehicleFilter : String(vehicles[0].id));
    setEditingLog(null);
    setLError('');
    setLVehicleId(String(defaultVid));
    setLServiceName('');
    setLServiceDate(todayStr);
    setLOdometer('');
    setLWorkshop('');
    setLCost('');
    setLNotes('');
    setLReceipt(null);
    setLReceiptModified(false);
    setLReceiptLoading(false);
    setLSyncCash(false);
    setLAccountId(getDefaultAccountId());
    setLCategoryId(getDefaultCategoryId());
    setLogDialogOpen(true);
  };

  const openEditLog = (log) => {
    setEditingLog(log);
    setLError('');
    setLVehicleId(String(log.vehicle_id));
    setLServiceName(log.service_name || '');
    setLServiceDate(log.service_date || todayStr);
    setLOdometer(log.odometer !== null ? String(log.odometer) : '');
    setLWorkshop(log.workshop || '');
    setLCost(String(log.cost ?? ''));
    setLNotes(log.notes || '');
    setLReceipt(null);
    setLReceiptModified(false);
    setLReceiptLoading(Boolean(log.has_receipt));
    setLogDialogOpen(true);

    if (log.has_receipt) {
      fetch(`/api/vehicles/services/${log.id}/receipt`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.receipt_image) setLReceipt(json.receipt_image);
        })
        .catch(() => {})
        .finally(() => setLReceiptLoading(false));
    }
  };

  const handleSaveLog = async (e) => {
    e.preventDefault();
    setLSubmitting(true);
    setLError('');
    try {
      const url = editingLog
        ? `/api/vehicles/services/${editingLog.id}`
        : '/api/vehicles/services';
      const method = editingLog ? 'PUT' : 'POST';
      const payload = {
        vehicle_id: Number(lVehicleId),
        service_name: lServiceName,
        service_date: lServiceDate,
        odometer: lOdometer === '' ? null : Number(lOdometer),
        workshop: lWorkshop,
        cost: lCost === '' ? 0 : Number(lCost),
        notes: lNotes,
      };
      if (!editingLog || lReceiptModified) {
        payload.receipt_image = lReceipt;
      }
      if (!editingLog && lSyncCash) {
        payload.sync_to_transaction = true;
        payload.account_id = lAccountId ? Number(lAccountId) : null;
        payload.category_id = lCategoryId ? Number(lCategoryId) : null;
      }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setLError(json.message || 'Gagal menyimpan riwayat servis.');
        return;
      }
      setLogDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setLSubmitting(false);
    }
  };

  const handleDeleteLog = async (log) => {
    if (!window.confirm(`Hapus riwayat servis '${log.service_name}'?`)) return;
    const res = await fetch(`/api/vehicles/services/${log.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus riwayat servis.' });
      return;
    }
    setFlash({ success: json.message });
    await loadData();
  };

  // --- Handlers: Plan Servis ---
  const openCreatePlan = (preselectVehicleId = '') => {
    if (vehicles.length === 0) {
      setFlash({ error: 'Tambahkan kendaraan (Mobil / Sepeda Motor) terlebih dahulu sebelum membuat plan servis.' });
      openCreateVehicle();
      return;
    }
    const defaultVid =
      preselectVehicleId ||
      (vehicleFilter !== 'all' ? vehicleFilter : String(vehicles[0].id));
    setEditingPlan(null);
    setPError('');
    setPVehicleId(String(defaultVid));
    setPServiceName('');
    setPPlannedDate('');
    setPTargetOdometer('');
    setPBudget('');
    setPPriority('normal');
    setPStatus('planned');
    setPNotes('');
    setPlanDialogOpen(true);
  };

  const openEditPlan = (plan) => {
    setEditingPlan(plan);
    setPError('');
    setPVehicleId(String(plan.vehicle_id));
    setPServiceName(plan.service_name || '');
    setPPlannedDate(plan.planned_date || '');
    setPTargetOdometer(plan.target_odometer !== null ? String(plan.target_odometer) : '');
    setPBudget(String(plan.estimated_budget ?? ''));
    setPPriority(plan.priority || 'normal');
    setPStatus(plan.status || 'planned');
    setPNotes(plan.notes || '');
    setPlanDialogOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setPSubmitting(true);
    setPError('');
    try {
      const url = editingPlan
        ? `/api/vehicles/plans/${editingPlan.id}`
        : '/api/vehicles/plans';
      const method = editingPlan ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicle_id: Number(pVehicleId),
          service_name: pServiceName,
          planned_date: pPlannedDate || null,
          target_odometer: pTargetOdometer === '' ? null : Number(pTargetOdometer),
          estimated_budget: pBudget === '' ? 0 : Number(pBudget),
          priority: pPriority,
          status: pStatus,
          notes: pNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPError(json.message || 'Gagal menyimpan plan servis.');
        return;
      }
      setPlanDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setPSubmitting(false);
    }
  };

  const handleDeletePlan = async (plan) => {
    if (!window.confirm(`Hapus plan servis '${plan.service_name}'?`)) return;
    const res = await fetch(`/api/vehicles/plans/${plan.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus plan servis.' });
      return;
    }
    setFlash({ success: json.message });
    await loadData();
  };

  // --- Handlers: Selesaikan Plan & Catat ke Riwayat ---
  const openCompletePlan = (plan) => {
    setCompletingPlan(plan);
    setCError('');
    setCDate(todayStr);
    setCCost(String(plan.estimated_budget ?? 0));
    setCOdometer(plan.target_odometer !== null ? String(plan.target_odometer) : '');
    setCWorkshop('');
    setCNotes(plan.notes || '');
    setCReceipt(null);
    setCSyncCash(false);
    setCAccountId(getDefaultAccountId());
    setCCategoryId(getDefaultCategoryId());
    setCompleteDialogOpen(true);
  };

  const handleCompletePlan = async (e) => {
    e.preventDefault();
    if (!completingPlan) return;
    setCSubmitting(true);
    setCError('');
    try {
      const res = await fetch(`/api/vehicles/plans/${completingPlan.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complete_and_log: true,
          service_date: cDate,
          actual_cost: cCost === '' ? 0 : Number(cCost),
          odometer: cOdometer === '' ? null : Number(cOdometer),
          workshop: cWorkshop,
          notes: cNotes,
          receipt_image: cReceipt,
          sync_to_transaction: cSyncCash,
          account_id: cSyncCash && cAccountId ? Number(cAccountId) : null,
          category_id: cSyncCash && cCategoryId ? Number(cCategoryId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCError(json.message || 'Gagal menyelesaikan plan servis.');
        return;
      }
      setCompleteDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setCSubmitting(false);
    }
  };

  const openVehicleImagePreview = (v) => {
    if (!v.image_data) return;
    setPreviewTitle(`Foto Kendaraan — ${v.name}`);
    setPreviewSubtitle(
      [v.category === 'car' ? 'Mobil' : 'Sepeda Motor', v.brand, v.plate_number, v.year]
        .filter(Boolean)
        .join(' • ')
    );
    setPreviewImage(v.image_data);
    setPreviewFilename(`kendaraan-${v.id}.jpg`);
    setPreviewFullSize(false);
    setPreviewError('');
    setPreviewLoading(false);
    setPreviewOpen(true);
  };

  const openServiceReceiptPreview = async (log) => {
    setPreviewTitle(`Nota Servis — ${log.service_name}`);
    setPreviewSubtitle(
      `${log.vehicle_name} • ${formatDateID(log.service_date)} • ${formatIDR(log.cost)}`
    );
    setPreviewImage(null);
    setPreviewFilename(`nota-servis-${log.id}.jpg`);
    setPreviewFullSize(false);
    setPreviewError('');
    setPreviewLoading(true);
    setPreviewOpen(true);

    try {
      const res = await fetch(`/api/vehicles/services/${log.id}/receipt`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.receipt_image) {
        setPreviewError('Foto nota servis tidak ditemukan.');
      } else {
        setPreviewImage(json.receipt_image);
      }
    } catch {
      setPreviewError('Gagal memuat foto nota servis.');
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <AppLayout
      title="Transportasi"
      subtitle="Kelola data Mobil & Sepeda Motor, riwayat servis, dan rencana servis lengkap dengan estimasi budget."
      user={user}
      flash={flash}
    >
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* Pengingat Notifikasi HP (Web Push PWA) */}
          <PushNotificationToggle />

          {/* Ringkasan KPI */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Total Kendaraan</CardDescription>
                <Car className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{summary?.totalVehicles ?? 0}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary?.carCount ?? 0} Mobil • {summary?.motorcycleCount ?? 0} Sepeda Motor
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Total Biaya Riwayat Servis</CardDescription>
                <Wrench className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-foreground">
                  {formatIDR(summary?.totalSpent ?? 0)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary?.totalServiceLogs ?? 0} catatan servis tersimpan
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Estimasi Budget Plan Aktif</CardDescription>
                <Wallet className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatIDR(summary?.totalPlannedBudget ?? 0)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary?.activePlansCount ?? 0} rencana servis kedepan
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Plan Servis Terdekat</CardDescription>
                <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              </CardHeader>
              <CardContent>
                {summary?.nextPlan ? (
                  <>
                    <div className="truncate text-base font-bold text-foreground">
                      {summary.nextPlan.service_name}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {summary.nextPlan.vehicle_name}
                      {summary.nextPlan.planned_date
                        ? ` • ${formatDateID(summary.nextPlan.planned_date)}`
                        : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-base font-semibold text-muted-foreground">Belum ada jadwal</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Tambahkan plan servis kedepan Anda
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Filter & Aksi Cepat */}
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={categoryFilter === 'all' ? 'default' : 'outline'}
                  onClick={() => {
                    setCategoryFilter('all');
                    setVehicleFilter('all');
                  }}
                >
                  Semua ({vehicles.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={categoryFilter === 'car' ? 'default' : 'outline'}
                  onClick={() => {
                    setCategoryFilter('car');
                    setVehicleFilter('all');
                  }}
                >
                  <Car className="h-4 w-4" />
                  <span>Mobil ({summary?.carCount ?? 0})</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={categoryFilter === 'motorcycle' ? 'default' : 'outline'}
                  onClick={() => {
                    setCategoryFilter('motorcycle');
                    setVehicleFilter('all');
                  }}
                >
                  <Bike className="h-4 w-4" />
                  <span>Sepeda Motor ({summary?.motorcycleCount ?? 0})</span>
                </Button>

                {vehicles.length > 0 && (
                  <div className="w-full sm:w-52">
                    <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Filter kendaraan" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua Kendaraan</SelectItem>
                        {vehicles
                          .filter((v) => categoryFilter === 'all' || v.category === categoryFilter)
                          .map((v) => (
                            <SelectItem key={v.id} value={String(v.id)}>
                              {v.name} {v.plate_number ? `(${v.plate_number})` : ''}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => openCreatePlan()}
                >
                  <CalendarClock className="h-4 w-4" />
                  <span>Tambah Plan Servis</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Main Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-3 md:w-auto md:inline-grid">
              <TabsTrigger value="vehicles" className="gap-1.5">
                <Car className="h-4 w-4 hidden sm:inline" />
                <span>Kendaraan ({filteredVehicles.length})</span>
              </TabsTrigger>
              <TabsTrigger value="history" className="gap-1.5">
                <ClipboardList className="h-4 w-4 hidden sm:inline" />
                <span>Riwayat Servis ({filteredLogs.length})</span>
              </TabsTrigger>
              <TabsTrigger value="plans" className="gap-1.5">
                <CalendarClock className="h-4 w-4 hidden sm:inline" />
                <span>Plan Servis ({filteredPlans.length})</span>
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: DAFTAR KENDARAAN */}
            <TabsContent value="vehicles" className="space-y-4">
              {filteredVehicles.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <Car className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                      Belum ada kendaraan tercatat
                    </h3>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                      Tambahkan Mobil atau Sepeda Motor Anda untuk mulai mencatat riwayat servis (seperti ganti oli, servis rutin) dan rencana servis kedepan beserta estimasi budget.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <Button onClick={() => openCreateVehicle('car')}>
                        <Car className="h-4 w-4" />
                        <span>Tambah Mobil</span>
                      </Button>
                      <Button variant="outline" onClick={() => openCreateVehicle('motorcycle')}>
                        <Bike className="h-4 w-4" />
                        <span>Tambah Sepeda Motor</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredVehicles.map((v) => {
                    const vLogs = serviceLogs.filter((l) => l.vehicle_id === v.id);
                    const vActivePlans = servicePlans.filter(
                      (p) => p.vehicle_id === v.id && p.status === 'planned'
                    );
                    const totalSpent = vLogs.reduce((s, l) => s + Number(l.cost || 0), 0);
                    const totalBudget = vActivePlans.reduce(
                      (s, p) => s + Number(p.estimated_budget || 0),
                      0
                    );
                    const lastLog = vLogs[0] || null;

                    return (
                      <Card key={v.id} className="flex flex-col justify-between overflow-hidden">
                        {v.image_data && (
                          <button
                            type="button"
                            onClick={() => openVehicleImagePreview(v)}
                            className="group relative flex h-52 w-full items-center justify-center overflow-hidden border-b bg-muted/30 p-2 text-left"
                            title="Klik untuk perbesar foto kendaraan"
                          >
                            <img
                              src={v.image_data}
                              alt={v.name}
                              className="max-h-full max-w-full rounded-md object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                              <ImageIcon className="h-3 w-3" />
                              <span>Lihat Penuh</span>
                            </span>
                          </button>
                        )}
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1.5 min-w-0">
                              <VehicleCategoryBadge category={v.category} />
                              <CardTitle className="truncate text-lg">{v.name}</CardTitle>
                              <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                {v.brand && <span>{v.brand}</span>}
                                {v.year && <span>• {v.year}</span>}
                                {v.plate_number && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">
                                    {v.plate_number}
                                  </span>
                                )}
                              </CardDescription>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => openEditVehicle(v)}
                                title="Edit kendaraan"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                                onClick={() => handleDeleteVehicle(v)}
                                title="Hapus kendaraan"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-3 pt-0">
                          <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-3 text-xs">
                            <div>
                              <span className="text-muted-foreground">Odometer</span>
                              <p className="mt-0.5 font-semibold text-foreground tabular-nums flex items-center gap-1">
                                <Gauge className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                {formatKm(v.current_odometer)}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Total Servis</span>
                              <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                                {formatIDR(totalSpent)}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Riwayat</span>
                              <p className="mt-0.5 font-medium text-foreground">
                                {vLogs.length} kali servis
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Plan Budget</span>
                              <p className="mt-0.5 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                                {formatIDR(totalBudget)} ({vActivePlans.length})
                              </p>
                            </div>
                          </div>

                          {lastLog && (
                            <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
                              Servis terakhir:{' '}
                              <span className="font-medium text-foreground">
                                {lastLog.service_name}
                              </span>{' '}
                              ({formatDateID(lastLog.service_date)})
                            </div>
                          )}

                          {v.notes && (
                            <p className="line-clamp-2 text-xs text-muted-foreground">{v.notes}</p>
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              className="flex-1 h-8 text-xs"
                              onClick={() => openCreateLog(String(v.id))}
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              <span>+ Riwayat</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="flex-1 h-8 text-xs"
                              onClick={() => openCreatePlan(String(v.id))}
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              <span>+ Plan Servis</span>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* TAB 2: RIWAYAT SERVIS */}
            <TabsContent value="history" className="space-y-4">
              <Card>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">Riwayat Servis Kendaraan</CardTitle>
                    <CardDescription>
                      Catatan servis yang pernah dilakukan (total tampil:{' '}
                      <strong className="text-foreground tabular-nums">
                        {formatIDR(filteredLogsTotal)}
                      </strong>
                      ).
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openCreateLog()}>
                    <Plus className="h-4 w-4" />
                    <span>Catat Servis Baru</span>
                  </Button>
                </CardHeader>
                <CardContent>
                  {filteredLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                      Belum ada riwayat servis yang tercatat pada filter ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <VehicleCategoryBadge category={log.vehicle_category} />
                              <span className="text-xs font-semibold text-foreground">
                                {log.vehicle_name}
                                {log.vehicle_plate ? ` (${log.vehicle_plate})` : ''}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                • {formatDateID(log.service_date)}
                              </span>
                              {log.transaction_id && (
                                <Badge variant="success" className="text-[10px]">
                                  Tercatat di Arus Kas
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm font-bold text-foreground">{log.service_name}</p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              {log.odometer !== null && (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Gauge className="h-3.5 w-3.5" />
                                  {formatKm(log.odometer)}
                                </span>
                              )}
                              {log.workshop && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {log.workshop}
                                </span>
                              )}
                            </div>
                            {log.notes && (
                              <p className="text-xs text-muted-foreground">{log.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0 border-t pt-2.5 sm:border-t-0 sm:pt-0">
                            <div className="text-left sm:text-right">
                              <span className="block text-[11px] text-muted-foreground">Biaya</span>
                              <span className="text-sm font-bold text-foreground tabular-nums">
                                {formatIDR(log.cost)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              {log.has_receipt && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-8 gap-1 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                                  onClick={() => openServiceReceiptPreview(log)}
                                  title="Lihat foto nota servis"
                                >
                                  <Receipt className="h-3.5 w-3.5" />
                                  <span>Nota</span>
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => openEditLog(log)}
                                title="Edit riwayat servis"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                                onClick={() => handleDeleteLog(log)}
                                title="Hapus riwayat servis"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 3: PLAN SERVIS & ESTIMASI BUDGET */}
            <TabsContent value="plans" className="space-y-4">
              <Card>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">
                      Plan Servis Kedepan & Estimasi Budget
                    </CardTitle>
                    <CardDescription>
                      Total estimasi budget rencana aktif pada filter ini:{' '}
                      <strong className="text-amber-600 dark:text-amber-400 tabular-nums">
                        {formatIDR(filteredActiveBudget)}
                      </strong>
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openCreatePlan()}>
                    <Plus className="h-4 w-4" />
                    <span>Tambah Plan Servis</span>
                  </Button>
                </CardHeader>
                <CardContent>
                  {filteredPlans.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                      Belum ada rencana servis kedepan. Klik <strong>Tambah Plan Servis</strong> untuk membuat estimasi budget servis berikutnya.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredPlans.map((plan) => {
                        const priorityMeta = PRIORITY_META[plan.priority] || PRIORITY_META.normal;
                        const statusMeta = STATUS_META[plan.status] || STATUS_META.planned;
                        const isPlanned = plan.status === 'planned';

                        return (
                          <div
                            key={plan.id}
                            className={cn(
                              'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
                              isPlanned
                                ? 'bg-card'
                                : 'bg-muted/40 opacity-80'
                            )}
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <VehicleCategoryBadge category={plan.vehicle_category} />
                                <span className="text-xs font-semibold text-foreground">
                                  {plan.vehicle_name}
                                  {plan.vehicle_plate ? ` (${plan.vehicle_plate})` : ''}
                                </span>
                                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
                              </div>

                              <p className="text-sm font-bold text-foreground">
                                {plan.service_name}
                              </p>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                {plan.planned_date && (
                                  <span className="inline-flex items-center gap-1">
                                    <CalendarClock className="h-3.5 w-3.5" />
                                    Target: {formatDateID(plan.planned_date)}
                                  </span>
                                )}
                                {plan.target_odometer !== null && (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
                                    <Gauge className="h-3.5 w-3.5" />
                                    Target: {formatKm(plan.target_odometer)}
                                  </span>
                                )}
                              </div>

                              {plan.notes && (
                                <p className="text-xs text-muted-foreground">{plan.notes}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end shrink-0 border-t pt-2.5 sm:border-t-0 sm:pt-0">
                              <div className="text-left sm:text-right">
                                <span className="block text-[11px] text-muted-foreground">
                                  Estimasi Budget
                                </span>
                                <span className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                                  {formatIDR(plan.estimated_budget)}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isPlanned && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                                    onClick={() => openCompletePlan(plan)}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Selesai & Catat</span>
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  onClick={() => openEditPlan(plan)}
                                  title="Edit plan servis"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                                  onClick={() => handleDeletePlan(plan)}
                                  title="Hapus plan servis"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* DIALOG 1: TAMBAH / EDIT KENDARAAN */}
      <Dialog open={vehicleDialogOpen} onOpenChange={setVehicleDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingVehicle ? 'Edit Data Kendaraan' : 'Tambah Kendaraan Baru'}
            </DialogTitle>
            <DialogDescription>
              Pilih kategori Mobil atau Sepeda Motor dan lengkapi detail kendaraan Anda.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveVehicle} className="space-y-4">
            {vError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {vError}
              </div>
            )}

            <div className="space-y-2">
              <Label>Kategori Kendaraan</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVCategory('car')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-all',
                    vCategory === 'car'
                      ? 'border-sky-500 bg-sky-50 text-sky-700 ring-1 ring-sky-500 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted'
                  )}
                >
                  <Car className="h-4 w-4" />
                  <span>Mobil</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVCategory('motorcycle')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-all',
                    vCategory === 'motorcycle'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted'
                  )}
                >
                  <Bike className="h-4 w-4" />
                  <span>Sepeda Motor</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="v-name">Nama / Model Kendaraan *</Label>
                <Input
                  id="v-name"
                  placeholder={vCategory === 'car' ? 'Contoh: Avanza 1.5 G' : 'Contoh: Vario 160 ABS'}
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="v-brand">Merk (Opsional)</Label>
                <Input
                  id="v-brand"
                  placeholder={vCategory === 'car' ? 'Toyota, Honda, dll.' : 'Honda, Yamaha, dll.'}
                  value={vBrand}
                  onChange={(e) => setVBrand(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="v-plate">Plat Nomor</Label>
                <Input
                  id="v-plate"
                  placeholder="B 1234 ABC"
                  value={vPlate}
                  onChange={(e) => setVPlate(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="v-year">Tahun</Label>
                <Input
                  id="v-year"
                  type="number"
                  min="1950"
                  max="2100"
                  placeholder="2023"
                  value={vYear}
                  onChange={(e) => setVYear(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="v-odo">Odometer (KM)</Label>
                <Input
                  id="v-odo"
                  type="number"
                  min="0"
                  placeholder="15000"
                  value={vOdometer}
                  onChange={(e) => setVOdometer(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="v-notes">Catatan Tambahan (Opsional)</Label>
              <Input
                id="v-notes"
                placeholder="Misal: Pakai oli MPX2 10W-30 / servis rutin tiap 2.500 km"
                value={vNotes}
                onChange={(e) => setVNotes(e.target.value)}
              />
            </div>

            <ImageUploadField
              label="Foto Kendaraan (Opsional)"
              helperText="Upload foto Mobil atau Sepeda Motor dari galeri / kamera"
              value={vImage}
              onChange={(dataUrl) => {
                setVImage(dataUrl);
                setVImageModified(true);
              }}
              onError={setVError}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setVehicleDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={vSubmitting}>
                {vSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingVehicle ? 'Simpan Perubahan' : 'Simpan Kendaraan'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: TAMBAH / EDIT RIWAYAT SERVIS */}
      <Dialog open={logDialogOpen} onOpenChange={setLogDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingLog ? 'Edit Riwayat Servis' : 'Catat Riwayat Servis'}
            </DialogTitle>
            <DialogDescription>
              Catat servis yang sudah dilakukan agar histori perawatan kendaraan tercatat rapi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveLog} className="space-y-4">
            {lError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {lError}
              </div>
            )}

            <div className="space-y-2">
              <Label>Kendaraan *</Label>
              <Select value={lVehicleId} onValueChange={setLVehicleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kendaraan" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      [{v.category === 'car' ? 'Mobil' : 'Motor'}] {v.name}
                      {v.plate_number ? ` (${v.plate_number})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="l-name">Jenis / Nama Servis *</Label>
              <Input
                id="l-name"
                placeholder="Contoh: Ganti Oli Mesin & Filter Oli"
                value={lServiceName}
                onChange={(e) => setLServiceName(e.target.value)}
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SERVICE_PRESETS.slice(0, 8).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLServiceName(preset)}
                    className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="l-date">Tanggal Servis *</Label>
                <Input
                  id="l-date"
                  type="date"
                  value={lServiceDate}
                  onChange={(e) => setLServiceDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="l-cost">Biaya Servis (Rp)</Label>
                <Input
                  id="l-cost"
                  type="number"
                  min="0"
                  placeholder="150000"
                  value={lCost}
                  onChange={(e) => setLCost(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="l-odo">Odometer Saat Servis (KM)</Label>
                <Input
                  id="l-odo"
                  type="number"
                  min="0"
                  placeholder="16500"
                  value={lOdometer}
                  onChange={(e) => setLOdometer(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="l-workshop">Nama Bengkel (Opsional)</Label>
                <Input
                  id="l-workshop"
                  placeholder="AHASS / Auto2000 / Bengkel Langganan"
                  value={lWorkshop}
                  onChange={(e) => setLWorkshop(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="l-notes">Catatan / Detail Suku Cadang (Opsional)</Label>
              <Input
                id="l-notes"
                placeholder="Misal: Ganti oli Shell AX7 + bersihkan CVT"
                value={lNotes}
                onChange={(e) => setLNotes(e.target.value)}
              />
            </div>

            <ImageUploadField
              label="Foto Nota / Bukti Servis (Opsional)"
              helperText="Upload nota bengkel dari galeri atau foto langsung dengan kamera"
              value={lReceipt}
              loading={lReceiptLoading}
              onChange={(dataUrl) => {
                setLReceipt(dataUrl);
                setLReceiptModified(true);
              }}
              onError={setLError}
            />

            {!editingLog && (
              <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-600"
                    checked={lSyncCash}
                    onChange={(e) => setLSyncCash(e.target.checked)}
                    disabled={accounts.length === 0}
                  />
                  <div className="space-y-0.5">
                    <span className="block text-xs font-semibold text-foreground">
                      Potong saldo rekening otomatis (catat ke Arus Kas)
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {accounts.length === 0
                        ? 'Tambahkan rekening aktif terlebih dahulu di menu Saldo & Rekening.'
                        : 'Biaya servis dan foto nota otomatis masuk ke Catat Keluar Masuk tanpa input 2 kali.'}
                    </span>
                  </div>
                </label>

                {lSyncCash && accounts.length > 0 && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Rekening Sumber *</Label>
                      <Select value={lAccountId} onValueChange={setLAccountId}>
                        <SelectTrigger className="h-9 bg-background">
                          <SelectValue placeholder="Pilih rekening" />
                        </SelectTrigger>
                        <SelectContent>
                          {accounts.map((acc) => (
                            <SelectItem key={acc.id} value={String(acc.id)}>
                              {acc.name} ({formatIDR(acc.balance)})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Kategori Pengeluaran</Label>
                      <Select value={lCategoryId} onValueChange={setLCategoryId}>
                        <SelectTrigger className="h-9 bg-background">
                          <SelectValue placeholder="Pilih kategori" />
                        </SelectTrigger>
                        <SelectContent>
                          {expenseCategories.map((cat) => (
                            <SelectItem key={cat.id} value={String(cat.id)}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLogDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={lSubmitting}>
                {lSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingLog ? 'Simpan Perubahan' : 'Simpan Riwayat'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 3: TAMBAH / EDIT PLAN SERVIS */}
      <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPlan ? 'Edit Plan Servis Kedepan' : 'Tambah Plan Servis Kedepan'}
            </DialogTitle>
            <DialogDescription>
              Rencanakan jadwal servis berikutnya lengkap dengan estimasi budgetnya.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePlan} className="space-y-4">
            {pError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {pError}
              </div>
            )}

            <div className="space-y-2">
              <Label>Kendaraan *</Label>
              <Select value={pVehicleId} onValueChange={setPVehicleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kendaraan" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      [{v.category === 'car' ? 'Mobil' : 'Motor'}] {v.name}
                      {v.plate_number ? ` (${v.plate_number})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="p-name">Rencana Servis *</Label>
              <Input
                id="p-name"
                placeholder="Contoh: Ganti Ban Belakang & Kampas Rem"
                value={pServiceName}
                onChange={(e) => setPServiceName(e.target.value)}
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SERVICE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPServiceName(preset)}
                    className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="p-budget">Estimasi Budget (Rp) *</Label>
                <Input
                  id="p-budget"
                  type="number"
                  min="0"
                  placeholder="500000"
                  value={pBudget}
                  onChange={(e) => setPBudget(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-date">Target Tanggal (Opsional)</Label>
                <Input
                  id="p-date"
                  type="date"
                  value={pPlannedDate}
                  onChange={(e) => setPPlannedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="p-odo">Target KM</Label>
                <Input
                  id="p-odo"
                  type="number"
                  min="0"
                  placeholder="20000"
                  value={pTargetOdometer}
                  onChange={(e) => setPTargetOdometer(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Prioritas</Label>
                <Select value={pPriority} onValueChange={setPPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">Tinggi</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="low">Rendah</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={pStatus} onValueChange={setPStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planned">Direncanakan</SelectItem>
                    <SelectItem value="completed">Selesai</SelectItem>
                    <SelectItem value="cancelled">Dibatalkan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="p-notes">Catatan Rencana (Opsional)</Label>
              <Input
                id="p-notes"
                placeholder="Misal: Sekalian cek rem depan & ganti air radiator"
                value={pNotes}
                onChange={(e) => setPNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPlanDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={pSubmitting}>
                {pSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingPlan ? 'Simpan Perubahan' : 'Simpan Plan Servis'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 4: SELESAIKAN PLAN & CATAT KE RIWAYAT */}
      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tandai Servis Selesai</DialogTitle>
            <DialogDescription>
              Plan <strong>{completingPlan?.service_name}</strong> ({completingPlan?.vehicle_name}) akan ditandai selesai dan otomatis masuk ke Riwayat Servis.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCompletePlan} className="space-y-4">
            {cError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {cError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="c-date">Tanggal Pelaksanaan *</Label>
                <Input
                  id="c-date"
                  type="date"
                  value={cDate}
                  onChange={(e) => setCDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-cost">Biaya Aktual (Rp) *</Label>
                <Input
                  id="c-cost"
                  type="number"
                  min="0"
                  value={cCost}
                  onChange={(e) => setCCost(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="c-odo">Odometer Saat Servis (KM)</Label>
                <Input
                  id="c-odo"
                  type="number"
                  min="0"
                  placeholder="20150"
                  value={cOdometer}
                  onChange={(e) => setCOdometer(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-workshop">Bengkel (Opsional)</Label>
                <Input
                  id="c-workshop"
                  placeholder="Nama bengkel"
                  value={cWorkshop}
                  onChange={(e) => setCWorkshop(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="c-notes">Catatan (Opsional)</Label>
              <Input
                id="c-notes"
                placeholder="Catatan realisasi servis"
                value={cNotes}
                onChange={(e) => setCNotes(e.target.value)}
              />
            </div>

            <ImageUploadField
              label="Foto Nota Servis (Opsional)"
              helperText="Lampirkan foto nota bengkel jika ada"
              value={cReceipt}
              onChange={setCReceipt}
              onError={setCError}
            />

            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-600"
                  checked={cSyncCash}
                  onChange={(e) => setCSyncCash(e.target.checked)}
                  disabled={accounts.length === 0}
                />
                <div className="space-y-0.5">
                  <span className="block text-xs font-semibold text-foreground">
                    Potong saldo rekening otomatis (catat ke Arus Kas)
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {accounts.length === 0
                      ? 'Tambahkan rekening aktif terlebih dahulu di menu Saldo & Rekening.'
                      : 'Biaya aktual dan foto nota otomatis masuk ke Catat Keluar Masuk.'}
                  </span>
                </div>
              </label>

              {cSyncCash && accounts.length > 0 && (
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Rekening Sumber *</Label>
                    <Select value={cAccountId} onValueChange={setCAccountId}>
                      <SelectTrigger className="h-9 bg-background">
                        <SelectValue placeholder="Pilih rekening" />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map((acc) => (
                          <SelectItem key={acc.id} value={String(acc.id)}>
                            {acc.name} ({formatIDR(acc.balance)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Kategori Pengeluaran</Label>
                    <Select value={cCategoryId} onValueChange={setCCategoryId}>
                      <SelectTrigger className="h-9 bg-background">
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {expenseCategories.map((cat) => (
                          <SelectItem key={cat.id} value={String(cat.id)}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompleteDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={cSubmitting}>
                {cSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Konfirmasi & Catat Riwayat</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 5: PRATINJAU FOTO KENDARAAN / NOTA SERVIS */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[94vh] flex flex-col p-4 sm:p-6">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{previewTitle || 'Pratinjau Foto'}</span>
            </DialogTitle>
            {previewSubtitle && <DialogDescription>{previewSubtitle}</DialogDescription>}
          </DialogHeader>

          <div className="flex-1 min-h-[260px] overflow-auto rounded-xl border bg-muted/40 p-2 sm:p-3">
            {previewLoading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
              </div>
            ) : previewError ? (
              <div className="flex h-64 items-center justify-center">
                <p className="text-sm text-rose-600 dark:text-rose-400">{previewError}</p>
              </div>
            ) : previewImage ? (
              <div className="flex min-h-full w-full items-center justify-center">
                <img
                  src={previewImage}
                  alt={previewTitle || 'Pratinjau foto'}
                  className={cn(
                    'rounded-lg object-contain shadow-sm',
                    previewFullSize
                      ? 'w-full h-auto max-w-none'
                      : 'max-h-[75vh] max-w-full w-auto h-auto'
                  )}
                />
              </div>
            ) : null}
          </div>

          <DialogFooter className="shrink-0 gap-2 sm:gap-2">
            {previewImage && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewFullSize((prev) => !prev)}
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>{previewFullSize ? 'Sesuaikan Layar' : 'Perbesar Penuh'}</span>
                </Button>
                <Button variant="outline" asChild>
                  <a href={previewImage} download={previewFilename}>
                    <Download className="h-4 w-4" />
                    <span>Unduh Foto</span>
                  </a>
                </Button>
              </>
            )}
            <Button type="button" onClick={() => setPreviewOpen(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

export default function VehiclesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </div>
      }
    >
      <VehiclesPageContent />
    </Suspense>
  );
}
