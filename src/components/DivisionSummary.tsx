import React from 'react';
import { ChevronRight, Download } from 'lucide-react';

export default function DivisionSummary({ division, onSelect, onDownload }: { division: string, onSelect: () => void, onDownload?: () => void }) {
  return (
    <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={onSelect}>
      <div className="flex justify-between items-start">
        <h3 className="text-lg font-bold text-gray-900">{division}</h3>
        {onDownload && (
          <button onClick={(e) => { e.stopPropagation(); onDownload(); }} className="p-2 text-gray-400 hover:text-indigo-600">
            <Download size={16} />
          </button>
        )}
      </div>
      <p className="text-gray-500 text-sm">Click for detailed report</p>
      <ChevronRight className="mt-2 text-gray-400" />
    </div>
  );
}
