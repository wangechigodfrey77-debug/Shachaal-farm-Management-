const fs = require('fs');
let code = fs.readFileSync('src/components/SalesTab.tsx', 'utf-8');
code = code.replace(/                  <\/div>\n                  \{\!\['Used Calf Milk'/g, '                  </div>)}\n                  {![\'Used Calf Milk\'');
fs.writeFileSync('src/components/SalesTab.tsx', code);
