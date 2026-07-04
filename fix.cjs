const fs = require('fs');
let code = fs.readFileSync('src/components/CalfDetail.tsx', 'utf-8');
code = code.replace(/setMilkRecords\(snapshot\.docs\.map\(d => \(\{id: d\.id, \.\.\.d\.data\(\)\} as CalfMilkConsumptionRecord\)\)\)/, "setMilkRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as CalfMilkConsumptionRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()))");
code = code.replace(/setVetRecords\(snapshot\.docs\.map\(d => \(\{id: d\.id, \.\.\.d\.data\(\)\} as VetRecord\)\)\)/, "setVetRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VetRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()))");
code = code.replace(/setVaccinationRecords\(snapshot\.docs\.map\(d => \(\{id: d\.id, \.\.\.d\.data\(\)\} as VaccinationRecord\)\)\)/, "setVaccinationRecords(snapshot.docs.map(d => ({id: d.id, ...d.data()} as VaccinationRecord)).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()))");
fs.writeFileSync('src/components/CalfDetail.tsx', code);
