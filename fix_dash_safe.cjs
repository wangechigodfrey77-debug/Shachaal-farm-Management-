const fs = require('fs');
let code = fs.readFileSync('src/components/SummaryDashboard.tsx', 'utf-8');

const targetStr = `  const dailyMilk = (livestock || [])
    .filter(l => isSameDay(new Date(l.date), today))
    .reduce((acc, l) => acc + l.milkVolume, 0);`;

const replaceStr = `  const grossMilk = (livestock || [])
    .filter(l => isSameDay(new Date(l.date), today))
    .reduce((acc, l) => acc + l.milkVolume, 0);
  const milkUsed = (sales || [])
    .filter(s => isSameDay(new Date(s.date), today) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + (s.quantity || 0), 0);
  const dailyMilk = grossMilk - milkUsed;`;

code = code.replace(targetStr, replaceStr);
fs.writeFileSync('src/components/SummaryDashboard.tsx', code);
