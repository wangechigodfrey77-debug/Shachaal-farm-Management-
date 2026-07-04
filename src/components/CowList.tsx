import React, { useState, useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteDoc, doc, collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { isSameDay, differenceInDays, differenceInWeeks, differenceInMonths } from 'date-fns';
import { db } from '../firebase';
import { Cow, LivestockEntry, CalfRecord, InseminationRecord } from '../types';
import AddCowModal from './AddCowModal';

interface CowListProps {
  cows: Cow[];
  livestockRecords: LivestockEntry[];
  onSelect: (cow: Cow) => void;
  onAdd: () => void;
}

export default function CowList({ cows, livestockRecords, onSelect, onAdd }: CowListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [calfRecords, setCalfRecords] = useState<CalfRecord[]>([]);
  const [insemRecords, setInsemRecords] = useState<InseminationRecord[]>([]);

  useEffect(() => {
    const unsubCalves = onSnapshot(collection(db, 'calf_records'), (snapshot) => {
      const records = snapshot.docs.map(d => ({id: d.id, ...d.data()} as CalfRecord));
      records.sort((a, b) => new Date(b.dateOfBirth).getTime() - new Date(a.dateOfBirth).getTime());
      setCalfRecords(records);
    }, (error) => console.error('Snapshot error:', error));
    const unsubInsem = onSnapshot(collection(db, 'insemination_records'), (snapshot) => {
      const records = snapshot.docs.map(d => ({id: d.id, ...d.data()} as InseminationRecord));
      records.sort((a, b) => new Date(b.dateServed).getTime() - new Date(a.dateServed).getTime());
      setInsemRecords(records);
    }, (error) => console.error('Snapshot error:', error));
    return () => { unsubCalves(); unsubInsem(); };
  }, []);

  const today = new Date();

  const getDailyYield = (cowId: string) => {
    return (livestockRecords || [])
      .filter(l => l.cowId === cowId && isSameDay(new Date(l.date), today))
      .reduce((sum, l) => sum + l.milkVolume, 0);
  };

  const handleDelete = async (e: React.MouseEvent, cowId: string) => {
    e.stopPropagation();
    console.log("Delete button clicked for:", cowId);
    if (window.confirm('Are you sure you want to delete this cow?')) {
        try {
            await deleteDoc(doc(db, 'cows', cowId));
        } catch (error) {
            console.error("Error deleting cow:", error);
            alert(`Failed to delete cow: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
  };

  return (
    <div className="space-y-4">
        <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold font-serif italic">Livestock Summary</h3>
            <button onClick={() => setIsAdding(true)} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium">Add Cow</button>
        </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cows.map((cow) => {
          const dailyYield = getDailyYield(cow.id);
          
          // Get latest calf
          const cowCalves = calfRecords.filter(r => r.motherId === cow.id && r.status === 'Calf');
          const latestCalf = cowCalves[0];
          let calfAge = null;
          if (latestCalf) {
            const dob = new Date(latestCalf.dateOfBirth);
            const days = differenceInDays(today, dob);
            if (days < 14) calfAge = `${days}d`;
            else if (days < 56) calfAge = `${differenceInWeeks(today, dob)}w`;
            else calfAge = `${differenceInMonths(today, dob)}mo`;
          }

          // Get gestation
          const cowInsem = insemRecords.filter(r => r.cowId === cow.id);
          const latestInsem = cowInsem[0];
          let gestationWeeks = null;
          if (latestInsem) {
            const insemDate = new Date(latestInsem.dateServed);
            const weeks = differenceInWeeks(today, insemDate);
            // If she hasn't given birth since this insemination, and it's less than 42 weeks
            if (weeks > 0 && weeks < 42 && (!latestCalf || new Date(latestCalf.dateOfBirth) < insemDate)) {
               gestationWeeks = weeks;
            }
          }

          return (
          <div key={cow.id} onClick={() => onSelect(cow)} className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm cursor-pointer hover:shadow-md relative overflow-hidden">
            {calfAge && (
               <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-900 text-xs font-bold px-3 py-1 rounded-bl-xl shadow-sm">
                 Calf: {calfAge}
               </div>
            )}
            <h4 className="font-bold">{cow.name}</h4>
            <div className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                <span>{cow.breed || 'Unknown Breed'}</span>
                {gestationWeeks && (
                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-md text-[10px] font-bold">
                        Gest: {gestationWeeks} wks
                    </span>
                )}
            </div>
            <p className="text-sm font-bold text-green-600 mt-3">Daily Yield: {dailyYield.toFixed(1)} L</p>
            <button type="button" onClick={(e) => handleDelete(e, cow.id)} className="absolute bottom-4 right-4 p-2 text-gray-400 hover:text-red-600">
                <Trash2 size={18} />
            </button>
          </div>
          );
        })}
      </div>
      {isAdding && <AddCowModal onClose={() => setIsAdding(false)} />}
    </div>
  );
}
