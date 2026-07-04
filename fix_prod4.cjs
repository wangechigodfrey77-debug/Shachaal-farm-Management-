const fs = require('fs');
let code = fs.readFileSync('src/components/ProductionTab.tsx', 'utf-8');

code = code.replace(
  /  const \[recentCrops, setRecentCrops\] = useState<CropCycle\[\]>\(\[\]\);/,
  `  const [recentCrops, setRecentCrops] = useState<CropCycle[]>([]);
  const [sales, setSales] = useState<any[]>([]);`
);

fs.writeFileSync('src/components/ProductionTab.tsx', code);
