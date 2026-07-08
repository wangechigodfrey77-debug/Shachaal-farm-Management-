import React, { useState, useEffect } from 'react';
import { Cow, CowMilkRecord, CowFeedRecord, InseminationRecord, VetRecord, VaccinationRecord, CalfRecord } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { collection, addDoc, updateDoc, doc, query, where, orderBy, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Pencil, Save, X, Download } from 'lucide-react';
import { exportCowProfileToPDF } from '../lib/export';
import CalfDetail from './CalfDetail';

interface CowDetailProps {
  cow: Cow;
  onBack: () => void;
}

export default function CowDetail({ cow, onBack }: CowDetailProps) {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'production' | 'vet' | 'calf'>('production');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCalf, setSelectedCalf] = useState<CalfRecord | null>(null);
  
  // ... (existing state for logs) ...
  const [milkVolume, setMilkVolume] = useState('');
  const [feedQuantity, setFeedQuantity] = useState('');
  const [feedType, setFeedType] = useState('Hay');
  const [milkRecords, setMilkRecords] = useState<CowMilkRecord[]>([]);
  const [feedRecords, setFeedRecords] = useState<CowFeedRecord[]>([]);
  const [inseminationRecords, setInseminationRecords] = useState<InseminationRecord[]>([]);
  const [vetRecords, setVetRecords] = useState<VetRecord[]>([]);
  const [vaccinationRecords, setVaccinationRecords] = useState<VaccinationRecord[]>([]);
  const [calfRecords, setCalfRecords] = useState<CalfRecord[]>([]);
  const [quickLogCalfId, setQuickLogCalfId] = useState<string | null>(null);
  const [quickLogVolume, setQuickLogVolume] = useState('');

  // Add state for editing forms
  const [editData, setEditData] = useState<any>({});

  // ... (useEffect for snapshots same as before) ...
  useEffect(() => {
    const qMilk = query(collection(db, 'cow_milk_records'), where('cowId', '==', cow.id), orderBy('date', 'desc'));
    const qFeed = query(collection(db, 'cow_feed_records'), where('cowId', '==', cow.id), orderBy('date', 'desc'));
    const qInsem = query(collection(db, 'insemination_records'), where('cowId', '==', cow.id), orderBy('dateServed', 'desc'));
    const qVet = query(collection(db, 'vet_records'), where('cowId', '==', cow.id), orderBy('date', 'desc'));
    const qVaccine = query(collection(db, 'vaccination_records'), where('cowId', '==', cow.id), orderBy('date', 'desc'));
    const qCalf = query(collection(db, 'calf_records'), where('motherId', '==', cow.id));

    const unsubMilk = onSnapshot(qMilk, (snapshot) => setMilkRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as CowMilkRecord))), (error) => console.error('Snapshot error (cow milk):', error));
    const unsubFeed = onSnapshot(qFeed, (snapshot) => setFeedRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as CowFeedRecord))), (error) => console.error('Snapshot error (cow feed):', error));
    const unsubInsem = onSnapshot(qInsem, (snapshot) => setInseminationRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as InseminationRecord))), (error) => console.error('Snapshot error (cow insem):', error));
    const unsubVet = onSnapshot(qVet, (snapshot) => setVetRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VetRecord))), (error) => console.error('Snapshot error (cow vet):', error));
    const unsubVaccine = onSnapshot(qVaccine, (snapshot) => setVaccinationRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VaccinationRecord))), (error) => console.error('Snapshot error (cow vaccine):', error));
    const unsubCalf = onSnapshot(qCalf, snapshot => {
      const records = snapshot.docs.map(d => ({id: d.id, ...d.data()} as CalfRecord));
      records.sort((a, b) => new Date(b.dateOfBirth).getTime() - new Date(a.dateOfBirth).getTime());
      setCalfRecords(records);
    });

    return () => { unsubMilk(); unsubFeed(); unsubInsem(); unsubVet(); unsubVaccine(); unsubCalf(); };
  }, [cow.id]);

  const handleUpdate = async (collectionName: string, id: string, data: any) => {
    await updateDoc(doc(db, collectionName, id), data);
    setEditingId(null);
  };

  const handleLogMilk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const milkData = { cowId: cow.id, date: new Date().toISOString(), volume: parseFloat(milkVolume), recordedBy: profile.displayName || profile.email || 'Unknown', createdAt: serverTimestamp() };
    await addDoc(collection(db, 'cow_milk_records'), milkData);
    await addDoc(collection(db, 'production_livestock'), { ...milkData, milkVolume: milkData.volume, feedConsumed: 0 });
    setMilkVolume('');
  };

  const handleLogFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'cow_feed_records'), { cowId: cow.id, date: new Date().toISOString(), feedType, quantity: parseFloat(feedQuantity), recordedBy: profile.displayName || profile.email || 'Unknown', createdAt: serverTimestamp() });
    setFeedQuantity('');
  };

  const handleLogInsemination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'insemination_records'), { cowId: cow.id, dateInHeat: editData.dateInHeat, dateServed: editData.dateServed || new Date().toISOString(), breedServed: editData.breedServed || 'Unknown', mode: editData.mode || 'AI', vetOfficer: editData.vetOfficer || 'Staff', remarksAfter21Days: '', createdAt: serverTimestamp() });
    setEditData({});
  };

  const handleLogVet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'vet_records'), { cowId: cow.id, date: editData.date || new Date().toISOString(), diagnosis: editData.diagnosis || 'Checkup', management: editData.management || 'None', vetOfficer: editData.vetOfficer || 'Staff', createdAt: serverTimestamp() });
    setEditData({});
  };

  const handleLogVaccination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'vaccination_records'), { cowId: cow.id, date: editData.date || new Date().toISOString(), vaccineType: editData.vaccineType || 'Unknown', vetOfficer: editData.vetOfficer || 'Staff', createdAt: serverTimestamp() });
    setEditData({});
  };

  const handleLogCalf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await addDoc(collection(db, 'calf_records'), {
      motherId: cow.id,
      dateOfBirth: editData.dateOfBirth || new Date().toISOString(),
      gender: editData.gender || 'Unknown',
      sire: editData.sire || 'Unknown',
      birthWeight: parseFloat(editData.birthWeight) || 0,
      status: 'Calf',
      createdAt: serverTimestamp()
    });
    setEditData({});
  };

  const handleQuickLogMilkSubmit = async (calfId: string) => {
    if (!quickLogVolume || isNaN(parseFloat(quickLogVolume))) return;
    
    if (!profile) return;
    await addDoc(collection(db, 'calf_milk_records'), {
      calfId,
      date: new Date().toISOString(),
      volume: parseFloat(quickLogVolume),
      recordedBy: profile.displayName || profile.email || 'Unknown',
      createdAt: serverTimestamp()
    });
    setQuickLogCalfId(null);
    setQuickLogVolume('');
  };

  const handleTransitionCalf = async (calfId: string, transitionTo: string) => {
    // Determine the type: Heifer/Bull or Cow
    await updateDoc(doc(db, 'calf_records', calfId), {
      status: 'Transitioned',
      transitionDate: new Date().toISOString()
    });
    
    // Create new cow entry
    const calf = calfRecords.find(c => c.id === calfId);
    if (calf) {
      await addDoc(collection(db, 'cows'), {
        name: `Calf of ${cow.name}`,
        tagNumber: `C-${calfId.slice(0, 4).toUpperCase()}`,
        breed: cow.breed || 'Unknown',
        status: 'active',
        calfSex: calf.gender,
        createdAt: serverTimestamp()
      });
    }
  };

  if (selectedCalf) {
    return <CalfDetail calf={selectedCalf} onBack={() => setSelectedCalf(null)} />;
  }

  return (
    <div className="space-y-6 p-6 bg-white rounded-3xl shadow-sm border border-gray-100">
      <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-900 mb-4">&larr; Back</button>
      
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold font-serif">{cow.name} ({cow.tagNumber})</h2>
        <button onClick={() => exportCowProfileToPDF(cow, milkRecords, feedRecords, inseminationRecords, vetRecords, vaccinationRecords, calfRecords)} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium">
            <Download size={16} /> Download Profile
        </button>
        <div className="flex bg-gray-100 p-1 rounded-lg">
            <button onClick={() => setActiveTab('production')} className={`px-4 py-2 rounded-lg ${activeTab === 'production' ? 'bg-white shadow' : ''}`}>Production</button>
            <button onClick={() => setActiveTab('vet')} className={`px-4 py-2 rounded-lg ${activeTab === 'vet' ? 'bg-white shadow' : ''}`}>Veterinary</button>
            <button onClick={() => setActiveTab('calf')} className={`px-4 py-2 rounded-lg ${activeTab === 'calf' ? 'bg-white shadow' : ''}`}>Calf</button>
        </div>
      </div>

      {activeTab === 'production' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={milkRecords.map(m => ({ date: new Date(m.date).toLocaleDateString(), milk: m.volume, feed: feedRecords.find(f => new Date(f.date).toLocaleDateString() === new Date(m.date).toLocaleDateString())?.quantity || 0 })).reverse()}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <Tooltip />
                            <Line type="monotone" dataKey="milk" stroke="#2563eb" />
                            <Line type="monotone" dataKey="feed" stroke="#16a34a" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold mb-2">Log Milk</h3>
                    <form onSubmit={handleLogMilk} className="flex gap-2">
                        <input type="number" value={milkVolume} onChange={e => setMilkVolume(e.target.value)} className="border rounded p-2 text-sm flex-grow" placeholder="Milk Volume (L)" />
                        <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded text-sm font-bold">Log Milk</button>
                    </form>
                    
                    <h3 className="font-bold mb-2 mt-4">Log Feed</h3>
                    <form onSubmit={handleLogFeed} className="flex gap-2">
                        <input type="text" value={feedType} onChange={e => setFeedType(e.target.value)} className="border rounded p-2 text-sm flex-grow" placeholder="Feed Type" />
                        <input type="number" value={feedQuantity} onChange={e => setFeedQuantity(e.target.value)} className="border rounded p-2 text-sm w-24" placeholder="Kg" />
                        <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded text-sm font-bold">Log Feed</button>
                    </form>
                </div>
            </div>
            <div className="overflow-y-auto h-80 text-sm">
                <table className="w-full">
                    <thead className="sticky top-0 bg-white"><tr><th className="text-left">Date</th><th className="text-right">Milk</th><th className="text-right">Feed</th></tr></thead>
                    <tbody>
                        {milkRecords.map(m => (
                            <tr key={m.id} className="border-b">
                                <td>{new Date(m.date).toLocaleDateString()}</td>
                                <td className="text-right">{m.volume}L</td>
                                <td className="text-right">{feedRecords.find(f => new Date(f.date).toLocaleDateString() === new Date(m.date).toLocaleDateString())?.quantity || 0}Kg</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      )}

      {activeTab === 'vet' && (
        <div className="space-y-6">
        <h3 className="font-bold">Insemination Records</h3>
        <div className="flex gap-2">
            <input type="date" onChange={e => setEditData({...editData, dateInHeat: e.target.value})} className="border rounded p-2 text-sm" placeholder="Date in Heat" />
            <button onClick={handleLogInsemination} className="bg-purple-600 text-white px-4 py-2 rounded text-sm">Log Insemination</button>
        </div>
        <table className="w-full text-sm">
            <thead><tr><th>Date In Heat</th><th>Date Served</th><th>Breed</th><th>Mode</th><th>Vet</th><th></th></tr></thead>
            <tbody>
                {inseminationRecords.map(r => (
                  <tr key={r.id}>
                    {editingId === r.id ? (
                      <>
                        <td><input type="date" defaultValue={r.dateInHeat.split('T')[0]} onChange={e => setEditData({...editData, dateInHeat: e.target.value})} /></td>
                        <td><input type="date" defaultValue={r.dateServed.split('T')[0]} onChange={e => setEditData({...editData, dateServed: e.target.value})} /></td>
                        <td><input defaultValue={r.breedServed} onChange={e => setEditData({...editData, breedServed: e.target.value})} /></td>
                        <td><select defaultValue={r.mode} onChange={e => setEditData({...editData, mode: e.target.value})}><option>bull</option><option>AI</option></select></td>
                        <td><input defaultValue={r.vetOfficer} onChange={e => setEditData({...editData, vetOfficer: e.target.value})} /></td>
                        <td><button onClick={() => handleUpdate('insemination_records', r.id, editData)}><Save className="w-4 h-4 text-green-600"/></button></td>
                      </>
                    ) : (
                      <>
                        <td>{new Date(r.dateInHeat).toLocaleDateString()}</td>
                        <td>{new Date(r.dateServed).toLocaleDateString()}</td>
                        <td>{r.breedServed}</td><td>{r.mode}</td><td>{r.vetOfficer}</td>
                        <td><button onClick={() => {setEditingId(r.id); setEditData(r)}}><Pencil className="w-4 h-4"/></button></td>
                      </>
                    )}
                  </tr>
                ))}
            </tbody>
        </table>
        
        <h3 className="font-bold">Other Vet Services</h3>
        <div className="flex gap-2">
            <input type="text" onChange={e => setEditData({...editData, diagnosis: e.target.value})} className="border rounded p-2 text-sm" placeholder="Diagnosis" />
            <input type="text" onChange={e => setEditData({...editData, management: e.target.value})} className="border rounded p-2 text-sm" placeholder="Management" />
            <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vet Officer" />
            <button onClick={handleLogVet} className="bg-purple-600 text-white px-4 py-2 rounded text-sm">Log Service</button>
        </div>
        <table className="w-full text-sm">
            <thead><tr><th>Date</th><th>Diagnosis</th><th>Management</th><th>Vet</th><th></th></tr></thead>
            <tbody>
                {vetRecords.map(r => (
                  <tr key={r.id}>
                    {editingId === r.id ? (
                      <>
                        <td><input type="date" defaultValue={r.date.split('T')[0]} onChange={e => setEditData({...editData, date: e.target.value})} /></td>
                        <td><input defaultValue={r.diagnosis} onChange={e => setEditData({...editData, diagnosis: e.target.value})} /></td>
                        <td><input defaultValue={r.management} onChange={e => setEditData({...editData, management: e.target.value})} /></td>
                        <td><input defaultValue={r.vetOfficer} onChange={e => setEditData({...editData, vetOfficer: e.target.value})} /></td>
                        <td><button onClick={() => handleUpdate('vet_records', r.id, editData)}><Save className="w-4 h-4 text-green-600"/></button></td>
                      </>
                    ) : (
                      <>
                        <td>{new Date(r.date).toLocaleDateString()}</td>
                        <td>{r.diagnosis}</td>
                        <td>{r.management}</td>
                        <td>{r.vetOfficer}</td>
                        <td><button onClick={() => {setEditingId(r.id); setEditData(r)}}><Pencil className="w-4 h-4"/></button></td>
                      </>
                    )}
                  </tr>
                ))}
            </tbody>
        </table>

        <h3 className="font-bold">Vaccination Schedule</h3>
        <div className="flex gap-2">
            <input type="date" onChange={e => setEditData({...editData, date: e.target.value})} className="border rounded p-2 text-sm" />
            <input type="text" onChange={e => setEditData({...editData, vaccineType: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vaccine Type" />
            <input type="text" onChange={e => setEditData({...editData, vetOfficer: e.target.value})} className="border rounded p-2 text-sm" placeholder="Vet Officer" />
            <button onClick={handleLogVaccination} className="bg-purple-600 text-white px-4 py-2 rounded text-sm">Log Vaccine</button>
        </div>
        <table className="w-full text-sm">
            <thead><tr><th>Date</th><th>Vaccine Type</th><th>Vet</th></tr></thead>
            <tbody>
                {vaccinationRecords.map(r => (
                    <tr key={r.id}>
                        <td>{new Date(r.date).toLocaleDateString()}</td>
                        <td>{r.vaccineType}</td>
                        <td>{r.vetOfficer}</td>
                    </tr>
                ))}
            </tbody>
        </table>
      </div>
      )}

      {activeTab === 'calf' && (
        <div className="space-y-6">
          <h3 className="font-bold">Log New Calf</h3>
          <form onSubmit={handleLogCalf} className="flex flex-wrap gap-2">
            <input type="date" onChange={e => setEditData({...editData, dateOfBirth: e.target.value})} className="border rounded p-2 text-sm" required />
            <select onChange={e => setEditData({...editData, gender: e.target.value})} className="border rounded p-2 text-sm" required>
              <option value="">Select Gender</option>
              <option value="Female">Female (Heifer)</option>
              <option value="Male">Male (Bull)</option>
            </select>
            <input type="text" onChange={e => setEditData({...editData, sire: e.target.value})} className="border rounded p-2 text-sm" placeholder="Sire (Bull) Name/Tag" />
            <input type="number" step="0.1" onChange={e => setEditData({...editData, birthWeight: e.target.value})} className="border rounded p-2 text-sm w-32" placeholder="Birth Wt (kg)" />
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-bold">Add Calf</button>
          </form>

          <h3 className="font-bold mt-8">Calf History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-2 text-left">Date of Birth</th>
                  <th className="p-2 text-left">Gender</th>
                  <th className="p-2 text-left">Sire</th>
                  <th className="p-2 text-right">Birth Wt.</th>
                  <th className="p-2 text-left">Status</th>
                  <th className="p-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {calfRecords.map(r => (
                  <tr key={r.id} className="border-b">
                    <td className="p-2">{new Date(r.dateOfBirth).toLocaleDateString()}</td>
                    <td className="p-2">{r.gender}</td>
                    <td className="p-2">{r.sire}</td>
                    <td className="p-2 text-right">{r.birthWeight} kg</td>
                    <td className="p-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        r.status === 'Calf' ? 'bg-yellow-100 text-yellow-800' :
                        r.status === 'Weaned' ? 'bg-blue-100 text-blue-800' :
                        r.status === 'Transitioned' ? 'bg-green-100 text-green-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="p-2 text-right">
                      <div className="flex justify-end gap-2 items-center flex-wrap">
                        {r.status !== 'Transitioned' && (
                          <>
                            {quickLogCalfId === r.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  step="0.1"
                                  value={quickLogVolume}
                                  onChange={(e) => setQuickLogVolume(e.target.value)}
                                  className="w-16 px-2 py-1 text-xs border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder="Vol"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleQuickLogMilkSubmit(r.id)}
                                  className="text-xs bg-blue-600 text-white px-2 py-1.5 rounded-lg hover:bg-blue-700 font-bold transition-colors"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => { setQuickLogCalfId(null); setQuickLogVolume(''); }}
                                  className="text-xs bg-gray-100 text-gray-600 px-2 py-1.5 rounded-lg hover:bg-gray-200 font-bold transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button 
                                onClick={() => setQuickLogCalfId(r.id)} 
                                className="text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-100 font-bold transition-colors"
                              >
                                Log Milk
                              </button>
                            )}
                            <button 
                              onClick={() => setSelectedCalf(r)} 
                              className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-lg hover:bg-indigo-100 font-bold transition-colors"
                            >
                              View Profile
                            </button>
                            <button 
                              onClick={() => handleTransitionCalf(r.id, r.gender === 'Female' ? 'Cow' : 'Bull')} 
                              className="text-xs bg-green-50 text-green-600 px-3 py-1.5 rounded-lg hover:bg-green-100 font-bold transition-colors"
                            >
                              Transition to {r.gender === 'Female' ? 'Cow' : 'Adult'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {calfRecords.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-gray-500">No calf records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
