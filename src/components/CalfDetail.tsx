import React, { useState, useEffect } from 'react';
import { CalfRecord, CalfMilkConsumptionRecord, VetRecord, VaccinationRecord } from '../types';
import { collection, addDoc, doc, query, where, orderBy, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { differenceInDays, differenceInWeeks, differenceInMonths } from 'date-fns';

interface CalfDetailProps {
  calf: CalfRecord;
  onBack: () => void;
}

export default function CalfDetail({ calf, onBack }: CalfDetailProps) {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'milk' | 'vet'>('milk');
  const [milkRecords, setMilkRecords] = useState<CalfMilkConsumptionRecord[]>([]);
  const [vetRecords, setVetRecords] = useState<VetRecord[]>([]);
  const [vaccinationRecords, setVaccinationRecords] = useState<VaccinationRecord[]>([]);

  const [editData, setEditData] = useState<any>({});

  useEffect(() => {
    const qMilk = query(collection(db, 'calf_milk_records'), where('calfId', '==', calf.id), /* orderBy('date', 'desc') */);
    const qVet = query(collection(db, 'vet_records'), where('cowId', '==', calf.id), /* orderBy('date', 'desc') */);
    const qVaccine = query(collection(db, 'vaccination_records'), where('cowId', '==', calf.id), /* orderBy('date', 'desc') */);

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
    <div className="space-y-6 p-6 bg-white rounded-3xl shadow-sm border border-gray-100">
      <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-900 mb-4">&larr; Back to Cow Profile</button>
      
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-bold font-serif italic text-gray-900">
            Calf Profile: {calf.gender}
          </h2>
          <p className="text-gray-500">
            Sire: {calf.sire} &bull; Born: {new Date(calf.dateOfBirth).toLocaleDateString()}
          </p>
        </div>
        <div className="text-right flex flex-col items-end">
           <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full font-bold text-sm">Age: {getAgeDisplay()}</span>
           <span className="text-sm font-medium text-gray-500 mt-2">Birth Wt: {calf.birthWeight} kg</span>
        </div>
      </div>

      <div className="flex justify-between items-center bg-gray-50 p-2 rounded-xl border border-gray-100">
        <div className="flex bg-gray-100 p-1 rounded-lg">
            <button onClick={() => setActiveTab('milk')} className={`px-4 py-2 rounded-lg ${activeTab === 'milk' ? 'bg-white shadow' : ''}`}>Milk Consumption</button>
            <button onClick={() => setActiveTab('vet')} className={`px-4 py-2 rounded-lg ${activeTab === 'vet' ? 'bg-white shadow' : ''}`}>Veterinary & Vaccines</button>
        </div>
      </div>

      {activeTab === 'milk' && (
      <div className="space-y-6">
          <h3 className="font-bold">Log Milk Consumption</h3>
          <form onSubmit={handleAddMilk} className="flex gap-2">
            <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border rounded p-2 text-sm" required />
            <input type="number" step="0.1" onChange={e => setEditData({...editData, volume: e.target.value})} className="border rounded p-2 text-sm w-32" placeholder="Volume (L)" required />
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-bold">Log Milk</button>
          </form>
          
          <h3 className="font-bold mt-8">Milk Consumption History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr><th className="p-2 text-left">Date</th><th className="p-2 text-right">Volume (L)</th><th className="p-2 text-left">Recorded By</th></tr>
              </thead>
              <tbody>
                {milkRecords.map(r => (
                  <tr key={r.id} className="border-b">
                    <td className="p-2">{new Date(r.date).toLocaleDateString()}</td>
                    <td className="p-2 text-right">{r.volume} L</td>
                    <td className="p-2">{r.recordedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>
      )}

      {activeTab === 'vet' && (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-bold mb-4">Add Vet Record</h3>
            <form onSubmit={handleAddVet} className="flex flex-col gap-2">
              <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border rounded p-2 text-sm" required />
              <input type="text" onChange={e => setEditData({...editData, diagnosis: e.target.value})} className="border rounded p-2 text-sm" placeholder="Diagnosis / Observation" required />
              <input type="text" onChange={e => setEditData({...editData, management: e.target.value})} className="border rounded p-2 text-sm" placeholder="Management / Treatment" required />
              <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vet Officer" required />
              <button type="submit" className="bg-red-600 text-white px-4 py-2 rounded text-sm font-bold">Add Vet Record</button>
            </form>
          </div>
          <div>
            <h3 className="font-bold mb-4">Add Vaccination</h3>
            <form onSubmit={handleAddVaccine} className="flex flex-col gap-2">
              <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border rounded p-2 text-sm" required />
              <input type="text" onChange={e => setEditData({...editData, vaccineType: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vaccine Type" required />
              <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vet Officer" required />
              <button type="submit" className="bg-purple-600 text-white px-4 py-2 rounded text-sm font-bold">Add Vaccination</button>
            </form>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            <div>
              <h3 className="font-bold mb-4">Treatment History</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Diagnosis</th><th className="p-2 text-left">Treatment</th></tr>
                  </thead>
                  <tbody>
                    {vetRecords.map(r => (
                      <tr key={r.id} className="border-b">
                        <td className="p-2">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="p-2">{r.diagnosis}</td>
                        <td className="p-2">{r.management}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <h3 className="font-bold mb-4">Vaccination History</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Vaccine</th><th className="p-2 text-left">Vet</th></tr>
                  </thead>
                  <tbody>
                    {vaccinationRecords.map(r => (
                      <tr key={r.id} className="border-b">
                        <td className="p-2">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="p-2">{r.vaccineType}</td>
                        <td className="p-2">{r.vetOfficer}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
        </div>
      </div>
      )}
    </div>
  );
}
