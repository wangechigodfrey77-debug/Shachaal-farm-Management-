import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Users, 
  CheckSquare, 
  Calendar, 
  Clock, 
  Plus, 
  MoreVertical,
  Circle,
  CheckCircle2,
  AlertCircle,
  Trash2,
  KeyRound,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, addDoc, setDoc, getDocs, where, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Task, UserProfile, OperationType, UserRole } from '../types';
import { handleFirestoreError } from '../lib/firestoreUtils';

export default function WorkersTab() {
  const { user, profile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workers, setWorkers] = useState<UserProfile[]>([]);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isAddingWorker, setIsAddingWorker] = useState(false);
  const [resettingUser, setResettingUser] = useState<UserProfile | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  
  // New Worker Form
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerUsername, setNewWorkerUsername] = useState('');
  const [newWorkerEmail, setNewWorkerEmail] = useState('');
  const [newWorkerPassword, setNewWorkerPassword] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState<UserRole>('Worker');

  // Reset Password Form
  const [newPassword, setNewPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    if (!user) return;
    // Tasks subscription
    const qTasks = query(collection(db, 'tasks'), orderBy('dueDate', 'asc'));
    const unsubTasks = onSnapshot(qTasks, (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
    });

    // Real-time Workers subscription
    const qWorkers = query(collection(db, 'users'));
    const unsubWorkers = onSnapshot(qWorkers, (snapshot) => {
      setWorkers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    return () => {
      unsubTasks();
      unsubWorkers();
    };
  }, [user]);

  const handleUpdateStatus = async (taskId: string, newStatus: Task['status']) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { status: newStatus });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
    }
  };

  const handleUpdateRole = async (uid: string, newRole: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', uid), { role: newRole });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleToggleWhitelist = async (uid: string, currentStatus: boolean | undefined) => {
    try {
      await updateDoc(doc(db, 'users', uid), { isWhitelisted: !currentStatus });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !title || !assignedTo) return;
    try {
      await addDoc(collection(db, 'tasks'), {
        title,
        assignedToUid: assignedTo,
        status: 'to-do',
        priority: 'medium',
        dueDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
        createdAt: new Date().toISOString()
      });
      setTitle('');
      setAssignedTo('');
      setIsAddingTask(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'tasks');
    }
  };

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkerName || (!newWorkerEmail && !newWorkerUsername)) return;
    try {
      const cleanUsername = (newWorkerUsername || newWorkerName.toLowerCase().replace(/\s+/g, '_')).trim().toLowerCase();
      const cleanEmail = (newWorkerEmail || `${cleanUsername}@shachaalfarm.com`).trim().toLowerCase();
      
      const newDocRef = doc(collection(db, 'users'));
      await setDoc(newDocRef, {
        uid: newDocRef.id,
        displayName: newWorkerName.trim(),
        username: cleanUsername,
        email: cleanEmail,
        password: newWorkerPassword || '123456',
        role: newWorkerRole,
        isWhitelisted: true,
        createdAt: new Date().toISOString()
      });
      setNewWorkerName('');
      setNewWorkerUsername('');
      setNewWorkerEmail('');
      setNewWorkerPassword('');
      setNewWorkerRole('Worker');
      setIsAddingWorker(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'users');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser || !newPassword) return;
    try {
      await updateDoc(doc(db, 'users', resettingUser.uid), {
        password: newPassword
      });
      setResetSuccess(true);
      setTimeout(() => {
        setResetSuccess(false);
        setResettingUser(null);
        setNewPassword('');
      }, 1500);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${resettingUser.uid}`);
    }
  };

  const handleRemoveWorker = async (uid: string) => {
    if (!window.confirm("Are you sure you want to remove this account? This action cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  };

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight italic font-serif">Staff & Tasks</h2>
          <p className="text-sm text-gray-500">Manage farm operations, user accounts, and role-based permissions.</p>
        </div>
        <div className="flex gap-2">
          {['Executive', 'System Admin'].includes(profile?.role || '') && (
            <button 
              onClick={() => setIsAddingWorker(true)}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold shadow-xl shadow-indigo-100 hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Create User Account
            </button>
          )}
          {['Executive', 'System Admin', 'Farm Manager'].includes(profile?.role || '') && (
            <button 
              onClick={() => setIsAddingTask(true)}
              className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-2xl text-sm font-bold shadow-xl shadow-purple-100 hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Plus size={20} /> Assign New Task
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Task Board */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2"><CheckSquare size={18} /> Active Tasks</h3>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{tasks.length} Total</span>
          </div>

          <div className="space-y-3">
            {tasks.map((task, i) => {
              const worker = workers.find(w => w.uid === task.assignedToUid);
              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-5 bg-white border border-gray-100 rounded-2xl shadow-sm hover:border-purple-200 transition-colors flex items-center gap-4 group"
                >
                  <button 
                    onClick={() => handleUpdateStatus(task.id, task.status === 'completed' ? 'to-do' : 'completed')}
                    className={`p-1 rounded-full transition-colors ${task.status === 'completed' ? 'text-green-500' : 'text-gray-300 hover:text-purple-400'}`}
                  >
                    {task.status === 'completed' ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </button>
                  
                  <div className="flex-1">
                    <h4 className={`font-bold transition-all ${task.status === 'completed' ? 'text-gray-400 line-through' : 'text-gray-900 font-sans'}`}>
                      {task.title}
                    </h4>
                    <div className="flex items-center gap-4 mt-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      <span className="flex items-center gap-1"><Users size={12} /> {worker?.displayName || 'Unknown'}</span>
                      <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(task.dueDate).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter ${
                    task.status === 'completed' ? 'bg-green-50 text-green-700' : 
                    task.status === 'in-progress' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {task.status}
                  </div>

                  <button className="text-gray-300 hover:text-gray-600">
                    <MoreVertical size={18} />
                  </button>
                </motion.div>
              );
            })}
            {tasks.length === 0 && (
              <div className="py-20 text-center text-gray-400 bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                No active tasks.
              </div>
            )}
          </div>
        </div>

        {/* Worker Profiles & Account Management */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2"><Users size={18} /> User Accounts & Access</h3>
          </div>
          <div className="space-y-3">
            {workers.map((worker) => (
              <div key={worker.uid} className="p-4 bg-white border border-gray-100 rounded-2xl flex flex-col gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-100 to-blue-50 flex items-center justify-center font-bold text-gray-500 uppercase">
                    {worker.displayName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold truncate">{worker.displayName}</div>
                    <div className="text-[11px] text-gray-400 truncate">
                      {worker.username ? `@${worker.username}` : worker.email}
                    </div>
                  </div>
                  <div className={`w-2.5 h-2.5 rounded-full ${worker.isWhitelisted !== false ? 'bg-green-500' : 'bg-gray-300'} shadow-sm`}></div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  {/* Role Dropdown for CEO & System Admin */}
                  {['Executive', 'System Admin'].includes(profile?.role || '') ? (
                    <select
                      value={worker.role}
                      onChange={(e) => handleUpdateRole(worker.uid, e.target.value as UserRole)}
                      className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-gray-700 outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Executive">Executive / CEO</option>
                      <option value="System Admin">System Admin</option>
                      <option value="Farm Manager">Farm Manager</option>
                      <option value="Worker">Worker</option>
                    </select>
                  ) : (
                    <span className="font-bold text-gray-500 text-[11px] uppercase tracking-wider">{worker.role}</span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {/* Whitelist button */}
                    {['Executive', 'System Admin', 'Farm Manager'].includes(profile?.role || '') && (
                      <button 
                        onClick={() => handleToggleWhitelist(worker.uid, worker.isWhitelisted)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${
                          worker.isWhitelisted !== false ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {worker.isWhitelisted !== false ? 'Active' : 'Disabled'}
                      </button>
                    )}

                    {/* Reset Password Button for CEO & System Admin */}
                    {['Executive', 'System Admin'].includes(profile?.role || '') && (
                      <button
                        onClick={() => setResettingUser(worker)}
                        className="p-1.5 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100 transition-colors"
                        title="Reset Password"
                      >
                        <KeyRound size={14} />
                      </button>
                    )}

                    {/* Remove Account Button */}
                    {['Executive', 'System Admin'].includes(profile?.role || '') && (
                      <button
                        onClick={() => handleRemoveWorker(worker.uid)}
                        className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors"
                        title="Remove Account"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-6 bg-purple-50 rounded-3xl space-y-4">
             <div className="p-3 bg-white w-10 h-10 rounded-xl text-purple-600 shadow-sm">
                <AlertCircle size={20} />
             </div>
             <div>
                <h4 className="text-sm font-bold text-purple-900">Security & Roles</h4>
                <p className="text-xs text-purple-700 mt-1 leading-relaxed">Executives and System Admins have full administrative authority to create accounts, reset passwords, and assign role access.</p>
             </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isAddingTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="text-lg font-bold">Assign Task</h3>
                <button onClick={() => setIsAddingTask(false)} className="p-2 rounded-full hover:bg-gray-200 transition-colors">
                  <Plus size={20} className="rotate-45" />
                </button>
              </div>
              <form onSubmit={handleCreateTask} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Task Title</label>
                  <input 
                    type="text" 
                    required 
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500 font-sans" 
                    placeholder="e.g. Clean the storage unit"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Assign To</label>
                  <select 
                    required
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select a worker...</option>
                    {workers.map(w => (
                      <option key={w.uid} value={w.uid}>{w.displayName} ({w.role})</option>
                    ))}
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold shadow-xl shadow-purple-100 flex items-center justify-center gap-2 mt-4 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  SEND ASSIGNMENT
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Create User Account Modal */}
        {isAddingWorker && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="text-lg font-bold">Create User Account</h3>
                <button onClick={() => setIsAddingWorker(false)} className="p-2 rounded-full hover:bg-gray-200 transition-colors">
                  <Plus size={20} className="rotate-45" />
                </button>
              </div>
              <form onSubmit={handleCreateWorker} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Full Name</label>
                  <input 
                    type="text" 
                    required 
                    value={newWorkerName}
                    onChange={(e) => setNewWorkerName(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-sans" 
                    placeholder="e.g. Jane Doe"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Username</label>
                  <input 
                    type="text" 
                    required 
                    value={newWorkerUsername}
                    onChange={(e) => setNewWorkerUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-sans" 
                    placeholder="e.g. jane_doe"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Email Address</label>
                  <input 
                    type="email" 
                    value={newWorkerEmail}
                    onChange={(e) => setNewWorkerEmail(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-sans" 
                    placeholder="jane@farm.com (Optional)"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Initial Password</label>
                  <input 
                    type="password" 
                    required 
                    value={newWorkerPassword}
                    onChange={(e) => setNewWorkerPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-sans" 
                    placeholder="Set temporary password"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Access Role</label>
                  <select 
                    required
                    value={newWorkerRole}
                    onChange={(e) => setNewWorkerRole(e.target.value as UserRole)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  >
                    <option value="Executive">Executive / CEO</option>
                    <option value="System Admin">System Admin</option>
                    <option value="Farm Manager">Farm Manager</option>
                    <option value="Worker">Worker</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl shadow-indigo-100 flex items-center justify-center gap-2 mt-4 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  CREATE USER ACCOUNT
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resettingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <div className="flex items-center gap-2">
                  <KeyRound className="text-amber-600" size={20} />
                  <h3 className="text-lg font-bold">Reset Password</h3>
                </div>
                <button onClick={() => setResettingUser(null)} className="p-2 rounded-full hover:bg-gray-200 transition-colors">
                  <Plus size={20} className="rotate-45" />
                </button>
              </div>
              <form onSubmit={handleResetPassword} className="p-6 space-y-4">
                <p className="text-xs text-gray-500">
                  Enter a new password for <strong className="text-gray-900">{resettingUser.displayName}</strong> ({resettingUser.username || resettingUser.email}):
                </p>

                {resetSuccess && (
                  <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs font-bold rounded-xl flex items-center gap-2">
                    <CheckCircle2 size={16} /> Password reset successfully!
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">New Password</label>
                  <input 
                    type="password" 
                    required 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-amber-500 font-sans" 
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResettingUser(null)}
                    className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 bg-amber-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-amber-100 hover:brightness-110 transition-all"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
