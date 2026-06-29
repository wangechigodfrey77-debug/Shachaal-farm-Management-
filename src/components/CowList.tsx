import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteDoc, doc } from 'firebase/firestore';
import { isSameDay } from 'date-fns';
import { db } from '../firebase';
import { Cow, LivestockEntry } from '../types';
import AddCowModal from './AddCowModal';

interface CowListProps {
  cows: Cow[];
  livestockRecords: LivestockEntry[];
  onSelect: (cow: Cow) => void;
  onAdd: () => void;
}

export default function CowList({ cows, livestockRecords, onSelect, onAdd }: CowListProps) {
  const [isAdding, setIsAdding] = useState(false);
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
          return (
          <div key={cow.id} onClick={() => onSelect(cow)} className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm cursor-pointer hover:shadow-md relative">
            <h4 className="font-bold">{cow.name}</h4>
            <p className="text-sm text-gray-500">{cow.breed || 'Unknown Breed'}</p>
            <p className="text-sm font-bold text-green-600 mt-2">Daily Yield: {dailyYield.toFixed(1)} L</p>
            <button type="button" onClick={(e) => handleDelete(e, cow.id)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-600">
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
