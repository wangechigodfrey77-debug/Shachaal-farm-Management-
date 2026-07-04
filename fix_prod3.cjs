const fs = require('fs');
let code = fs.readFileSync('src/components/ProductionTab.tsx', 'utf-8');

code = code.replace(
  /  const dailyMilkProduced = recentLivestock\n    \.filter\(l => isSameDay\(new Date\(l\.date\), new Date\(\)\)\)\n    \.reduce\(\(sum, l\) => sum \+ l\.milkVolume, 0\);/g,
  `  const grossMilkProduced = recentLivestock
    .filter(l => isSameDay(new Date(l.date), new Date()))
    .reduce((sum, l) => sum + l.milkVolume, 0);
  const milkUsed = sales
    .filter(s => isSameDay(new Date(s.date), new Date()) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + (s.quantity || 0), 0);
  const dailyMilkProduced = grossMilkProduced - milkUsed;`
);

fs.writeFileSync('src/components/ProductionTab.tsx', code);
