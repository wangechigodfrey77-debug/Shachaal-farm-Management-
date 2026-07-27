import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { 
  TrendingUp, 
  Users, 
  Package, 
  DollarSign, 
  Milestone, 
  Calendar,
  ChevronRight,
  Plus,
  ArrowUpRight,
  Filter,
  Download
} from 'lucide-react';
import { motion } from 'motion/react';
import { doc, collection, query, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Sale, LivestockEntry, PoultryEntry, Cow, CropCycle, UserProfile, FarmSettings } from '../types';
import { isAfter, subDays, isSameDay } from 'date-fns';
import { exportToCSV, exportToPDF, exportCompleteLivestockReportToPDF } from '../lib/export';
import DivisionSummary from './DivisionSummary';
import CowList from './CowList';
import CowDetail from './CowDetail';
import CeoProductionDashboard from './CeoProductionDashboard';

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export default function SummaryDashboard({ setActiveTab, setLogModal }: { setActiveTab: (tab: string) => void, setLogModal: (modal: any) => void }) {
  const { user, profile } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [livestock, setLivestock] = useState<LivestockEntry[]>([]);
  const [poultry, setPoultry] = useState<PoultryEntry[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [crops, setCrops] = useState<CropCycle[]>([]);
  const [calfMilkRecords, setCalfMilkRecords] = useState<any[]>([]);
  const [settings, setSettings] = useState<FarmSettings | null>(null);
  const [workerCount, setWorkerCount] = useState(0);
  const [activeView, setActiveView] = useState<'dashboard' | 'division' | 'cow'>('dashboard');
  const [selectedDivision, setSelectedDivision] = useState<string | null>(null);
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');

  useEffect(() => {
    if (!user) return;
    let unsubSales = () => {};
    if (profile?.role !== 'Worker') {
      unsubSales = onSnapshot(collection(db, 'sales'), (snapshot) => {
        setSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Sale)));
      }, (error) => console.error('Snapshot error (dashboard):', error));
    }

    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as FarmSettings);
      }
    });

    const unsubLivestock = onSnapshot(collection(db, 'production_livestock'),  (snapshot) => {
      setLivestock(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LivestockEntry)));
    }, (error) => console.error('Snapshot error (dashboard):', error));

    const unsubPoultry = onSnapshot(collection(db, 'production_poultry'),  (snapshot) => {
      setPoultry(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PoultryEntry)));
    }, (error) => console.error('Snapshot error (dashboard):', error));

    const unsubCows = onSnapshot(collection(db, 'cows'),  (snapshot) => {
      setCows(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Cow)));
    }, (error) => console.error('Snapshot error (dashboard):', error));

    const unsubCrops = onSnapshot(collection(db, 'crop_cycles'),  (snapshot) => {
      setCrops(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CropCycle)));
    }, (error) => console.error('Snapshot error (dashboard):', error));

    const unsubCalfMilk = onSnapshot(collection(db, 'calf_milk_records'), (snapshot) => {
      setCalfMilkRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    }, (error) => console.error('Snapshot error (dashboard):', error));

    const fetchWorkers = async () => {
      const q = await getDocs(collection(db, 'users')).catch(e => { console.error('fetchWorkers error:', e); return { size: 0 }; });
      setWorkerCount(q.size);
    };
    fetchWorkers();

    return () => { unsubSales(); unsubSettings(); unsubLivestock(); unsubPoultry(); unsubCows(); unsubCrops(); unsubCalfMilk(); };
  }, [user]);

  // Filtering Logic
  const getFilteredSales = () => {
    const now = new Date();
    return sales.filter(sale => {
      const saleDate = new Date(sale.date);
      switch (reportPeriod) {
        case 'daily': return isSameDay(saleDate, now);
        case 'weekly': return isAfter(saleDate, subDays(now, 7));
        case 'monthly': return isAfter(saleDate, subDays(now, 30));
        case 'quarterly': return isAfter(saleDate, subDays(now, 90));
        case 'yearly': return isAfter(saleDate, subDays(now, 365));
        default: return true;
      }
    });
  };

  const filteredSales = getFilteredSales();

  // Aggregations
  const totalRevenue = filteredSales.reduce((acc, s) => acc + s.totalPrice, 0);

  // Export functions
  const downloadReport = (type: 'Livestock' | 'Poultry' | 'Crop' | 'Detailed', format: 'csv' | 'pdf' = 'pdf') => {
    let data: any[] = [];
    const now = new Date();
    const isWithinPeriod = (date: string) => {
      const itemDate = new Date(date);
      switch (reportPeriod) {
        case 'daily': return isSameDay(itemDate, now);
        case 'weekly': return isAfter(itemDate, subDays(now, 7));
        case 'monthly': return isAfter(itemDate, subDays(now, 30));
        case 'quarterly': return isAfter(itemDate, subDays(now, 90));
        case 'yearly': return isAfter(itemDate, subDays(now, 365));
        default: return true;
      }
    };

    if (type === 'Livestock' && format === 'pdf') {
      const managerName = profile?.displayName || user?.email || 'Farm Manager';
      const dateString = new Date().toLocaleDateString();
      const filteredLivestock = livestock.filter(l => isWithinPeriod(l.date));
      exportCompleteLivestockReportToPDF(cows, filteredLivestock, managerName, dateString);
      return;
    }

    if (type === 'Livestock' || type === 'Detailed') {
      data = [...data, ...livestock.filter(l => isWithinPeriod(l.date)).map(l => ({ Type: 'Livestock', Date: l.date, Milk: l.milkVolume, Feed: l.feedConsumed }))];
    }
    if (type === 'Poultry' || type === 'Detailed') {
      data = [...data, ...poultry.filter(p => isWithinPeriod(p.date)).map(p => ({ Type: 'Poultry', Date: p.date, Eggs: p.eggCount, Feed: p.feedConsumed }))];
    }
    if (type === 'Crop' || type === 'Detailed') {
      data = [...data, ...crops.filter(c => isWithinPeriod(c.plantingDate)).map(c => ({ Type: 'Crop', Date: c.plantingDate, Crop: c.cropType, Status: c.status, Cost: c.totalProductionCost }))];
    }
    
    if (format === 'csv') {
      exportToCSV(data, `${type}Report_${reportPeriod}`);
    } else {
      exportToPDF(data, `${type} Report - ${reportPeriod}`, `${type}Report_${reportPeriod}`);
    }
  };

  // Daily Yield Aggregation
  const today = new Date();
  const grossMilk = (livestock || [])
    .filter(l => isSameDay(new Date(l.date), today))
    .reduce((acc, l) => acc + l.milkVolume, 0);
  const salesMilkUsed = (sales || [])
    .filter(s => isSameDay(new Date(s.date), today) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + Number(s.quantity || 0), 0);
  const calfDetailMilkUsed = (calfMilkRecords || [])
    .filter(c => isSameDay(new Date(c.date), today))
    .reduce((sum, c) => sum + Number(c.volume || 0), 0);
    
  const milkUsed = salesMilkUsed + calfDetailMilkUsed;
  const dailyMilk = grossMilk - milkUsed;
  const dailyEggs = (poultry || [])
    .filter(p => isSameDay(new Date(p.date), today))
    .reduce((acc, p) => acc + p.eggCount, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 font-sans">
            {activeView === 'dashboard' ? (profile?.role === 'Worker' ? 'Operational Dashboard' : profile?.role === 'Farm Manager' ? 'Manager Dashboard' : profile?.role === 'System Admin' ? 'System Admin Dashboard' : 'CEO Operational Dashboard') : activeView === 'division' ? `Division: ${selectedDivision}` : `Cow: ${selectedCow?.name}`}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {activeView === 'dashboard' && (
            <button onClick={() => downloadReport('Detailed')} className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-indigo-700 transition-all">
              <Download size={12} /> Detailed Report
            </button>
          )}
          <div className="flex gap-2 p-1 bg-white border border-gray-100 rounded-xl shadow-sm">
            {(['daily', 'weekly', 'monthly', 'quarterly', 'yearly'] as ReportPeriod[]).map((p) => (
              <button
                key={p}
                onClick={() => setReportPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  reportPeriod === p 
                    ? 'bg-gray-900 text-white shadow-md' 
                    : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </header>

      {activeView === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Today's Milk Yield</h3>
                <p className="text-xl font-bold text-green-600 font-mono">{dailyMilk.toFixed(1)} L</p>
              </div>
              <button 
                className="px-3 py-1 bg-green-50 text-green-600 text-xs font-bold rounded-lg hover:bg-green-100"
                onClick={() => {
                  setLogModal({ isOpen: true, tab: 'livestock' });
                  setActiveTab('production');
                }}
              >
                Log Milk
              </button>
            </div>
            <div className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Today's Egg Yield</h3>
              <p className="text-xl font-bold text-blue-600 font-mono">{dailyEggs} Eggs</p>
            </div>
          </div>
          
          {/* CEO Executive Herd & Production Dashboard */}
          <CeoProductionDashboard 
            livestock={livestock} 
            cows={cows} 
            sales={sales} 
            settings={settings} 
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <DivisionSummary division="Livestock" onSelect={() => { setSelectedDivision('Livestock'); setActiveView('division'); }} onDownload={() => downloadReport('Livestock')} />
              <DivisionSummary division="Poultry" onSelect={() => { setSelectedDivision('Poultry'); setActiveView('division'); }} onDownload={() => downloadReport('Poultry')} />
              <DivisionSummary division="Crops" onSelect={() => { setSelectedDivision('Crops'); setActiveView('division'); }} onDownload={() => downloadReport('Crop')} />
          </div>
        </div>
      )}

      {activeView === 'division' && (
        <div>
          <button onClick={() => { setActiveView('dashboard'); setSelectedDivision(null); }} className="text-sm text-gray-500 mb-4">&larr; Back to Dashboard</button>
          {selectedDivision === 'Livestock' && (
            <CowList cows={cows} livestockRecords={livestock} onSelect={(cow) => { setSelectedCow(cow); setActiveView('cow'); }} onAdd={() => {}} />
          )}
        </div>
      )}

      {activeView === 'cow' && selectedCow && (
        <div>
          <button onClick={() => { setActiveView('division'); setSelectedCow(null); }} className="text-sm text-gray-500 mb-4">&larr; Back to Livestock</button>
          <CowDetail cow={selectedCow} onBack={() => { setActiveView('division'); setSelectedCow(null); }} />
        </div>
      )}
    </div>
  );
}

function StylesGrid() {
  return <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f3f4f6" />;
}
