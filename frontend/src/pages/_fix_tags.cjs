const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'IBPage_updated.jsx');
let content = fs.readFileSync(filePath, 'utf-8');

// Replace the closing tags properly
content = content.replace(/<\/main>\s*<\/div>\s*<\/div>/g, '</div>\n    </DashboardLayout>');

// Fix "Transfer to Wallet" tab card generic style manually just to be safe
content = content.replace(
    /className={`\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl \${!isDesktop \?  "p-4" : "p-6"} border`}/g,
    'className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800"'
);

fs.writeFileSync(filePath, content);
fs.writeFileSync(path.join(__dirname, 'IBPage.jsx'), content);
console.log("Fix done!");
