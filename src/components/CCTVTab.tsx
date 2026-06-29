import React from 'react';
import { Camera } from 'lucide-react';

export default function CCTVTab() {
  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight italic font-serif">Live CCTV Feed</h2>
          <p className="text-sm text-gray-500">Monitor your farm operations in real-time.</p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((id) => (
          <div key={id} className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900">Camera Feed {id}</h3>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-[10px] font-black uppercase tracking-widest text-green-600">Live</span>
              </div>
            </div>
            <div className="aspect-video bg-gray-900 rounded-xl flex items-center justify-center">
              <Camera className="text-gray-700" size={48} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
