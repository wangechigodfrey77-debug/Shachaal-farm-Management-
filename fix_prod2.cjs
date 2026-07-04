const fs = require('fs');
let code = fs.readFileSync('src/components/ProductionTab.tsx', 'utf-8');

code = code.replace(
  /    const qCrops = query\(collection\(db, 'crop_cycles'\), orderBy\('plantingDate', 'desc'\), limit\(10\)\);/,
  `    const qCrops = query(collection(db, 'crop_cycles'), orderBy('plantingDate', 'desc'), limit(10));
    const qSales = query(collection(db, 'sales'), orderBy('date', 'desc'), limit(100));`
);

code = code.replace(
  /    const unsubC = onSnapshot\(qCrops, \(snapshot\) => \{/,
  `    const unsubSales = onSnapshot(qSales, (snapshot) => {
      setSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    const unsubC = onSnapshot(qCrops, (snapshot) => {`
);

code = code.replace(
  /    return \(\) => \{ unsubSettings\(\); unsubL\(\); unsubCows\(\); unsubP\(\); unsubC\(\); \};/,
  `    return () => { unsubSettings(); unsubL(); unsubCows(); unsubP(); unsubC(); unsubSales(); };`
);

fs.writeFileSync('src/components/ProductionTab.tsx', code);
