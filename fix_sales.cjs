const fs = require('fs');
let code = fs.readFileSync('src/components/SalesTab.tsx', 'utf-8');

code = code.replace(
  /      await addDoc\(collection\(db, 'sales'\), \{/g,
  `      let finalCustomer = customer;
      if (['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(productType)) {
        finalCustomer = 'Farm Operations';
      }
      await addDoc(collection(db, 'sales'), {`
);

code = code.replace(
  /        customer,/g,
  `        customer: finalCustomer,`
);

fs.writeFileSync('src/components/SalesTab.tsx', code);
