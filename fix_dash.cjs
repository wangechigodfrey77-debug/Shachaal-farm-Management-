const fs = require('fs');
let code = fs.readFileSync('src/components/SummaryDashboard.tsx', 'utf-8');

code = code.replace(
  /  const dailyMilk = \(livestock || \[\]\)\n    \.filter\(l => isSameDay\(new Date\(l\.date\), today\)\)\n    \.reduce\(\(acc, l\) => acc \+ l\.milkVolume, 0\);/g,
  `  const grossMilk = (livestock || [])
    .filter(l => isSameDay(new Date(l.date), today))
    .reduce((acc, l) => acc + l.milkVolume, 0);
  const milkUsed = (sales || [])
    .filter(s => isSameDay(new Date(s.date), today) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + (s.quantity || 0), 0);
  const dailyMilk = grossMilk - milkUsed;`
);

fs.writeFileSync('src/components/SummaryDashboard.tsx', code);
