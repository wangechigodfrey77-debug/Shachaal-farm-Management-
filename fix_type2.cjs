const fs = require('fs');
let code = fs.readFileSync('src/components/SummaryDashboard.tsx', 'utf-8');

code = code.replace(
  /  const milkUsed = \(sales \|\| \[\]\)\n    \.filter\(s => isSameDay\(new Date\(s\.date\), today\) && \['Used Calf Milk', 'Milk \(Staff\)', 'Milk \(Household\)', 'Milk \(Spillage\/Wastage\)'\]\.includes\(s\.productType\)\)\n    \.reduce\(\(sum, s\) => sum \+ \(s\.quantity \|\| 0\), 0\);/,
  `  const milkUsed = (sales || [])
    .filter(s => isSameDay(new Date(s.date), today) && ['Used Calf Milk', 'Milk (Staff)', 'Milk (Household)', 'Milk (Spillage/Wastage)'].includes(s.productType))
    .reduce((sum, s) => sum + Number(s.quantity || 0), 0);`
);

fs.writeFileSync('src/components/SummaryDashboard.tsx', code);
