const fs = require('fs');
let code = fs.readFileSync('src/components/SalesTab.tsx', 'utf-8');

const newForm = `              <form onSubmit={handleAddSale} className="p-8 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 focus-within:text-blue-600 transition-colors">Product Type</label>
                    <select 
                      value={productType}
                      onChange={(e) => setProductType(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none border focus:ring-2 focus:ring-blue-500 font-sans text-sm"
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
                      placeholder="Units"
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
                              onClick={() => setPaymentStatus(status)}
                              className={\`flex-1 py-3 rounded-xl border text-xs font-bold uppercase tracking-widest transition-all \${
                                paymentStatus === status
                                  ? 'bg-blue-50 border-blue-600 text-blue-700 ring-2 ring-blue-50'
                                  : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50'
                              }\`}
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
              </form>`;

const startIdx = code.indexOf('<form onSubmit={handleAddSale}');
const endIdx = code.indexOf('</form>', startIdx) + '</form>'.length;
code = code.substring(0, startIdx) + newForm + code.substring(endIdx);
fs.writeFileSync('src/components/SalesTab.tsx', code);
