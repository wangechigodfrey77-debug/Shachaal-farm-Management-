import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Milk, 
  Egg, 
  Sprout, 
  Plus, 
  Save,
  ArrowUpRight,
  TrendingUp,
  History,
  ChevronDown,
  ChevronUp,
  LandPlot,
  Coins,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp, query, orderBy, limit, onSnapshot, doc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { OperationType, LivestockEntry, PoultryEntry, CropCycle, FarmSettings, Cow } from '../types';
import { handleFirestoreError } from '../lib/firestoreUtils';
import CowList from './CowList';
import CowDetail from './CowDetail';
import HeifersManager from './HeifersManager';

import { isSameDay } from 'date-fns';

export default function ProductionTab({ logModal, setLogModal }: { logModal: any, setLogModal: any }) {
  const { profile } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'crop' | 'livestock' | 'poultry' | 'heifers'>('livestock');
  const [isLogging, setIsLogging] = useState(false);
  const [expandedCrop, setExpandedCrop] = useState<string | null>(null);

  useEffect(() => {
    if (logModal.isOpen) {
      setActiveSubTab(logModal.tab);
      setIsLogging(true);
      setLogModal({ isOpen: false, tab: null });
    }
  }, [logModal]);
  
  // General states
  const [settings, setSettings] = useState<FarmSettings | null>(null);

  // Livestock Form states
  const [cowId, setCowId] = useState('');
  const [milkVolume, setMilkVolume] = useState('');
  const [feedLivestock, setFeedLivestock] = useState('');
  const [selectedCow, setSelectedCow] = useState<Cow | null>(null);

  // Poultry Form states
  const [eggsCollected, setEggsCollected] = useState('');
  const [feedPoultry, setFeedPoultry] = useState('');

  // Crop Form states
  const [cropType, setCropType] = useState('Onions');
  const [newCropType, setNewCropType] = useState('');
  const [isAddingNewCrop, setIsAddingNewCrop] = useState(false);
  const [variety, setVariety] = useState('');
  const [landArea, setLandArea] = useState('');
  const [fertilizerCost, setFertilizerCost] = useState('');
  const [labourCost, setLabourCost] = useState('');
  const [seedCost, setSeedCost] = useState('');
  const [plantingCost, setPlantingCost] = useState('');
  const [harvestCost, setHarvestCost] = useState('');

  const [recentLivestock, setRecentLivestock] = useState<LivestockEntry[]>([]);
  const [cows, setCows] = useState<Cow[]>([]);
  const [recentPoultry, setRecentPoultry] = useState<PoultryEntry[]>([]);
  const [recentCrops, setRecentCrops] = useState<CropCycle[]>([]);
  const [sales, setSales] = useState<any[]>([]);

  // Daily totals
  const grossMilkProduced = recentLivestock
    .filter(l => isSameDay(new Date(l.date), new Date()))
    .reduce((sum, l) => sum + l.milkVolume, 0);
  const milkUsed = sales
    .filter(s => isSameDay(new Date(s.date), new Date()) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + Number(s.quantity || 0), 0);
  const dailyMilkProduced = grossMilkProduced - milkUsed;
  
  const dailyEggsCollected = recentPoultry
    .filter(p => isSameDay(new Date(p.date), new Date()))
    .reduce((sum, p) => sum + p.eggCount, 0);

  useEffect(() => {
    if (!profile) return;

    // Seed mock data
    const seed = async () => {
      const q = query(collection(db, 'cows'));
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        await addDoc(collection(db, 'cows'), { name: 'Daisy', tagNumber: 'C001', breed: 'Friesian', status: 'active', createdAt: new Date().toISOString() });
        await addDoc(collection(db, 'cows'), { name: 'Bella', tagNumber: 'C002', breed: 'Jersey', status: 'active', createdAt: new Date().toISOString() });
        await addDoc(collection(db, 'cows'), { name: 'Lucy', tagNumber: 'C003', breed: 'Ayrshire', status: 'active', createdAt: new Date().toISOString() });
      }
    };
    seed();

    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as FarmSettings);
      }
    });

    const qLivestock = query(collection(db, 'production_livestock'), orderBy('date', 'desc'), limit(5));
    const qCows = query(collection(db, 'cows'), orderBy('createdAt', 'desc'));
    const qPoultry = query(collection(db, 'production_poultry'), orderBy('date', 'desc'), limit(5));
    const qCrops = query(collection(db, 'crop_cycles'), orderBy('plantingDate', 'desc'), limit(10));
    const qSales = query(collection(db, 'sales'), orderBy('date', 'desc'), limit(100));

    const unsubL = onSnapshot(qLivestock, (snapshot) => {
      setRecentLivestock(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LivestockEntry)));
    });

    const unsubCows = onSnapshot(qCows, (snapshot) => {
      setCows(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Cow)));
    });

    const unsubP = onSnapshot(qPoultry, (snapshot) => {
      setRecentPoultry(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PoultryEntry)));
    });

    const unsubSales = onSnapshot(qSales, (snapshot) => {
      setSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    const unsubC = onSnapshot(qCrops, (snapshot) => {
      setRecentCrops(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CropCycle)));
    });

    return () => { 
      unsubSettings();
      unsubL(); 
      unsubCows();
      unsubP(); 
      unsubC();
    };
  }, [profile]);

  const handleLogLivestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await addDoc(collection(db, 'production_livestock'), {
        date: new Date().toISOString(),
        cowId,
        milkVolume: parseFloat(milkVolume),
        feedConsumed: parseFloat(feedLivestock),
        recordedBy: profile.displayName || profile.email || 'Unknown',
        createdAt: serverTimestamp()
      });
      setCowId('');
      setMilkVolume('');
      setFeedLivestock('');
      setIsLogging(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'production_livestock');
    }
  };

  const handleLogPoultry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await addDoc(collection(db, 'production_poultry'), {
        date: new Date().toISOString(),
        eggCount: parseInt(eggsCollected),
        feedConsumed: parseFloat(feedPoultry),
        recordedBy: profile.displayName || profile.email || 'Unknown',
        createdAt: serverTimestamp()
      });
      setEggsCollected('');
      setFeedPoultry('');
      setIsLogging(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'production_poultry');
    }
  };

  const handleLogCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const finalCropType = isAddingNewCrop ? newCropType : cropType;
    if (!finalCropType) return;

    const fCost = parseFloat(fertilizerCost) || 0;
    const lCost = parseFloat(labourCost) || 0;
    const sCost = parseFloat(seedCost) || 0;
    const pCost = parseFloat(plantingCost) || 0;
    const hCost = parseFloat(harvestCost) || 0;
    const total = fCost + lCost + sCost + pCost + hCost;

    try {
      await addDoc(collection(db, 'crop_cycles'), {
        cropType: finalCropType,
        variety,
        plantingDate: new Date().toISOString(),
        landArea: parseFloat(landArea) || 0,
        status: 'growing',
        fertilizerCost: fCost,
        labourCost: lCost,
        seedCost: sCost,
        plantingCost: pCost,
        harvestCost: hCost,
        totalProductionCost: total,
        managerUid: profile.uid,
        createdAt: serverTimestamp()
      });

      setVariety('');
      setLandArea('');
      setFertilizerCost('');
      setLabourCost('');
      setSeedCost('');
      setPlantingCost('');
      setHarvestCost('');
      setIsLogging(false);
      setIsAddingNewCrop(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'crop_cycles');
    }
  };

  const availableCrops = settings?.availableCrops || ['Onions', 'Tomatoes', 'Cabbage', 'Kale (Sukuma Wiki)', 'Maize'];

  return (
    <div className="space-y-6">
      {/* Today's Production Yield Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Today's Milk Yield</h3>
            <p className="text-xl font-bold text-green-600 font-mono">{dailyMilkProduced.toFixed(1)} L</p>
          </div>
          <button 
            type="button"
            className="px-3.5 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
            onClick={() => {
              setActiveSubTab('livestock');
              setIsLogging(true);
            }}
          >
            <Plus size={14} /> Log Milk
          </button>
        </div>

        <div className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Today's Egg Yield</h3>
            <p className="text-xl font-bold text-yellow-600 font-mono">{dailyEggsCollected} Eggs</p>
          </div>
          <button 
            type="button"
            className="px-3.5 py-1.5 bg-yellow-50 text-yellow-700 hover:bg-yellow-100 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
            onClick={() => {
              setActiveSubTab('poultry');
              setIsLogging(true);
            }}
          >
            <Plus size={14} /> Log Eggs
          </button>
        </div>
      </div>

      <div className="flex border-b border-gray-200 gap-8">
        {[
          { id: 'crop', label: 'Crop Cultivation', icon: Sprout },
          { id: 'livestock', label: 'Livestock Unit', icon: Milk },
          { id: 'poultry', label: 'Poultry Unit', icon: Egg },
          { id: 'heifers', label: 'Replacement Heifers', icon: Award },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex items-center gap-2 pb-4 text-sm font-medium transition-all relative ${
              activeSubTab === tab.id ? 'text-green-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
            {activeSubTab === tab.id && (
              <motion.div layoutId="subtabBorder" className="absolute bottom-0 left-0 right-0 h-0.5 bg-green-600" />
            )}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeSubTab === 'livestock' && (
            !selectedCow ? (
              <CowList cows={cows} livestockRecords={recentLivestock} onSelect={setSelectedCow} onAdd={() => {}} />
            ) : (
              <CowDetail cow={selectedCow} onBack={() => setSelectedCow(null)} />
            )
          )}

          {activeSubTab === 'heifers' && (
            <div className="lg:col-span-2 space-y-6">
              <HeifersManager />
            </div>
          )}

          {activeSubTab === 'poultry' && (
            <div className="space-y-6">
               <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold font-serif italic">Poultry Oversight</h3>
                <button 
                  onClick={() => setIsLogging(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg text-sm font-medium hover:bg-yellow-700"
                >
                  <Plus size={16} /> Log Collection
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-yellow-50 text-yellow-600 rounded-lg"><Egg size={20} /></div>
                    <span className="text-xs font-mono text-gray-400 uppercase tracking-tighter">Total Eggs</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tracking-tighter">2,480</p>
                  <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 font-sans">
                    <TrendingUp size={12} className="text-green-500" /> +12% this week
                  </p>
                </div>
                <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><TrendingUp size={20} /></div>
                    <span className="text-xs font-mono text-gray-400 uppercase tracking-tighter">Total Feed</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tracking-tighter">350 Kg</p>
                  <p className="text-xs text-gray-500 mt-1 font-sans">Weekly consumption</p>
                </div>
              </div>

              <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                  <History size={18} className="text-gray-400" />
                  <h4 className="font-bold">Recent Collections</h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-gray-50 uppercase text-[10px] tracking-widest text-gray-400">
                      <tr>
                        <th className="pb-3 font-medium">Date</th>
                        <th className="pb-3 font-medium text-right">Eggs Collected</th>
                        <th className="pb-3 font-medium text-right">Feed (Kg)</th>
                        <th className="pb-3 font-medium">By</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm font-sans divide-y divide-gray-50">
                      {recentPoultry.map((entry) => (
                        <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 text-gray-600">{new Date(entry.date).toLocaleDateString()}</td>
                          <td className="py-3 text-right font-mono font-medium text-yellow-600">{entry.eggCount}</td>
                          <td className="py-3 text-right font-mono text-gray-600">{entry.feedConsumed}</td>
                          <td className="py-3 text-gray-500 text-xs uppercase tracking-tighter">{entry.recordedBy}</td>
                        </tr>
                      ))}
                      {recentPoultry.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-gray-400 italic">No collection logs found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'crop' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold font-serif italic">Crop Cultivation Tracking</h3>
                <button 
                  onClick={() => setIsLogging(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700"
                >
                  <Plus size={16} /> Start Cycle
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><LandPlot size={20} /></div>
                    <span className="text-xs font-mono text-gray-400 uppercase tracking-tighter">Active Cycles</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tracking-tighter">
                    {recentCrops.filter(c => c.status === 'growing').length}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 font-sans italic">Currently in field</p>
                </div>
                <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Coins size={20} /></div>
                    <span className="text-xs font-mono text-gray-400 uppercase tracking-tighter">Total Investment</span>
                  </div>
                  <p className="text-2xl font-bold font-mono tracking-tighter">
                    KSh {recentCrops.reduce((sum, c) => sum + (c.totalProductionCost || 0), 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 font-sans">Last 10 records</p>
                </div>
              </div>

              <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="flex items-center gap-2 mb-6">
                  <History size={18} className="text-gray-400" />
                  <h4 className="font-bold">Recent Crop Cycles</h4>
                </div>
                
                <div className="space-y-4">
                   {recentCrops.map((crop) => (
                     <div key={crop.id} className="border border-gray-50 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                        <div 
                           onClick={() => setExpandedCrop(expandedCrop === crop.id ? null : crop.id)}
                           className="p-4 bg-gray-50/50 flex items-center justify-between cursor-pointer"
                        >
                           <div className="flex items-center gap-4">
                              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                                 <Sprout size={20} />
                              </div>
                              <div>
                                 <h5 className="font-bold text-gray-900">{crop.cropType}</h5>
                                 <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                    {crop.variety} • {new Date(crop.plantingDate).toLocaleDateString()}
                                 </p>
                              </div>
                           </div>
                           <div className="flex items-center gap-6">
                              <div className="text-right">
                                 <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Total Cost</p>
                                 <p className="text-sm font-black font-mono text-gray-900">KSh {(crop.totalProductionCost || 0).toLocaleString()}</p>
                              </div>
                              <div className="p-1 rounded-full hover:bg-gray-200 transition-colors">
                                 {expandedCrop === crop.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </div>
                           </div>
                        </div>

                        <AnimatePresence>
                           {expandedCrop === crop.id && (
                             <motion.div
                               initial={{ height: 0, opacity: 0 }}
                               animate={{ height: 'auto', opacity: 1 }}
                               exit={{ height: 0, opacity: 0 }}
                               className="border-t border-gray-50 bg-white"
                             >
                                <div className="p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Seed Cost</p>
                                      <p className="text-sm font-bold font-mono">KSh {crop.seedCost?.toLocaleString() || 0}</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Fertilizer</p>
                                      <p className="text-sm font-bold font-mono">KSh {crop.fertilizerCost?.toLocaleString() || 0}</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Labour</p>
                                      <p className="text-sm font-bold font-mono">KSh {crop.labourCost?.toLocaleString() || 0}</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Planting</p>
                                      <p className="text-sm font-bold font-mono">KSh {crop.plantingCost?.toLocaleString() || 0}</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Harvest</p>
                                      <p className="text-sm font-bold font-mono">KSh {crop.harvestCost?.toLocaleString() || 0}</p>
                                   </div>
                                </div>
                                <div className="px-6 py-4 bg-gray-50/30 flex justify-between items-center border-t border-gray-50">
                                   <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${
                                      crop.status === 'growing' ? 'bg-emerald-50 text-emerald-600' :
                                      crop.status === 'harvested' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'
                                   }`}>
                                      Status: {crop.status}
                                   </span>
                                   <span className="text-[10px] font-bold text-gray-400 italic">
                                      Area: {crop.landArea} Acres
                                   </span>
                                </div>
                             </motion.div>
                           )}
                        </AnimatePresence>
                     </div>
                   ))}
                   {recentCrops.length === 0 && (
                     <div className="py-12 text-center text-gray-400 italic text-sm">No crop records found.</div>
                   )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Context */}
        <div className="space-y-6">
          <div className="p-6 bg-gray-900 text-white rounded-3xl overflow-hidden relative shadow-2xl shadow-gray-200">
             <div className="relative z-10">
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-green-400 mb-4">Daily Yield Summary</h3>
                <div className="space-y-6">
                   <div className="flex justify-between items-end border-b border-white/10 pb-4">
                      <div>
                         <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Today's Milk</p>
                         <p className="text-2xl font-black font-mono text-white">{dailyMilkProduced.toLocaleString()} L</p>
                      </div>
                      <Milk size={20} className="text-green-500 mb-1" />
                   </div>
                   <div className="flex justify-between items-end">
                      <div>
                         <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Today's Eggs</p>
                         <p className="text-2xl font-black font-mono text-white">{dailyEggsCollected.toLocaleString()} Units</p>
                      </div>
                      <Egg size={20} className="text-yellow-500 mb-1" />
                   </div>
                </div>
                <div className="mt-8 pt-6 border-t border-white/5">
                   <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest leading-relaxed">
                      Real-time production monitoring for Shachaal Units.
                   </p>
                </div>
             </div>
             <div className="absolute -right-8 -top-8 opacity-5">
                <TrendingUp size={160} />
             </div>
          </div>
        </div>
      </div>

      {/* Log Modal */}
      <AnimatePresence>
        {isLogging && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="text-lg font-bold">
                  {activeSubTab === 'livestock' ? 'Milk Log' : 
                   activeSubTab === 'poultry' ? 'Egg Collection' : 'New Crop Cycle'}
                </h3>
                <button onClick={() => setIsLogging(false)} className="text-gray-400 hover:text-gray-600 group">
                  <div className="p-1 rounded bg-gray-100 group-hover:bg-gray-200">
                    <Plus size={20} className="rotate-45" />
                  </div>
                </button>
              </div>
              
              <form onSubmit={activeSubTab === 'livestock' ? handleLogLivestock : activeSubTab === 'poultry' ? handleLogPoultry : handleLogCrop} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {activeSubTab === 'livestock' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5 focus-within:text-green-600 transition-colors">Cow ID</label>
                      <input 
                        type="text" 
                        required
                        value={cowId}
                        onChange={(e) => setCowId(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none font-mono" 
                        placeholder="e.g. COW-001"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5 focus-within:text-green-600 transition-colors">Milk Volume (Liters)</label>
                      <input 
                        type="number" 
                        required
                        step="0.1"
                        value={milkVolume}
                        onChange={(e) => setMilkVolume(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none font-mono" 
                        placeholder="e.g. 15.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5 focus-within:text-green-600 transition-colors">Feed Consumed (Kg)</label>
                      <input 
                        type="number" 
                        required
                        step="0.1"
                        value={feedLivestock}
                        onChange={(e) => setFeedLivestock(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none font-mono" 
                        placeholder="e.g. 5.0"
                      />
                    </div>
                  </>
                )}
                
                {activeSubTab === 'poultry' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5 focus-within:text-yellow-600 transition-colors">Total Egg Count</label>
                      <input 
                        type="number" 
                        required
                        value={eggsCollected}
                        onChange={(e) => setEggsCollected(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent outline-none font-mono" 
                        placeholder="e.g. 450"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5 focus-within:text-yellow-600 transition-colors">Feed Consumed (Kg)</label>
                      <input 
                        type="number" 
                        required
                        step="0.1"
                        value={feedPoultry}
                        onChange={(e) => setFeedPoultry(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent outline-none font-mono" 
                        placeholder="e.g. 12.0"
                      />
                    </div>
                  </>
                )}

                {activeSubTab === 'crop' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="col-span-2">
                          <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5">Crop Type</label>
                          {!isAddingNewCrop ? (
                            <div className="flex gap-2">
                               <select 
                                 value={cropType}
                                 onChange={(e) => setCropType(e.target.value)}
                                 className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                               >
                                  {availableCrops.map(c => <option key={c} value={c}>{c}</option>)}
                               </select>
                               <button 
                                 type="button"
                                 onClick={() => setIsAddingNewCrop(true)}
                                 className="px-3 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 text-xs font-bold uppercase"
                               >
                                 New
                               </button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                               <input 
                                 type="text"
                                 required
                                 value={newCropType}
                                 onChange={(e) => setNewCropType(e.target.value)}
                                 placeholder="Enter crop name..."
                                 className="flex-1 px-4 py-2 border border-blue-200 bg-blue-50/30 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                               />
                               <button 
                                 type="button"
                                 onClick={() => setIsAddingNewCrop(false)}
                                 className="px-3 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 text-xs font-bold uppercase"
                               >
                                 Cancel
                               </button>
                            </div>
                          )}
                       </div>
                       <div>
                          <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5">Variety</label>
                          <input 
                            type="text" 
                            value={variety}
                            onChange={(e) => setVariety(e.target.value)}
                            placeholder="e.g. Red Creole"
                            className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500" 
                          />
                       </div>
                       <div>
                          <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 mb-1.5">Land Area (Acres)</label>
                          <input 
                            type="number" 
                            step="0.1"
                            value={landArea}
                            onChange={(e) => setLandArea(e.target.value)}
                            placeholder="e.g. 0.5"
                            className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 font-mono" 
                          />
                       </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                       <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400 mb-4">Production Costs (KSh)</h4>
                       <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                          <div>
                             <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Seed Cost</label>
                             <input 
                               type="number" 
                               value={seedCost}
                               onChange={(e) => setSeedCost(e.target.value)}
                               className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg font-mono text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                               placeholder="0"
                             />
                          </div>
                          <div>
                             <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Fertilizer</label>
                             <input 
                               type="number" 
                               value={fertilizerCost}
                               onChange={(e) => setFertilizerCost(e.target.value)}
                               className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg font-mono text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                               placeholder="0"
                             />
                          </div>
                          <div>
                             <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Labour</label>
                             <input 
                               type="number" 
                               value={labourCost}
                               onChange={(e) => setLabourCost(e.target.value)}
                               className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg font-mono text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                               placeholder="0"
                             />
                          </div>
                          <div>
                             <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Planting</label>
                             <input 
                               type="number" 
                               value={plantingCost}
                               onChange={(e) => setPlantingCost(e.target.value)}
                               className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg font-mono text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                               placeholder="0"
                             />
                          </div>
                          <div>
                             <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Harvesting</label>
                             <input 
                               type="number" 
                               value={harvestCost}
                               onChange={(e) => setHarvestCost(e.target.value)}
                               className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg font-mono text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                               placeholder="0"
                             />
                          </div>
                          <div className="bg-emerald-50 p-2 rounded-lg flex flex-col justify-center">
                             <p className="text-[9px] font-black text-emerald-800 uppercase mb-0.5">Total Cost</p>
                             <p className="text-sm font-black font-mono text-emerald-900">
                                KSh {(
                                   (parseFloat(seedCost) || 0) + 
                                   (parseFloat(fertilizerCost) || 0) + 
                                   (parseFloat(labourCost) || 0) + 
                                   (parseFloat(plantingCost) || 0) + 
                                   (parseFloat(harvestCost) || 0)
                                ).toLocaleString()}
                             </p>
                          </div>
                       </div>
                    </div>
                  </>
                )}
                
                <button 
                  type="submit"
                  className={`w-full py-3 ${
                    activeSubTab === 'livestock' ? 'bg-green-600 border-green-700 shadow-green-100' : 
                    activeSubTab === 'poultry' ? 'bg-yellow-600 border-yellow-700 shadow-yellow-100' : 
                    'bg-emerald-600 border-emerald-700 shadow-emerald-100'
                  } text-white rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 mt-4 hover:brightness-110 active:scale-[0.98] transition-all`}
                >
                  <Save size={18} /> SAVE RECORD
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
