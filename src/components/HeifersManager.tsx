import React, { useState, useEffect } from 'react';
import { CalfRecord } from '../types';
import { collection, onSnapshot, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Award, Plus, Search, Calendar, Scale, ChevronRight, Shield, Heart } from 'lucide-react';
import { motion } from 'motion/react';
import HeiferManagementRecord from './HeiferManagementRecord';
import { differenceInDays, differenceInMonths } from 'date-fns';

const DEFAULT_HEIFERS: CalfRecord[] = [
  {
    id: 'default_heifer_1',
    motherId: 'cow_01',
    dateOfBirth: '2025-05-10',
    gender: 'Female',
    sire: 'Holstein Bull #402',
    birthWeight: 38,
    status: 'Weaned',
    notes: 'High genetic merit replacement heifer from top milking dam.',
    createdAt: new Date().toISOString()
  },
  {
    id: 'default_heifer_2',
    motherId: 'cow_03',
    dateOfBirth: '2025-02-14',
    gender: 'Female',
    sire: 'Friesian Elite #88',
    birthWeight: 41,
    status: 'Calf',
    notes: 'Exhibiting excellent skeletal frame and growth rate.',
    createdAt: new Date().toISOString()
  }
];

export default function HeifersManager() {
  const [heifers, setHeifers] = useState<CalfRecord[]>([]);
  const [selectedHeifer, setSelectedHeifer] = useState<CalfRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Form state
  const [formTag, setFormTag] = useState('');
  const [formBreed, setFormBreed] = useState('Friesian');
  const [formDob, setFormDob] = useState(new Date().toISOString().split('T')[0]);
  const [formBirthWeight, setFormBirthWeight] = useState<number>(38);
  const [formDam, setFormDam] = useState('');
  const [formSire, setFormSire] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'calf_records'), (snapshot) => {
      if (snapshot.empty) {
        setHeifers(DEFAULT_HEIFERS);
      } else {
        const loaded = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        } as CalfRecord));
        setHeifers(loaded);
      }
    }, (err) => {
      console.warn("Calf records sync notice:", err);
      setHeifers(DEFAULT_HEIFERS);
    });

    return () => unsub();
  }, []);

  const handleAddHeifer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const newDocRef = doc(collection(db, 'calf_records'));
      const newHeifer: CalfRecord = {
        id: newDocRef.id,
        motherId: formDam.trim() || 'General Dam',
        dateOfBirth: formDob,
        gender: 'Female',
        sire: formSire.trim() || 'Selected AI Sire',
        birthWeight: Number(formBirthWeight) || 38,
        status: 'Calf',
        notes: formNotes.trim() || 'Replacement heifer tracking profile.',
        createdAt: new Date().toISOString()
      };
      await setDoc(newDocRef, { ...newHeifer, serverTimestamp: serverTimestamp() });
      setShowAddModal(false);
      setSelectedHeifer(newHeifer);
      setFormTag('');
      setFormNotes('');
    } catch (err) {
      console.error("Error adding heifer:", err);
      alert("Failed to create heifer profile.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredHeifers = heifers.filter(h => 
    h.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    h.sire.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (h.notes && h.notes.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (selectedHeifer) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedHeifer(null)}
          className="text-xs font-bold text-gray-500 hover:text-gray-900 flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all w-fit"
        >
          &larr; Back to Replacement Heifers List
        </button>
        <HeiferManagementRecord calf={selectedHeifer} />
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-green-700 font-bold text-xs uppercase tracking-widest mb-1">
            <Award size={16} /> Replacement Heifer Management
          </div>
          <h2 className="text-2xl font-bold font-serif italic text-gray-900">
            Birth to Bulling Heifer Tracking Center
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Monitor growth stages, target vs. actual weights, feed protocols, health actions, and heat/breeding logs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search heifers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium outline-none focus:ring-2 focus:ring-green-600 w-60"
            />
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-green-700 hover:bg-green-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center gap-2 whitespace-nowrap"
          >
            <Plus size={16} /> Add Heifer / Calf
          </button>
        </div>
      </div>

      {/* Heifers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredHeifers.map((heifer) => {
          const dob = new Date(heifer.dateOfBirth);
          const ageDays = differenceInDays(new Date(), dob);
          const ageMonths = differenceInMonths(new Date(), dob);
          const targetBreedingDate = new Date(dob.getTime() + 15 * 30 * 24 * 60 * 60 * 1000);

          return (
            <div
              key={heifer.id}
              onClick={() => setSelectedHeifer(heifer)}
              className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="px-2.5 py-1 bg-green-50 text-green-700 font-mono text-xs font-bold rounded-lg border border-green-200">
                    ID: #{heifer.id.slice(-6).toUpperCase()}
                  </span>
                  <h3 className="text-lg font-bold text-gray-900 mt-2 font-serif italic">
                    {heifer.gender} Heifer
                  </h3>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">Sire: {heifer.sire}</p>
                </div>

                <div className="text-right">
                  <span className="text-xs font-black uppercase text-gray-400 block">Age</span>
                  <span className="text-sm font-bold text-gray-900 font-mono">
                    {ageMonths >= 1 ? `${ageMonths} Months` : `${ageDays} Days`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 py-3 border-y border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Birth Wt</span>
                  <span className="font-mono font-bold text-gray-800">{heifer.birthWeight} kg</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Target Breeding</span>
                  <span className="font-mono font-bold text-green-700">{targetBreedingDate.toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-gray-500 italic truncate max-w-[200px]">
                  {heifer.notes || 'Standard protocol active'}
                </span>
                <span className="p-2 bg-gray-50 group-hover:bg-green-700 group-hover:text-white text-gray-600 rounded-xl transition-all">
                  <ChevronRight size={16} />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {filteredHeifers.length === 0 && (
        <div className="bg-white p-12 rounded-3xl text-center border border-gray-100 shadow-sm space-y-3">
          <Award className="mx-auto text-gray-300" size={48} />
          <h3 className="text-lg font-bold text-gray-800">No replacement heifers found</h3>
          <p className="text-xs text-gray-500">Click "Add Heifer / Calf" above to begin tracking a new heifer's growth and breeding milestones.</p>
        </div>
      )}

      {/* ADD HEIFER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 space-y-6 shadow-2xl border border-gray-100">
            <div className="flex justify-between items-center border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-green-50 text-green-700 rounded-2xl">
                  <Award size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Add Replacement Heifer</h3>
                  <p className="text-xs text-gray-500">Initialize birth-to-bulling growth tracking record.</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-2xl transition-all"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleAddHeifer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Breed</label>
                  <input
                    type="text"
                    value={formBreed}
                    onChange={(e) => setFormBreed(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={formDob}
                    onChange={(e) => setFormDob(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Birth Weight (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={formBirthWeight}
                    onChange={(e) => setFormBirthWeight(Number(e.target.value))}
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Dam (Mother ID)</label>
                  <input
                    type="text"
                    value={formDam}
                    onChange={(e) => setFormDam(e.target.value)}
                    placeholder="e.g. Cow #102"
                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Sire (Father ID / Bull)</label>
                <input
                  type="text"
                  value={formSire}
                  onChange={(e) => setFormSire(e.target.value)}
                  placeholder="e.g. Holstein Elite #402"
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Notes & Genetics</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. Selected for dairy replacement herd due to high butterfat genetics."
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-600"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-green-700 hover:bg-green-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
                >
                  <Plus size={16} /> {isSubmitting ? 'Saving...' : 'Create Heifer Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
