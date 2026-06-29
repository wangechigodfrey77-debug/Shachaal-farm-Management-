import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Plus } from 'lucide-react';
import { motion } from 'motion/react';

interface AddCowModalProps {
  onClose: () => void;
}

export default function AddCowModal({ onClose }: AddCowModalProps) {
  const [name, setName] = useState('');
  const [tagNumber, setTagNumber] = useState('');
  const [breed, setBreed] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoc(collection(db, 'cows'), {
      name,
      tagNumber,
      breed,
      status: 'active',
      createdAt: new Date().toISOString()
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-6 rounded-3xl w-full max-w-sm">
            <h3 className="font-bold mb-4">Add New Cow</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
                <input required placeholder="Name" value={name} onChange={e => setName(e.target.value)} className="w-full p-2 border rounded" />
                <input required placeholder="Tag Number" value={tagNumber} onChange={e => setTagNumber(e.target.value)} className="w-full p-2 border rounded" />
                <input required placeholder="Breed" value={breed} onChange={e => setBreed(e.target.value)} className="w-full p-2 border rounded" />
                <button type="submit" className="w-full p-2 bg-green-600 text-white rounded">Save</button>
            </form>
        </motion.div>
    </div>
  );
}
