import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Tractor, 
  Milk, 
  DollarSign, 
  HeartPulse, 
  Calendar, 
  AlertTriangle, 
  TrendingUp, 
  Award, 
  Users, 
  Droplets, 
  Syringe, 
  Wheat, 
  Sparkles, 
  FileSpreadsheet, 
  LayoutGrid, 
  ChevronRight, 
  Download, 
  CheckCircle2, 
  Clock, 
  Baby, 
  ShieldAlert,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Cow, LivestockEntry, Sale, FarmSettings, VetRecord, InseminationRecord, CowMilkRecord, CowFeedRecord, CalfRecord } from '../types';
import { format, isSameMonth, subMonths, isSameDay, parseISO } from 'date-fns';
import { exportToCSV, exportToPDF } from '../lib/export';
import HeifersManager from './HeifersManager';

interface Props {
  livestock: LivestockEntry[];
  cows: Cow[];
  sales: Sale[];
  settings: FarmSettings | null;
}

export default function CeoProductionDashboard({ livestock, cows, sales, settings }: Props) {
  const { profile } = useAuth();
  const [viewMode, setViewMode] = useState<'at-a-glance' | 'daily' | 'monthly' | 'heifers'>('at-a-glance');
  const [atAGlanceScope, setAtAGlanceScope] = useState<'daily' | 'monthly'>('monthly');
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'yyyy-MM'));
  
  // Real-time detailed logs state
  const [allMilkRecords, setAllMilkRecords] = useState<CowMilkRecord[]>([]);
  const [allFeedRecords, setAllFeedRecords] = useState<CowFeedRecord[]>([]);
  const [allInsemRecords, setAllInsemRecords] = useState<InseminationRecord[]>([]);
  const [allVetRecords, setAllVetRecords] = useState<VetRecord[]>([]);
  const [allCalfMilkRecords, setAllCalfMilkRecords] = useState<any[]>([]);
  const [allCalfRecords, setAllCalfRecords] = useState<CalfRecord[]>([]);

  useEffect(() => {
    const unsubMilk = onSnapshot(collection(db, 'cow_milk_records'), (snap) => {
      setAllMilkRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as CowMilkRecord)));
    }, err => console.error('Milk sub error:', err));

    const unsubFeed = onSnapshot(collection(db, 'cow_feed_records'), (snap) => {
      setAllFeedRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as CowFeedRecord)));
    }, err => console.error('Feed sub error:', err));

    const unsubInsem = onSnapshot(collection(db, 'insemination_records'), (snap) => {
      setAllInsemRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as InseminationRecord)));
    }, err => console.error('Insem sub error:', err));

    const unsubVet = onSnapshot(collection(db, 'vet_records'), (snap) => {
      setAllVetRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as VetRecord)));
    }, err => console.error('Vet sub error:', err));

    const unsubCalfMilk = onSnapshot(collection(db, 'calf_milk_records'), (snap) => {
      setAllCalfMilkRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
    }, err => console.error('Calf Milk sub error:', err));

    const unsubCalf = onSnapshot(collection(db, 'calf_records'), (snap) => {
      setAllCalfRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as CalfRecord)));
    }, err => console.error('Calf sub error:', err));

    return () => {
      unsubMilk();
      unsubFeed();
      unsubInsem();
      unsubVet();
      unsubCalfMilk();
      unsubCalf();
    };
  }, []);

  const milkRate = settings?.milkPricePerLitre || 50;

  // Filter helpers
  const targetDayStr = selectedDate || format(new Date(), 'yyyy-MM-dd');
  const targetMonthStr = selectedMonth || format(new Date(), 'yyyy-MM');

  const isDayMatch = (dateStr?: string) => {
    if (!dateStr) return false;
    return dateStr.startsWith(targetDayStr);
  };

  const isMonthMatch = (dateStr?: string) => {
    if (!dateStr) return false;
    return dateStr.startsWith(targetMonthStr);
  };

  // Determine active filter based on viewMode or atAGlanceScope
  const isCurrentFilterDay = viewMode === 'daily' || (viewMode === 'at-a-glance' && atAGlanceScope === 'daily');
  const activeDateMatch = isCurrentFilterDay ? isDayMatch : isMonthMatch;

  // 1. HERD INVENTORY METRICS
  const activeCows = cows.filter(c => c.status === 'active');
  const deceasedCows = cows.filter(c => c.status === 'deceased');
  const soldCows = cows.filter(c => c.status === 'sold');
  
  // Identify milking cows (cows that have milk records in selected scope)
  const activeMilkRecords = allMilkRecords.filter(m => activeDateMatch(m.date));
  const milkingCowIds = new Set(activeMilkRecords.map(m => m.cowId));
  const activeMilkingCount = activeCows.filter(c => milkingCowIds.has(c.id)).length;
  const dryCowsCount = Math.max(0, activeCows.length - activeMilkingCount);

  // 2. MILK PRODUCTION & UTILIZATION AGGREGATION
  const totalMilkVolume = activeMilkRecords.reduce((acc, m) => acc + (m.volume || 0), 0) || 
    livestock.filter(l => activeDateMatch(l.date)).reduce((acc, l) => acc + (l.milkVolume || 0), 0);

  const activeSales = sales.filter(s => activeDateMatch(s.date));

  const calfMilkFromSales = activeSales.filter(s => s.productType === 'Used Calf Milk').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const calfMilkFromDirectLogs = allCalfMilkRecords.filter(c => activeDateMatch(c.date)).reduce((acc, c) => acc + Number(c.volume || 0), 0);
  const totalCalfMilkUsed = calfMilkFromSales + calfMilkFromDirectLogs;

  const staffMilkUsed = activeSales.filter(s => s.productType === 'Milk (Staff)').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const householdMilkUsed = activeSales.filter(s => s.productType === 'Milk (Household)').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const spilledMilkUsed = activeSales.filter(s => s.productType === 'Milk (Spillage/Wastage)').reduce((acc, s) => acc + (s.quantity || 0), 0);

  const commercialMilkSold = activeSales.filter(s => s.productType === 'Milk').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const commercialRevenue = activeSales.filter(s => s.productType === 'Milk').reduce((acc, s) => acc + (s.totalPrice || 0), 0);

  const totalCalculatedYieldValue = totalMilkVolume * milkRate;

  // 3. BREEDING & REPRODUCTION
  const periodInseminations = allInsemRecords.filter(i => activeDateMatch(i.dateServed));

  // 4. VET & HEALTH LOGS
  const periodVetCases = allVetRecords.filter(v => activeDateMatch(v.date));

  // 5. FEED CONSUMPTION
  const activeFeedRecords = allFeedRecords.filter(f => activeDateMatch(f.date));
  const totalFeedQty = activeFeedRecords.reduce((acc, f) => acc + (f.quantity || 0), 0) ||
    livestock.filter(l => activeDateMatch(l.date)).reduce((acc, l) => acc + (l.feedConsumed || 0), 0);

  const avgFeedMilkRatio = totalMilkVolume > 0 ? (totalFeedQty / totalMilkVolume).toFixed(2) : (totalFeedQty > 0 ? 'N/A' : '0.00');

  // Export Inventory Table to CSV
  const handleExportLedger = () => {
    const isDailyExport = viewMode === 'daily' || (viewMode === 'at-a-glance' && atAGlanceScope === 'daily');
    const filterFn = isDailyExport ? isDayMatch : isMonthMatch;
    const periodLabel = isDailyExport ? targetDayStr : targetMonthStr;

    const rows = cows.map(cow => {
      const cowMilk = allMilkRecords.filter(m => m.cowId === cow.id && filterFn(m.date)).reduce((acc, m) => acc + (m.volume || 0), 0);
      const cowFeed = allFeedRecords.filter(f => f.cowId === cow.id && filterFn(f.date)).reduce((acc, f) => acc + (f.quantity || 0), 0);
      const cowFCR = cowMilk > 0 ? (cowFeed / cowMilk).toFixed(2) : (cowFeed > 0 ? 'N/A' : '0.00');
      const cowInsem = allInsemRecords.find(i => i.cowId === cow.id && filterFn(i.dateServed));
      const cowVet = allVetRecords.find(v => v.cowId === cow.id && filterFn(v.date));

      return {
        'Animal Tag / Name': `${cow.tagNumber ? `[${cow.tagNumber}] ` : ''}${cow.name}`,
        'Breed': cow.breed || 'Standard',
        'Status': cow.status.toUpperCase(),
        [`Milk Produced (${isDailyExport ? 'Daily L' : 'Monthly L'})`]: cowMilk,
        'Estimated Value (Ksh)': (cowMilk * milkRate).toFixed(2),
        [`Feed Consumed (${isDailyExport ? 'Daily kg' : 'Monthly kg'})`]: cowFeed,
        'Feed to Milk Ratio (kg/L)': cowFCR,
        'Insemination / Heat Date': cowInsem?.dateInHeat || cowInsem?.dateServed || 'N/A',
        'Breeding Mode': cowInsem?.mode || 'N/A',
        'Diagnosis / Health': cowVet?.diagnosis || 'Healthy',
        'Manager Remarks': cow.notes || 'Normal'
      };
    });

    exportToCSV(rows, `Herd_Inventory_Report_${isDailyExport ? 'Daily' : 'Monthly'}_${periodLabel}`);
  };

  return (
    <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl font-bold">
              <Tractor size={20} />
            </span>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight font-serif italic">
              Executive Herd Inventory & Production Digest
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Real-time operational summary aggregated directly from Farm Manager logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Toggle Tabs */}
          <div className="flex p-1 bg-gray-100 rounded-2xl">
            <button
              onClick={() => setViewMode('at-a-glance')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'at-a-glance' 
                  ? 'bg-white text-gray-900 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <LayoutGrid size={14} /> At-a-Glance
            </button>
            <button
              onClick={() => setViewMode('daily')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'daily' 
                  ? 'bg-white text-gray-900 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Clock size={14} /> Daily View
            </button>
            <button
              onClick={() => setViewMode('monthly')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'monthly' 
                  ? 'bg-white text-gray-900 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <FileSpreadsheet size={14} /> Monthly View
            </button>
            <button
              onClick={() => setViewMode('heifers')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'heifers' 
                  ? 'bg-white text-gray-900 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Award size={14} /> Replacement Heifers
            </button>
          </div>

          {/* Date or Month Picker Depending on View */}
          {viewMode === 'daily' && (
            <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
              <Calendar size={16} className="text-gray-400 ml-2" />
              <input 
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-bold text-gray-700 outline-none pr-2"
              />
            </div>
          )}

          {viewMode === 'monthly' && (
            <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
              <Calendar size={16} className="text-gray-400 ml-2" />
              <input 
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-transparent text-xs font-bold text-gray-700 outline-none pr-2"
              />
            </div>
          )}

          {viewMode === 'at-a-glance' && (
            <div className="flex items-center gap-2">
              <div className="flex p-0.5 bg-gray-100 rounded-xl">
                <button
                  onClick={() => setAtAGlanceScope('daily')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                    atAGlanceScope === 'daily' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Daily
                </button>
                <button
                  onClick={() => setAtAGlanceScope('monthly')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                    atAGlanceScope === 'monthly' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  Monthly
                </button>
              </div>

              {atAGlanceScope === 'daily' ? (
                <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
                  <Calendar size={14} className="text-gray-400 ml-1" />
                  <input 
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-xs font-bold text-gray-700 outline-none pr-1"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-2xl border border-gray-200">
                  <Calendar size={14} className="text-gray-400 ml-1" />
                  <input 
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-transparent text-xs font-bold text-gray-700 outline-none pr-1"
                  />
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleExportLedger}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* AT-A-GLANCE VIEW MODE */}
      {viewMode === 'at-a-glance' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between bg-emerald-50/60 p-3 rounded-2xl border border-emerald-100">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Overview Horizon: {atAGlanceScope === 'daily' ? `Day of ${format(parseISO(targetDayStr), 'PPP')}` : `Month of ${format(new Date(`${targetMonthStr}-01`), 'MMMM yyyy')}`}
            </span>
            <span className="text-xs font-mono text-emerald-800 font-bold">Milk Price: Ksh {milkRate}/L</span>
          </div>

          {/* Top KPI Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Active Herd Card */}
            <div className="p-5 bg-gradient-to-br from-emerald-50 to-emerald-100/40 border border-emerald-100 rounded-2xl relative overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-800">Total Herd Size</p>
                  <h3 className="text-2xl font-black text-emerald-950 font-mono mt-1">{cows.length} Animals</h3>
                </div>
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-md">
                  <Tractor size={18} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-emerald-200/60 flex items-center justify-between text-[11px] font-medium text-emerald-900">
                <span>Active Milking: <strong>{activeMilkingCount}</strong></span>
                <span>Dry / Off: <strong>{dryCowsCount}</strong></span>
              </div>
            </div>

            {/* Milk Production & Rate Card */}
            <div className="p-5 bg-gradient-to-br from-blue-50 to-blue-100/40 border border-blue-100 rounded-2xl relative overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-blue-800">{atAGlanceScope === 'daily' ? 'Daily' : 'Monthly'} Gross Milk</p>
                  <h3 className="text-2xl font-black text-blue-950 font-mono mt-1">{totalMilkVolume.toFixed(1)} L</h3>
                </div>
                <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-md">
                  <Droplets size={18} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-blue-200/60 flex items-center justify-between text-[11px] font-medium text-blue-900">
                <span>Value (@ Ksh {milkRate}/L):</span>
                <span className="font-bold font-mono">Ksh {totalCalculatedYieldValue.toLocaleString()}</span>
              </div>
            </div>

            {/* Commercial Sales Card */}
            <div className="p-5 bg-gradient-to-br from-indigo-50 to-indigo-100/40 border border-indigo-100 rounded-2xl relative overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-800">Commercial Sales</p>
                  <h3 className="text-2xl font-black text-indigo-950 font-mono mt-1">Ksh {commercialRevenue.toLocaleString()}</h3>
                </div>
                <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-md">
                  <DollarSign size={18} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-indigo-200/60 flex items-center justify-between text-[11px] font-medium text-indigo-900">
                <span>Volume Sold:</span>
                <span className="font-bold font-mono">{commercialMilkSold.toFixed(1)} L</span>
              </div>
            </div>

            {/* Total Feed Consumption Card */}
            <div className="p-5 bg-gradient-to-br from-amber-50 to-amber-100/40 border border-amber-100 rounded-2xl relative overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-800">Feed Consumed</p>
                  <h3 className="text-2xl font-black text-amber-950 font-mono mt-1">{totalFeedQty.toFixed(1)} kg</h3>
                </div>
                <div className="p-2.5 bg-amber-600 text-white rounded-xl shadow-md">
                  <Wheat size={18} />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-amber-200/60 flex items-center justify-between text-[11px] font-medium text-amber-900">
                <span>Feed-to-Milk Ratio:</span>
                <span className="font-bold font-mono">{avgFeedMilkRatio} {avgFeedMilkRatio !== 'N/A' ? 'kg/L' : ''}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Milk Utilization Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-6 bg-gray-50 border border-gray-100 rounded-3xl space-y-4">
              <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                <div className="flex items-center gap-2">
                  <Milk className="text-blue-600" size={18} />
                  <h3 className="font-bold text-gray-900 text-sm">Milk Production & Utilization Distribution ({atAGlanceScope.toUpperCase()})</h3>
                </div>
                <span className="text-xs font-mono text-gray-500">Gross: {totalMilkVolume.toFixed(1)} L</span>
              </div>

              <div className="space-y-3">
                {/* Commercial Sales */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-600" /> Commercial Sales</span>
                    <span className="font-mono font-bold">{commercialMilkSold.toFixed(1)} L ({totalMilkVolume > 0 ? ((commercialMilkSold / totalMilkVolume) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${totalMilkVolume > 0 ? Math.min(100, (commercialMilkSold / totalMilkVolume) * 100) : 0}%` }}></div>
                  </div>
                </div>

                {/* Calf Feeding */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5"><Baby size={12} className="text-orange-600" /> Calf Feeding (Internal)</span>
                    <span className="font-mono font-bold">{totalCalfMilkUsed.toFixed(1)} L ({totalMilkVolume > 0 ? ((totalCalfMilkUsed / totalMilkVolume) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-orange-500 h-full rounded-full transition-all" style={{ width: `${totalMilkVolume > 0 ? Math.min(100, (totalCalfMilkUsed / totalMilkVolume) * 100) : 0}%` }}></div>
                  </div>
                </div>

                {/* Staff Allowance */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5"><Users size={12} className="text-teal-600" /> Staff Rations</span>
                    <span className="font-mono font-bold">{staffMilkUsed.toFixed(1)} L ({totalMilkVolume > 0 ? ((staffMilkUsed / totalMilkVolume) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-teal-500 h-full rounded-full transition-all" style={{ width: `${totalMilkVolume > 0 ? Math.min(100, (staffMilkUsed / totalMilkVolume) * 100) : 0}%` }}></div>
                  </div>
                </div>

                {/* Household Drawings */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5"><Droplets size={12} className="text-purple-600" /> Household Drawings</span>
                    <span className="font-mono font-bold">{householdMilkUsed.toFixed(1)} L ({totalMilkVolume > 0 ? ((householdMilkUsed / totalMilkVolume) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-purple-500 h-full rounded-full transition-all" style={{ width: `${totalMilkVolume > 0 ? Math.min(100, (householdMilkUsed / totalMilkVolume) * 100) : 0}%` }}></div>
                  </div>
                </div>

                {/* Spillage */}
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span className="flex items-center gap-1.5"><AlertTriangle size={12} className="text-rose-600" /> Spillage & Handling Loss</span>
                    <span className="font-mono font-bold text-rose-600">{spilledMilkUsed.toFixed(1)} L ({totalMilkVolume > 0 ? ((spilledMilkUsed / totalMilkVolume) * 100).toFixed(1) : 0}%)</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-rose-500 h-full rounded-full transition-all" style={{ width: `${totalMilkVolume > 0 ? Math.min(100, (spilledMilkUsed / totalMilkVolume) * 100) : 0}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Health & Medical Status Panel */}
            <div className="p-6 bg-rose-50/50 border border-rose-100 rounded-3xl space-y-4">
              <div className="flex items-center justify-between border-b border-rose-200/60 pb-3">
                <div className="flex items-center gap-2 text-rose-900">
                  <HeartPulse size={18} className="text-rose-600" />
                  <h3 className="font-bold text-sm">Health & Vet Monitor</h3>
                </div>
                <span className="px-2 py-0.5 bg-rose-200 text-rose-800 text-[10px] font-bold rounded-full">{periodVetCases.length} Cases</span>
              </div>

              {periodVetCases.length === 0 ? (
                <div className="py-8 text-center text-xs text-rose-700/70 font-medium">
                  <CheckCircle2 size={24} className="mx-auto mb-2 text-rose-500" />
                  No veterinary interventions recorded for this period. Herd is healthy!
                </div>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {periodVetCases.slice(0, 4).map((vet) => {
                    const cowObj = cows.find(c => c.id === vet.cowId);
                    return (
                      <div key={vet.id} className="p-3 bg-white border border-rose-100 rounded-2xl shadow-sm space-y-1">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-gray-900">{cowObj?.name || 'Cow'} {cowObj?.tagNumber ? `[${cowObj.tagNumber}]` : ''}</span>
                          <span className="text-[10px] text-gray-400">{vet.date ? format(new Date(vet.date), 'MMM dd') : ''}</span>
                        </div>
                        <p className="text-xs text-rose-700 font-medium">{vet.diagnosis}</p>
                        <p className="text-[10px] text-gray-500">Vet: {vet.vetOfficer} | Mgmt: {vet.management}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Breeding & Calving Radar */}
          <div className="p-6 bg-indigo-50/40 border border-indigo-100 rounded-3xl space-y-4">
            <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
              <div className="flex items-center gap-2 text-indigo-950">
                <Syringe className="text-indigo-600" size={18} />
                <h3 className="font-bold text-sm">Breeding & Insemination Radar</h3>
              </div>
              <span className="text-xs font-bold text-indigo-700">{periodInseminations.length} Services Logged</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {cows.slice(0, 6).map((cow) => {
                const cowInsem = allInsemRecords.find(i => i.cowId === cow.id && activeDateMatch(i.dateServed)) || allInsemRecords.find(i => i.cowId === cow.id);
                return (
                  <div key={cow.id} className="p-4 bg-white border border-gray-100 rounded-2xl flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-gray-900">{cow.name} {cow.tagNumber ? `(${cow.tagNumber})` : ''}</div>
                      <div className="text-xs text-gray-500 mt-0.5">Breed: {cow.breed || 'Standard'}</div>
                      <div className="text-[10px] text-indigo-600 font-bold mt-1">
                        Mode: {cowInsem?.mode?.toUpperCase() || 'Natural'} {cowInsem?.dateServed ? `| Served: ${format(new Date(cowInsem.dateServed), 'MMM dd')}` : ''}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      cow.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {cow.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DAILY VIEW MODE */}
      {viewMode === 'daily' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 bg-blue-50/70 p-3.5 rounded-2xl border border-blue-100">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-blue-900">
                Daily Herd Inventory & Feed-to-Milk Ratio Sheet &mdash; {format(parseISO(targetDayStr), 'EEEE, MMMM dd, yyyy')}
              </h3>
              <p className="text-[11px] text-blue-700 mt-0.5">
                Exact day-by-day breakdown of milk yields, feed consumed, and feed/milk conversion ratio per cow.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-blue-900 bg-white px-3 py-1 rounded-xl shadow-2xs border border-blue-200">
              {cows.length} Herd Listed
            </span>
          </div>

          {/* Daily Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Daily Milk Total</span>
              <div className="text-base font-black text-blue-700 font-mono mt-0.5">{totalMilkVolume.toFixed(1)} L</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Daily Gross Value</span>
              <div className="text-base font-black text-emerald-700 font-mono mt-0.5">Ksh {totalCalculatedYieldValue.toLocaleString()}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Daily Feed Total</span>
              <div className="text-base font-black text-amber-800 font-mono mt-0.5">{totalFeedQty.toFixed(1)} kg</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Avg Feed/Milk Ratio</span>
              <div className="text-base font-black text-purple-700 font-mono mt-0.5">{avgFeedMilkRatio} {avgFeedMilkRatio !== 'N/A' ? 'kg/L' : ''}</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 shadow-sm">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-900 text-white font-bold uppercase text-[10px] tracking-wider border-b border-gray-800">
                  <th className="py-3.5 px-4 font-mono">Tag # / Name</th>
                  <th className="py-3.5 px-3">Breed</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3 font-mono">Daily Milk (L)</th>
                  <th className="py-3.5 px-3 font-mono">Est. Yield (Ksh)</th>
                  <th className="py-3.5 px-3 font-mono">Daily Feed (kg)</th>
                  <th className="py-3.5 px-3 font-mono bg-purple-900/60 text-purple-200">Feed / Milk Ratio</th>
                  <th className="py-3.5 px-3">Breeding / Heat</th>
                  <th className="py-3.5 px-3">Insemination</th>
                  <th className="py-3.5 px-3">Health / Vet Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-sans text-gray-700 bg-white">
                {cows.map((cow, idx) => {
                  const cowMilk = allMilkRecords.filter(m => m.cowId === cow.id && isDayMatch(m.date)).reduce((acc, m) => acc + (m.volume || 0), 0);
                  const cowFeed = allFeedRecords.filter(f => f.cowId === cow.id && isDayMatch(f.date)).reduce((acc, f) => acc + (f.quantity || 0), 0);
                  const cowFCR = cowMilk > 0 ? (cowFeed / cowMilk).toFixed(2) : (cowFeed > 0 ? 'N/A' : '0.00');
                  const cowInsem = allInsemRecords.find(i => i.cowId === cow.id && isDayMatch(i.dateServed));
                  const cowVet = allVetRecords.find(v => v.cowId === cow.id && isDayMatch(v.date));

                  return (
                    <tr key={cow.id} className={idx % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/50 hover:bg-gray-100/50'}>
                      <td className="py-3 px-4 font-bold text-gray-900">
                        {cow.tagNumber ? <span className="font-mono text-indigo-600 mr-1">[{cow.tagNumber}]</span> : ''}
                        {cow.name}
                      </td>
                      <td className="py-3 px-3 text-gray-600">{cow.breed || 'Friesian'}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          cow.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {cow.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{cowMilk.toFixed(1)} L</td>
                      <td className="py-3 px-3 font-mono text-emerald-700">Ksh {(cowMilk * milkRate).toLocaleString()}</td>
                      <td className="py-3 px-3 font-mono text-amber-800">{cowFeed.toFixed(1)} kg</td>
                      <td className="py-3 px-3 font-mono font-bold text-purple-700 bg-purple-50/40">
                        {cowFCR} {cowFCR !== 'N/A' ? 'kg/L' : ''}
                      </td>
                      <td className="py-3 px-3 text-gray-500">{cowInsem?.dateInHeat || 'N/A'}</td>
                      <td className="py-3 px-3 text-gray-600">{cowInsem ? `${cowInsem.mode?.toUpperCase()} (${cowInsem.breedServed || 'AI'})` : 'None'}</td>
                      <td className="py-3 px-3">
                        {cowVet ? (
                          <span className="text-rose-700 font-medium">{cowVet.diagnosis}</span>
                        ) : (
                          <span className="text-emerald-600 font-bold text-[10px]">HEALTHY</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MONTHLY VIEW MODE */}
      {viewMode === 'monthly' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 bg-purple-50/70 p-3.5 rounded-2xl border border-purple-100">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-purple-900">
                Monthly Herd Inventory & Feed-to-Milk Ratio Sheet &mdash; {format(new Date(`${targetMonthStr}-01`), 'MMMM yyyy').toUpperCase()}
              </h3>
              <p className="text-[11px] text-purple-700 mt-0.5">
                Cumulative month-to-date breakdown of milk yield, feed intake, and feed conversion efficiency per cow.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-purple-900 bg-white px-3 py-1 rounded-xl shadow-2xs border border-purple-200">
              {cows.length} Herd Listed
            </span>
          </div>

          {/* Monthly Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Monthly Milk Total</span>
              <div className="text-base font-black text-blue-700 font-mono mt-0.5">{totalMilkVolume.toFixed(1)} L</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Monthly Gross Value</span>
              <div className="text-base font-black text-emerald-700 font-mono mt-0.5">Ksh {totalCalculatedYieldValue.toLocaleString()}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Monthly Feed Total</span>
              <div className="text-base font-black text-amber-800 font-mono mt-0.5">{totalFeedQty.toFixed(1)} kg</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-center">
              <span className="text-[10px] font-bold text-gray-500 uppercase">Avg Feed/Milk Ratio</span>
              <div className="text-base font-black text-purple-700 font-mono mt-0.5">{avgFeedMilkRatio} {avgFeedMilkRatio !== 'N/A' ? 'kg/L' : ''}</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 shadow-sm">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-900 text-white font-bold uppercase text-[10px] tracking-wider border-b border-gray-800">
                  <th className="py-3.5 px-4 font-mono">Tag # / Name</th>
                  <th className="py-3.5 px-3">Breed</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3 font-mono">Monthly Milk (L)</th>
                  <th className="py-3.5 px-3 font-mono">Est. Yield (Ksh)</th>
                  <th className="py-3.5 px-3 font-mono">Monthly Feed (kg)</th>
                  <th className="py-3.5 px-3 font-mono bg-purple-900/60 text-purple-200">Feed / Milk Ratio</th>
                  <th className="py-3.5 px-3">Breeding / Heat</th>
                  <th className="py-3.5 px-3">Insemination</th>
                  <th className="py-3.5 px-3">Health / Vet Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-sans text-gray-700 bg-white">
                {cows.map((cow, idx) => {
                  const cowMilk = allMilkRecords.filter(m => m.cowId === cow.id && isMonthMatch(m.date)).reduce((acc, m) => acc + (m.volume || 0), 0);
                  const cowFeed = allFeedRecords.filter(f => f.cowId === cow.id && isMonthMatch(f.date)).reduce((acc, f) => acc + (f.quantity || 0), 0);
                  const cowFCR = cowMilk > 0 ? (cowFeed / cowMilk).toFixed(2) : (cowFeed > 0 ? 'N/A' : '0.00');
                  const cowInsem = allInsemRecords.find(i => i.cowId === cow.id && isMonthMatch(i.dateServed));
                  const cowVet = allVetRecords.find(v => v.cowId === cow.id && isMonthMatch(v.date));

                  return (
                    <tr key={cow.id} className={idx % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/50 hover:bg-gray-100/50'}>
                      <td className="py-3 px-4 font-bold text-gray-900">
                        {cow.tagNumber ? <span className="font-mono text-indigo-600 mr-1">[{cow.tagNumber}]</span> : ''}
                        {cow.name}
                      </td>
                      <td className="py-3 px-3 text-gray-600">{cow.breed || 'Friesian'}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          cow.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {cow.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{cowMilk.toFixed(1)} L</td>
                      <td className="py-3 px-3 font-mono text-emerald-700">Ksh {(cowMilk * milkRate).toLocaleString()}</td>
                      <td className="py-3 px-3 font-mono text-amber-800">{cowFeed.toFixed(1)} kg</td>
                      <td className="py-3 px-3 font-mono font-bold text-purple-700 bg-purple-50/40">
                        {cowFCR} {cowFCR !== 'N/A' ? 'kg/L' : ''}
                      </td>
                      <td className="py-3 px-3 text-gray-500">{cowInsem?.dateInHeat || 'N/A'}</td>
                      <td className="py-3 px-3 text-gray-600">{cowInsem ? `${cowInsem.mode?.toUpperCase()} (${cowInsem.breedServed || 'AI'})` : 'None'}</td>
                      <td className="py-3 px-3">
                        {cowVet ? (
                          <span className="text-rose-700 font-medium">{cowVet.diagnosis}</span>
                        ) : (
                          <span className="text-emerald-600 font-bold text-[10px]">HEALTHY</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REPLACEMENT HEIFERS VIEW MODE */}
      {viewMode === 'heifers' && (
        <HeifersManager />
      )}
    </div>
  );
}

