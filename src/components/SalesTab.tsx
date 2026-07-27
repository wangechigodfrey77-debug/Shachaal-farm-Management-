import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  DollarSign, 
  Search, 
  Filter, 
  ArrowUpRight, 
  MoreVertical,
  CheckCircle2,
  Clock,
  Plus,
  ShoppingBag,
  MessageSquare,
  Send,
  Droplet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, collection, query, orderBy, onSnapshot, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Sale, OperationType, FarmSettings } from '../types';
import { handleFirestoreError } from '../lib/firestoreUtils';
import axios from 'axios';

export default function SalesTab() {
  const { profile } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [calfMilkRecords, setCalfMilkRecords] = useState<any[]>([]);
  const [isAddingSale, setIsAddingSale] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [settings, setSettings] = useState<FarmSettings | null>(null);

  // Quick Allocation State
  const [quickAddType, setQuickAddType] = useState<string | null>(null);
  const [quickAddQty, setQuickAddQty] = useState<string>('');

  // Form
  const [productType, setProductType] = useState('Milk');
  const [customer, setCustomer] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [quantity, setQuantity] = useState('');
  const [totalPrice, setTotalPrice] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'outstanding'>('paid');

  useEffect(() => {
    const q = query(collection(db, 'sales'), orderBy('date', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Sale)));
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
      if (doc.exists()) {
        setSettings(doc.data() as FarmSettings);
      }
    });

    const unsubCalfMilk = onSnapshot(collection(db, 'calf_milk_records'), (snapshot) => {
      setCalfMilkRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
    });

    return () => {
      unsub();
      unsubSettings();
      unsubCalfMilk();
    };
  }, []);

  // Price Calculation logic
  useEffect(() => {
    if (!settings || !quantity) return;
    const qty = parseFloat(quantity);
    if (isNaN(qty)) return;

    if (['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(productType)) {
      setTotalPrice('0');
    } else if (productType === 'Milk') {
      setTotalPrice((qty * settings.milkPricePerLitre).toFixed(2));
    } else if (productType === 'Eggs') {
      setTotalPrice((qty * settings.eggPricePerUnit).toFixed(2));
    } else if (productType === 'Water') {
      setTotalPrice((qty * (settings.waterPricePerUnit || 0)).toFixed(2));
    }
  }, [productType, quantity, settings]);

  const totalRevenue = sales.reduce((acc, sale) => acc + sale.totalPrice, 0);
  const dailyRevenue = sales
    .filter(s => new Date(s.date).toLocaleDateString() === new Date().toLocaleDateString())
    .reduce((acc, sale) => acc + sale.totalPrice, 0);
  const outstanding = sales.filter(s => s.paymentStatus === 'outstanding').reduce((acc, s) => acc + s.totalPrice, 0);

  const internalAllocations = sales.filter(s => ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType));
  
  // Calculate Calf Milk from both sales allocations AND auto-logged calf_milk_records
  const calfMilkSales = internalAllocations.filter(s => s.productType === 'Used Calf Milk').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const calfMilkAutoLogs = calfMilkRecords.reduce((acc, r) => acc + Number(r.volume || 0), 0);
  const calfMilk = calfMilkSales + calfMilkAutoLogs;

  const staffMilk = internalAllocations.filter(s => s.productType === 'Milk (Staff)').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const householdMilk = internalAllocations.filter(s => s.productType === 'Milk (Household)').reduce((acc, s) => acc + (s.quantity || 0), 0);
  const spilledMilk = internalAllocations.filter(s => s.productType === 'Milk (Spillage/Wastage)').reduce((acc, s) => acc + (s.quantity || 0), 0);

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      let finalCustomer = customer;
      if (['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(productType)) {
        finalCustomer = 'Farm Operations';
      }
      await addDoc(collection(db, 'sales'), {
        date: new Date().toISOString(),
        productType,
        customer: finalCustomer,
        customerPhone,
        quantity: parseFloat(quantity),
        totalPrice: parseFloat(totalPrice || '0'),
        paymentStatus,
        managerUid: profile.uid,
        createdAt: serverTimestamp()
      });
      setIsAddingSale(false);
      setCustomer('');
      setCustomerPhone('');
      setQuantity('');
      setTotalPrice('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sales');
    }
  };

  const handleQuickAddAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !quickAddType || !quickAddQty) return;
    try {
      await addDoc(collection(db, 'sales'), {
        date: new Date().toISOString(),
        productType: quickAddType,
        customer: 'Farm Operations',
        quantity: parseFloat(quickAddQty),
        totalPrice: 0,
        paymentStatus: 'paid',
        managerUid: profile.uid,
        createdAt: serverTimestamp()
      });
      setQuickAddType(null);
      setQuickAddQty('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sales');
    }
  };

  const handleMarkAsPaid = async (saleId: string) => {
    try {
      await updateDoc(doc(db, 'sales', saleId), {
        paymentStatus: 'paid'
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sales/${saleId}`);
    }
  };

  const handleSendBill = async (sale: Sale) => {
    if (!sale.customerPhone) {
      alert('No phone number provided for this customer');
      return;
    }
    
    const message = `Hello ${sale.customer}, your monthly water bill from Shachaal Farm is KSh ${sale.totalPrice}. Please pay soon. Thank you!`;
    
    try {
      const response = await axios.post('/api/send-sms', {
        phone: sale.customerPhone,
        message: message
      });
      if (response.data.success) {
        alert('Bill sent successfully via SMS!');
      } else {
        alert('Failed to send SMS. Check terminal for details.');
      }
    } catch (error: any) {
      console.error('SMS Send Error:', error);
      alert('Error sending SMS: ' + (error.response?.data?.error || error.message));
    }
  };

  const filteredSales = sales.filter(s => 
    s.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.productType.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Group outstanding water sales by customer for monthly billing
  const waterCustomers = sales.reduce((acc: any, s) => {
    if (s.productType === 'Water' && s.paymentStatus === 'outstanding') {
      if (!acc[s.customer]) {
        acc[s.customer] = { 
          total: 0, 
          phone: s.customerPhone, 
          sales: [] 
        };
      }
      acc[s.customer].total += s.totalPrice;
      acc[s.customer].sales.push(s.id);
    }
    return acc;
  }, {});

  const openNewSaleWithType = (type: string) => {
    setProductType(type);
    setQuantity('');
    setTotalPrice('0');
    setCustomer('Farm Operations');
    setIsAddingSale(true);
  };

  return (
    <div className="space-y-6">
      {/* Water Customers Summary */}
      {Object.keys(waterCustomers).length > 0 && (
        <section className="p-6 bg-blue-50 border border-blue-100 rounded-2xl shadow-sm">
           <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="text-blue-600" size={20} />
              <h3 className="text-sm font-black text-blue-900 uppercase tracking-widest">Monthly Water Billing Summary</h3>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(waterCustomers).map(([name, data]: [string, any]) => (
                <div key={name} className="p-4 bg-white rounded-xl border border-blue-100 flex justify-between items-center shadow-sm">
                   <div>
                      <p className="text-xs font-bold text-gray-900">{name}</p>
                      <p className="text-[10px] font-black text-blue-600 font-mono">KSh {data.total.toLocaleString()}</p>
                   </div>
                   <button 
                      onClick={() => handleSendBill({ customer: name, totalPrice: data.total, customerPhone: data.phone } as any)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-widest hover:brightness-110 transition-all"
                   >
                     <Send size={12} /> Send Bill
                   </button>
                </div>
              ))}
           </div>
        </section>
      )}

      {/* Revenue Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
             <DollarSign size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Total Revenue</p>
            <p className="text-2xl font-bold font-mono tracking-tighter">KSh {totalRevenue.toLocaleString()}</p>
          </div>
        </div>
        <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
             <DollarSign size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Daily Revenue</p>
            <p className="text-2xl font-bold font-mono tracking-tighter">KSh {dailyRevenue.toLocaleString()}</p>
          </div>
        </div>
        <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
             <Clock size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Outstanding</p>
            <p className="text-2xl font-bold font-mono tracking-tighter text-red-600">KSh {outstanding.toLocaleString()}</p>
          </div>
        </div>
        <div className="p-6 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-green-50 text-green-600 rounded-xl">
             <ShoppingBag size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Completed Deals</p>
            <p className="text-2xl font-bold font-mono tracking-tighter">{sales.filter(s => s.paymentStatus === 'paid').length}</p>
          </div>
        </div>
      </div>

      {/* Internal Allocation Milk Summary Grid with Quick Add Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Calf Milk Card */}
        <div className="p-5 bg-orange-50 border border-orange-100 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-orange-800 uppercase tracking-widest">Calf Milk</p>
              <p className="text-xl font-bold font-mono tracking-tighter text-orange-900 mt-1">{calfMilk.toFixed(1)} L</p>
              <p className="text-[10px] text-orange-700/70 mt-0.5">Auto-synced from calf logs & sales</p>
            </div>
            {['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') && (
              <button 
                onClick={() => setQuickAddType('Used Calf Milk')}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-orange-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all shadow-sm"
                title="Add Calf Milk Allocation"
              >
                <Plus size={12} /> Add
              </button>
            )}
          </div>
        </div>

        {/* Staff Milk Card */}
        <div className="p-5 bg-teal-50 border border-teal-100 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-teal-800 uppercase tracking-widest">Staff Milk</p>
              <p className="text-xl font-bold font-mono tracking-tighter text-teal-900 mt-1">{staffMilk.toFixed(1)} L</p>
              <p className="text-[10px] text-teal-700/70 mt-0.5">Farm worker consumption</p>
            </div>
            {['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') && (
              <button 
                onClick={() => setQuickAddType('Milk (Staff)')}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-teal-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-teal-700 transition-all shadow-sm"
                title="Add Staff Milk Allocation"
              >
                <Plus size={12} /> Add
              </button>
            )}
          </div>
        </div>

        {/* Household Milk Card */}
        <div className="p-5 bg-purple-50 border border-purple-100 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-purple-800 uppercase tracking-widest">Household Milk</p>
              <p className="text-xl font-bold font-mono tracking-tighter text-purple-900 mt-1">{householdMilk.toFixed(1)} L</p>
              <p className="text-[10px] text-purple-700/70 mt-0.5">Household drawings</p>
            </div>
            {['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') && (
              <button 
                onClick={() => setQuickAddType('Milk (Household)')}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-purple-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-purple-700 transition-all shadow-sm"
                title="Add Household Drawings"
              >
                <Plus size={12} /> Add
              </button>
            )}
          </div>
        </div>

        {/* Spillage Card */}
        <div className="p-5 bg-gray-50 border border-gray-200 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Spillage & Wastage</p>
              <p className="text-xl font-bold font-mono tracking-tighter text-gray-700 mt-1">{spilledMilk.toFixed(1)} L</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Handling loss</p>
            </div>
            {['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') && (
              <button 
                onClick={() => setQuickAddType('Milk (Spillage/Wastage)')}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-700 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-gray-800 transition-all shadow-sm"
                title="Record Spillage"
              >
                <Plus size={12} /> Add
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input 
            type="text" 
            placeholder="Search transactions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-sans text-sm"
          />
        </div>
        <div className="flex gap-2">
          <button className="p-2 border border-gray-200 rounded-xl text-gray-400 hover:bg-gray-50 transition-colors">
            <Filter size={18} />
          </button>
          {['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') && (
            <button 
              onClick={() => {
                setProductType('Milk');
                setIsAddingSale(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold shadow-lg hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Plus size={18} /> New Transaction
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/50 border-b border-gray-100 uppercase text-[10px] tracking-widest text-gray-400">
              <tr>
                <th className="px-6 py-4 font-medium">Customer</th>
                <th className="px-6 py-4 font-medium">Product</th>
                <th className="px-6 py-4 font-medium text-right">Quantity</th>
                <th className="px-6 py-4 font-medium text-right">Total Price</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="hover:bg-gray-50/80 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{sale.customer}</div>
                    <div className="text-xs text-gray-400 font-mono">{new Date(sale.date).toLocaleDateString()}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-gray-100 rounded text-[10px] font-bold uppercase tracking-wider text-gray-500 whitespace-nowrap">
                      {sale.productType}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-gray-600">{sale.quantity}</td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-mono font-bold text-gray-900">KSh {sale.totalPrice}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                      sale.paymentStatus === 'paid' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                    }`}>
                      {sale.paymentStatus === 'paid' ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                      {sale.paymentStatus.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                       {sale.productType === 'Water' && sale.paymentStatus === 'outstanding' && (
                         <button 
                           onClick={() => handleSendBill(sale)}
                           className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-blue-100"
                           title="Send Monthly Bill via SMS"
                         >
                           <Send size={14} />
                         </button>
                       )}
                       {sale.paymentStatus === 'outstanding' && ['Farm Manager', 'Executive', 'System Admin'].includes(profile?.role || '') ? (
                        <button 
                          onClick={() => handleMarkAsPaid(sale.id)}
                          className="px-3 py-1 bg-green-600 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg shadow-sm hover:brightness-110 transition-all font-sans"
                        >
                          Mark Paid
                        </button>
                      ) : (
                        <button className="text-gray-400 hover:text-gray-600">
                          <MoreVertical size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">No transactions found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Add Allocation Modal */}
      <AnimatePresence>
        {quickAddType && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <div className="flex items-center gap-2">
                  <Droplet size={20} className="text-blue-600" />
                  <h3 className="text-base font-bold">Add {quickAddType}</h3>
                </div>
                <button onClick={() => setQuickAddType(null)} className="p-1.5 rounded-full hover:bg-gray-200 transition-colors">
                  <Plus size={20} className="rotate-45" />
                </button>
              </div>
              <form onSubmit={handleQuickAddAllocation} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 px-1">Quantity (Litres)</label>
                  <input 
                    type="number" 
                    required 
                    step="0.1"
                    min="0.1"
                    value={quickAddQty}
                    onChange={(e) => setQuickAddQty(e.target.value)}
                    placeholder="e.g. 5.0"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono" 
                    autoFocus
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setQuickAddType(null)}
                    className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:brightness-110 transition-all"
                  >
                    Save Allocation
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* New Sale Modal */}
        {isAddingSale && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <div>
                  <h3 className="text-xl font-bold italic font-serif">Record Transaction / Allocation</h3>
                  <p className="text-xs text-gray-500 font-sans mt-0.5">Enter details for the transaction or internal milk allocation.</p>
                </div>
                <button onClick={() => setIsAddingSale(false)} className="p-2 rounded-full hover:bg-gray-200 transition-colors">
                  <Plus size={24} className="rotate-45" />
                </button>
              </div>
              
              <form onSubmit={handleAddSale} className="p-8 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 focus-within:text-blue-600 transition-colors">Product / Allocation Type</label>
                    <select 
                      value={productType}
                      onChange={(e) => setProductType(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-sans text-sm"
                    >
                      <option>Milk</option>
                      <option>Eggs</option>
                      <option>Water</option>
                      <option>Crops</option>
                      <option>Livestock</option>
                      <option value="Used Calf Milk">Used Calf Milk</option>
                      <option value="Milk (Staff)">Milk (Staff)</option>
                      <option value="Milk (Household)">Milk (Household)</option>
                      <option value="Milk (Spillage/Wastage)">Milk (Spillage/Wastage)</option>
                    </select>
                  </div>
                  {!['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(productType) && (
                    <>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">Customer Name</label>
                        <input 
                          type="text" 
                          required
                          value={customer}
                          onChange={(e) => setCustomer(e.target.value)}
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-sans text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                          placeholder="e.g. Local Dairy Co."
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">Customer Phone (for SMS Billing)</label>
                        <input 
                          type="tel" 
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-sans text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono" 
                          placeholder="e.g. 254700000000"
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">Quantity</label>
                    <input 
                      type="number" 
                      required
                      step="0.1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                      placeholder="Units / Litres"
                    />
                  </div>
                  {!['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(productType) && (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">Total Revenue (KSh)</label>
                        <input 
                          type="number" 
                          required
                          step="0.01"
                          value={totalPrice}
                          onChange={(e) => setTotalPrice(e.target.value)}
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                          placeholder="0.00"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Payment Status</label>
                        <div className="flex gap-4">
                          {['paid', 'outstanding'].map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setPaymentStatus(status as 'paid' | 'outstanding')}
                              className={`flex-1 py-3 rounded-xl border text-xs font-bold uppercase tracking-widest transition-all ${
                                paymentStatus === status
                                  ? 'bg-blue-50 border-blue-600 text-blue-700 ring-2 ring-blue-50'
                                  : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <button 
                  type="submit"
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-100 flex items-center justify-center gap-2 mt-4 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <ArrowUpRight size={20} /> SUBMIT TRANSACTION
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
