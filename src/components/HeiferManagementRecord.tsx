import React, { useState, useEffect } from 'react';
import { CalfRecord, HeiferMilestoneRecord, HeiferHeatLog } from '../types';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Award, Calendar, CheckCircle2, Plus, Scale, Shield, Trash2, Heart, FileText, Download } from 'lucide-react';
import { motion } from 'motion/react';

interface HeiferManagementRecordProps {
  calf: CalfRecord;
}

const STAGES = [
  {
    key: 'birth',
    title: 'Birth (Day 0)',
    targetWeight: '35–40 kg',
    feedLog: ['4L colostrum within 6 hrs', 'Check colostrum quality'],
    vetLog: ['Dip navel in Iodine', 'Vit AD3E / Selenium']
  },
  {
    key: 'week2',
    title: 'Week 2',
    targetWeight: '45–50 kg',
    feedLog: ['6L milk daily', 'Introduce starter pellets'],
    vetLog: ['Dehorning/Disbudding', 'Check extra teats']
  },
  {
    key: 'weaning',
    title: 'Weaning (Month 3)',
    targetWeight: '90–100 kg',
    feedLog: ['Stop milk completely', 'Pellets & clean hay'],
    vetLog: ['Administer dewormer', 'Clostridial vaccine']
  },
  {
    key: 'month6',
    title: 'Month 6',
    targetWeight: '160–180 kg',
    feedLog: ['Pasture & silage ration', 'Grower pellets supplement'],
    vetLog: ['Foot & Mouth booster', 'Monitor skeletal frame']
  },
  {
    key: 'month12',
    title: 'Month 12',
    targetWeight: '280–300 kg',
    feedLog: ['Forage maintenance diet', 'High-phos mineral lick'],
    vetLog: ['Brucellosis screening', 'Routine deworming']
  },
  {
    key: 'month15',
    title: 'Month 15 (Bulling Heifer)',
    targetWeight: '340–360 kg',
    feedLog: ['Limit high-energy feeds', 'Target 60% adult weight'],
    vetLog: ['Soundness exam', 'Track first heat cycles']
  }
];

