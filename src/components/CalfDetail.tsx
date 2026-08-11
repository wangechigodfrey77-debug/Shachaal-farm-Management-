import React, { useState, useEffect } from 'react';
import { CalfRecord, CalfMilkConsumptionRecord, VetRecord, VaccinationRecord } from '../types';
import { collection, addDoc, doc, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { differenceInDays, differenceInWeeks, differenceInMonths } from 'date-fns';
import HeiferManagementRecord from './HeiferManagementRecord';

interface CalfDetailProps {
  calf: CalfRecord;
  onBack: () => void;
}

export default function CalfDetail({ calf, onBack }: CalfDetailProps) {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'milk' | 'vet' | 'heifer'>('milk');
  const [milkRecords, setMilkRecords] = useState<CalfMilkConsumptionRecord[]>([]);
  const [vetRecords, setVetRecords] = useState<VetRecord[]>([]);
  const [vaccinationRecords, setVaccinationRecords] = useState<VaccinationRecord[]>([]);

  const [editData, setEditData] = useState<any>({});

  useEffect(() => {
    const qMilk = query(collection(db, 'calf_milk_records'), where('calfId', '==', calf.id));
    const qVet = query(collection(db, 'vet_records'), where('cowId', '==', calf.id));
    const qVaccine = query(collection(db, 'vaccination_records'), where('cowId', '==', calf.id));

    const unsubMilk = onSnapshot(qMilk, (snapshot) => setMilkRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as CalfMilkConsumptionRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())), (error) => console.error('Snapshot error (milk):', error));
    const unsubVet = onSnapshot(qVet, (snapshot) => setVetRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VetRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())), (error) => console.error('Snapshot error (vet):', error));
    const unsubVaccine = onSnapshot(qVaccine, (snapshot) => setVaccinationRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VaccinationRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())), (error) => console.error('Snapshot error (vaccine):', error));

    return () => { unsubMilk(); unsubVet(); unsubVaccine(); };
  }, [calf.id]);

  const handleAddMilk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'calf_milk_records'), {
      calfId: calf.id,
      date: editData.date || new Date().toISOString(),
      volume: parseFloat(editData.volume),
      recordedBy: profile.displayName || profile.email || 'Unknown',
      createdAt: serverTimestamp()
    });
    setEditData({});
  };

  const handleAddVet = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'vet_records'), {
      cowId: calf.id,
      date: editData.date || new Date().toISOString(),
      diagnosis: editData.diagnosis || 'Checkup',
      management: editData.management || 'None',
      vetOfficer: editData.vetOfficer || 'Staff',
      createdAt: serverTimestamp()
    });
    setEditData({});
  };

  const handleAddVaccine = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'vaccination_records'), {
      cowId: calf.id,
      date: editData.date || new Date().toISOString(),
      vaccineType: editData.vaccineType || 'Unknown',
      vetOfficer: editData.vetOfficer || 'Staff',
      createdAt: serverTimestamp()
    });
    setEditData({});
  };

  const getAgeDisplay = () => {
    const dob = new Date(calf.dateOfBirth);
    const now = new Date();
    const days = differenceInDays(now, dob);
    if (days < 14) return `${days} Days`;
    const weeks = differenceInWeeks(now, dob);
    if (weeks < 8) return `${weeks} Weeks`;
    const months = differenceInMonths(now, dob);
    return `${months} Months`;
  };

  return (
    <div className="space-y-6 p-6 bg-white rounded-3xl shadow-sm border border-gray-100 font-sans">
      <button onClick={onBack} className="text-sm font-bold text-gray-500 hover:text-gray-900 mb-2 flex items-center gap-1">&larr; Back to Livestock List</button>
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold font-serif italic text-gray-900">
            Calf & Heifer Profile: {calf.gender}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Sire: <span className="font-bold text-gray-800">{calf.sire}</span> &bull; Born: <span className="font-bold text-gray-800">{new Date(calf.dateOfBirth).toLocaleDateString()}</span> &bull; Birth Wt: <span className="font-bold text-gray-800">{calf.birthWeight} kg</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
           <span className="px-3.5 py-1.5 bg-yellow-100 text-yellow-800 rounded-2xl font-bold text-xs">Age: {getAgeDisplay()}</span>
           <span className="px-3.5 py-1.5 bg-green-100 text-green-800 rounded-2xl font-bold text-xs">{calf.status}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        <button 
          onClick={() => setActiveTab('milk')} 
          className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
            activeTab === 'milk' ? 'bg-green-700 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Milk Consumption
        </button>
        <button 
          onClick={() => setActiveTab('vet')} 
          className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
            activeTab === 'vet' ? 'bg-green-700 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Veterinary & Vaccines
        </button>
        <button 
          onClick={() => setActiveTab('heifer')} 
          className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'heifer' ? 'bg-green-700 text-white shadow-md' : 'bg-green-50 text-green-800 hover:bg-green-100 border border-green-200'
          }`}
        >
          🌟 Heifer Growth & Breeding Record
        </button>
      </div>

      {activeTab === 'milk' && (
      <div className="space-y-6">
          <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 space-y-4">
            <h3 className="font-bold text-sm text-gray-900">Log Milk Consumption</h3>
            <form onSubmit={handleAddMilk} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Date</label>
                <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="w-full border border-gray-300 rounded-xl p-2.5 text-xs bg-white" required />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Volume (Litres)</label>
                <input type="number" step="0.1" onChange={e => setEditData({...editData, volume: e.target.value})} className="w-full border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="e.g. 4.5" required />
              </div>
              <div>
                <button type="submit" className="w-full bg-green-700 hover:bg-green-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm">Log Milk</button>
              </div>
            </form>
          </div>
          
          <h3 className="font-bold text-base mt-8">Milk Consumption History</h3>
          <div className="overflow-x-auto border border-gray-200 rounded-2xl">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 uppercase text-[10px] tracking-wider text-gray-500">
                <tr><th className="p-3 text-left">Date</th><th className="p-3 text-right">Volume (L)</th><th className="p-3 text-left">Recorded By</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {milkRecords.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="p-3">{new Date(r.date).toLocaleDateString()}</td>
                    <td className="p-3 text-right font-mono font-bold text-green-700">{r.volume} L</td>
                    <td className="p-3 text-gray-500">{r.recordedBy}</td>
                  </tr>
                ))}
                {milkRecords.length === 0 && (
                  <tr><td colSpan={3} className="py-6 text-center text-gray-400 italic">No milk consumption records logged yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
      </div>
      )}

      {activeTab === 'vet' && (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 space-y-4">
            <h3 className="font-bold text-sm text-gray-900">Add Vet Record</h3>
            <form onSubmit={handleAddVet} className="flex flex-col gap-3">
              <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" required />
              <input type="text" onChange={e => setEditData({...editData, diagnosis: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="Diagnosis / Observation" required />
              <input type="text" onChange={e => setEditData({...editData, management: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="Management / Treatment" required />
              <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="Vet Officer" required />
              <button type="submit" className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold">Add Vet Record</button>
            </form>
          </div>
          <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 space-y-4">
            <h3 className="font-bold text-sm text-gray-900">Add Vaccination</h3>
            <form onSubmit={handleAddVaccine} className="flex flex-col gap-3">
              <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" required />
              <input type="text" onChange={e => setEditData({...editData, vaccineType: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="Vaccine Type (e.g. Clostridial)" required />
              <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border border-gray-300 rounded-xl p-2.5 text-xs bg-white" placeholder="Vet Officer" required />
              <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold">Add Vaccination</button>
            </form>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            <div>
              <h3 className="font-bold text-sm mb-3">Treatment History</h3>
              <div className="overflow-x-auto border border-gray-200 rounded-2xl">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 uppercase text-[10px] tracking-wider text-gray-500">
                    <tr><th className="p-3 text-left">Date</th><th className="p-3 text-left">Diagnosis</th><th className="p-3 text-left">Treatment</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {vetRecords.map(r => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="p-3">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="p-3 font-bold">{r.diagnosis}</td>
                        <td className="p-3 text-gray-600">{r.management}</td>
                      </tr>
                    ))}
                    {vetRecords.length === 0 && (
                      <tr><td colSpan={3} className="py-6 text-center text-gray-400 italic">No vet records found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <h3 className="font-bold text-sm mb-3">Vaccination History</h3>
              <div className="overflow-x-auto border border-gray-200 rounded-2xl">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 uppercase text-[10px] tracking-wider text-gray-500">
                    <tr><th className="p-3 text-left">Date</th><th className="p-3 text-left">Vaccine</th><th className="p-3 text-left">Vet Officer</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {vaccinationRecords.map(r => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="p-3">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="p-3 font-bold text-purple-700">{r.vaccineType}</td>
                        <td className="p-3 text-gray-500">{r.vetOfficer}</td>
                      </tr>
                    ))}
                    {vaccinationRecords.length === 0 && (
                      <tr><td colSpan={3} className="py-6 text-center text-gray-400 italic">No vaccination records found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
        </div>
      </div>
      )}

      {activeTab === 'heifer' && (
        <HeiferManagementRecord calf={calf} />
      )}
    </div>
  );
}
