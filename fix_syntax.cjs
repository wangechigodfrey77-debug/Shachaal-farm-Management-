const fs = require('fs');
let code = fs.readFileSync('src/components/SalesTab.tsx', 'utf-8');
code = code.replace(
  /                       placeholder="e\.g\. Local Dairy Co\."\n                    \/>\n                  <\/div>\n                  \{\!/g,
  `                       placeholder="e.g. Local Dairy Co."
                    />
                  </div>)}
                  {!`
);
fs.writeFileSync('src/components/SalesTab.tsx', code);
