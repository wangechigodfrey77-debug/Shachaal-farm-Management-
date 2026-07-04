const fs = require('fs');
let code = fs.readFileSync('src/components/CowList.tsx', 'utf-8');
code = code.replace(/onSnapshot\(collection\(db, 'calf_records'\), , \(error\) => console.error\(error\)/, "onSnapshot(collection(db, 'calf_records'), (snapshot) => {");
code = code.replace(/onSnapshot\(collection\(db, 'insemination_records'\), , \(error\) => console.error\(error\)/, "onSnapshot(collection(db, 'insemination_records'), (snapshot) => {");
fs.writeFileSync('src/components/CowList.tsx', code);