export default function HeiferManagementRecord({ calf }: HeiferManagementRecordProps) {
  const [milestones, setMilestones] = useState<Record<string, HeiferMilestoneRecord>>({});
  const [heatLogs, setHeatLogs] = useState<HeiferHeatLog[]>([]);

  // Form states for adding heat log
  const [heatDate, setHeatDate] = useState('');
  const [signsShown, setSignsShown] = useState('');
  const [inseminationInfo, setInseminationInfo] = useState('');
  const [pregCheckResult, setPregCheckResult] = useState('');
  const [isSubmittingHeat, setIsSubmittingHeat] = useState(false);

  useEffect(() => {
    // Fetch Milestones
    const qMilestones = query(collection(db, 'heifer_milestones'), where('calfId', '==', calf.id));
    const unsubMilestones = onSnapshot(qMilestones, (snapshot) => {
      const map: Record<string, HeiferMilestoneRecord> = {};
      snapshot.docs.forEach(d => {
        const data = d.data() as HeiferMilestoneRecord;
        map[data.stageKey] = { id: d.id, ...data };
      });
      setMilestones(map);
    }, (err) => console.warn("Milestones fetch notice:", err));

    // Fetch Heat Logs
    const qHeats = query(collection(db, 'heifer_heat_logs'), where('calfId', '==', calf.id));
    const unsubHeats = onSnapshot(qHeats, (snapshot) => {
      const logs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as HeiferHeatLog));
      logs.sort((a, b) => new Date(b.observedHeatDate).getTime() - new Date(a.observedHeatDate).getTime());
      setHeatLogs(logs);
    }, (err) => console.warn("Heat logs fetch notice:", err));

    return () => {
      unsubMilestones();
      unsubHeats();
    };
  }, [calf.id]);

  const handleUpdateMilestone = async (stageKey: string, actualWeight: string, actualDate: string, completed: boolean) => {
    try {
      const existing = milestones[stageKey];
      const payload = {
        calfId: calf.id,
        stageKey,
        actualWeight: actualWeight ? parseFloat(actualWeight) : null,
        actualDate: actualDate || null,
        completed,
        updatedAt: new Date().toISOString()
      };

      if (existing?.id) {
        await updateDoc(doc(db, 'heifer_milestones', existing.id), payload);
      } else {
        await addDoc(collection(db, 'heifer_milestones'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      console.error("Error updating milestone:", err);
    }
  };

  const handleAddHeatLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heatDate) return;
    setIsSubmittingHeat(true);
    try {
      await addDoc(collection(db, 'heifer_heat_logs'), {
        calfId: calf.id,
        observedHeatDate: heatDate,
        signsShown: signsShown.trim() || 'Standing heat, mucus discharge',
        inseminationDateSire: inseminationInfo.trim() || 'Pending',
        pregCheckDateResult: pregCheckResult.trim() || 'Pending',
        createdAt: serverTimestamp()
      });
      setHeatDate('');
      setSignsShown('');
      setInseminationInfo('');
      setPregCheckResult('');
    } catch (err) {
      console.error("Error adding heat log:", err);
    } finally {
      setIsSubmittingHeat(false);
    }
  };

  const handleDeleteHeatLog = async (logId: string) => {
    if (!confirm("Delete this heat/breeding log entry?")) return;
    try {
      await deleteDoc(doc(db, 'heifer_heat_logs', logId));
    } catch (err) {
      console.error("Error deleting heat log:", err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8 bg-white p-6 md:p-8 rounded-3xl border border-gray-100 shadow-sm font-sans">
      {/* Title & Action Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-100 pb-6">
        <div>
          <div className="flex items-center gap-2 text-green-700 font-bold text-xs uppercase tracking-widest mb-1">
            <Award size={16} /> Replacement Heifer Management Record
          </div>
          <h2 className="text-2xl md:text-3xl font-bold font-serif italic text-gray-900">
            Birth to Bulling Heifer Tracking Template
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Standardized growth, feeding, vaccination, and breeding progress from day 0 to bulling maturity.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-2 shadow-sm"
        >
          <Download size={16} /> Print / Export Record
        </button>
      </div>

      {/* Header Metadata Card */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 p-5 bg-gray-50 rounded-2xl border border-gray-200 text-xs">
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Heifer ID / Tag</span>
          <span className="font-bold text-gray-900 text-sm">#{calf.id.slice(-6).toUpperCase()}</span>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Gender</span>
          <span className="font-bold text-gray-900 text-sm">{calf.gender}</span>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Date of Birth</span>
          <span className="font-bold text-gray-900 text-sm">{new Date(calf.dateOfBirth).toLocaleDateString()}</span>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Dam (Mother ID)</span>
          <span className="font-bold text-gray-900 text-sm">#{calf.motherId ? calf.motherId.slice(-6).toUpperCase() : 'N/A'}</span>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Sire ID</span>
          <span className="font-bold text-gray-900 text-sm">{calf.sire || 'N/A'}</span>
        </div>
        <div>
          <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">Target Breeding Date</span>
          <span className="font-bold text-green-700 text-sm">
            {new Date(new Date(calf.dateOfBirth).getTime() + 15 * 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* STAGE / AGE GROWTH TRACKING TABLE */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-gray-900 font-serif italic flex items-center gap-2">
          <Scale size={20} className="text-green-700" /> Stage / Age Growth & Protocol Tracking
        </h3>

        <div className="overflow-x-auto border border-gray-200 rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-900 text-white uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3.5">Stage / Age</th>
                <th className="p-3.5">Target Wt</th>
                <th className="p-3.5">Actual Wt & Date</th>
                <th className="p-3.5">Feed Management Log</th>
                <th className="p-3.5">Health & Vet Actions</th>
                <th className="p-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-sans">
              {STAGES.map((stage) => {
                const record = milestones[stage.key] || {};
                const isCompleted = record.completed || false;

                return (
                  <tr key={stage.key} className={`hover:bg-gray-50 transition-colors ${isCompleted ? 'bg-green-50/40' : ''}`}>
                    <td className="p-3.5 font-bold text-gray-900 align-top">
                      {stage.title}
                    </td>
                    <td className="p-3.5 font-mono font-bold text-green-700 align-top whitespace-nowrap">
                      {stage.targetWeight}
                    </td>
                    <td className="p-3.5 align-top space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="kg"
                          defaultValue={record.actualWeight ?? ''}
                          onBlur={(e) => handleUpdateMilestone(stage.key, e.target.value, record.actualDate || '', isCompleted)}
                          className="w-20 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs font-mono font-bold"
                        />
                        <span className="text-xs text-gray-500 font-bold">kg</span>
                      </div>
                      <input
                        type="date"
                        defaultValue={record.actualDate || ''}
                        onChange={(e) => handleUpdateMilestone(stage.key, String(record.actualWeight || ''), e.target.value, isCompleted)}
                        className="w-full px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs"
                      />
                    </td>
                    <td className="p-3.5 align-top">
                      <ul className="space-y-1 text-xs text-gray-700">
                        {stage.feedLog.map((f, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-green-600 font-bold">•</span>
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-3.5 align-top">
                      <ul className="space-y-1 text-xs text-gray-700">
                        {stage.vetLog.map((v, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-red-600 font-bold">•</span>
                            <span>{v}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-3.5 text-center align-top">
                      <button
                        type="button"
                        onClick={() => handleUpdateMilestone(stage.key, String(record.actualWeight || ''), record.actualDate || '', !isCompleted)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 mx-auto ${
                          isCompleted
                            ? 'bg-green-600 text-white shadow-sm'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        {isCompleted ? 'Complete' : 'Pending'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* HEIFER HEAT & BREEDING LOG */}
      <div className="space-y-4 pt-4 border-t border-gray-100">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900 font-serif italic flex items-center gap-2">
              <Heart size={20} className="text-rose-600" /> Heifer Heat & Breeding Log
            </h3>
            <p className="text-xs text-gray-500">Track estrus cycles, AI/bull service dates, and pregnancy check results.</p>
          </div>
        </div>

        {/* Add Heat Log Form */}
        <form onSubmit={handleAddHeatLog} className="p-4 bg-gray-50 rounded-2xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Observed Heat Date *</label>
            <input
              type="date"
              required
              value={heatDate}
              onChange={(e) => setHeatDate(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-medium"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Signs Shown</label>
            <input
              type="text"
              placeholder="e.g. Standing heat, clear mucus"
              value={signsShown}
              onChange={(e) => setSignsShown(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Insemination Date / Sire</label>
            <input
              type="text"
              placeholder="e.g. AI / Bull ID #402"
              value={inseminationInfo}
              onChange={(e) => setInseminationInfo(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Preg Check Date / Result</label>
            <input
              type="text"
              placeholder="e.g. 60 Days: Positive"
              value={pregCheckResult}
              onChange={(e) => setPregCheckResult(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={isSubmittingHeat}
              className="w-full py-2.5 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
            >
              <Plus size={14} /> Add Log Entry
            </button>
          </div>
        </form>

        {/* Heat Logs Table */}
        <div className="overflow-x-auto border border-gray-200 rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-100 text-gray-700 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3">Observed Heat Date</th>
                <th className="p-3">Signs Shown</th>
                <th className="p-3">Insemination Date / Sire</th>
                <th className="p-3">Preg Check Date / Result</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-sans text-xs">
              {heatLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-3 font-bold text-gray-900">{new Date(log.observedHeatDate).toLocaleDateString()}</td>
                  <td className="p-3 text-gray-700">{log.signsShown}</td>
                  <td className="p-3 font-medium text-blue-700">{log.inseminationDateSire}</td>
                  <td className="p-3 font-bold text-green-700">{log.pregCheckDateResult}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleDeleteHeatLog(log.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                      title="Delete Entry"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {heatLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-400 italic">
                    No heat or breeding logs recorded yet. Use the form above to add entries.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
