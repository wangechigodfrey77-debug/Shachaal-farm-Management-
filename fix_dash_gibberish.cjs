const fs = require('fs');
let code = fs.readFileSync('src/components/SummaryDashboard.tsx', 'utf-8');

const startIdx = code.indexOf('import React');
if (startIdx > 0) {
    code = code.substring(startIdx);
}
fs.writeFileSync('src/components/SummaryDashboard.tsx', code);
