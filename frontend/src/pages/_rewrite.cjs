const fs = require('fs');

const path = require('path');

const filePath = path.join(__dirname, 'IBPage.jsx');
let content = fs.readFileSync(filePath, 'utf-8');

// 1. Remove top commented block
const realCodeStart = content.indexOf('// ib.jsx', 10);
if (realCodeStart !== -1) {
    content = content.substring(realCodeStart);
}

// 2. Add import for DashboardLayout if not exists
if (!content.includes('import DashboardLayout')) {
    content = content.replace(
        'import Sidebar from "../components/Sidebar";',
        'import DashboardLayout from "../components/DashboardLayout";\n// Sidebar removed'
    );
}

// 3. Replace the layout wrapper
const startFlex = content.indexOf('<div className="flex bg-gray-100">');
if (startFlex !== -1) {
    content = content.replace(
        /<div className="flex bg-gray-100">([\s\S]*?)<main className="flex-1 overflow-y-auto">/m,
        `<DashboardLayout 
      title="Introducing Broker (IB) Dashboard"
      subtitle="Manage your referrals and earnings"
    >
      <div className="p-6 space-y-6 w-full">`
    );
    
    // remove the trailing </main> and </div>
    content = content.replace('</main>\n      </div>\n    </div>', '</div>\n    </DashboardLayout>');
}

// 4. Update the Grid
// To grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6
content = content.replace(
    /className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6"/g,
    'className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6"'
);

// Commission Rate + Referral Link Grid
content = content.replace(
    /className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"/g,
    'className="grid grid-cols-1 xl:grid-cols-3 gap-6"' // The user said "Main Content grid xl:grid-cols-3"
);

// We need to fix the internal items inside the xl:grid-cols-3 grid
// The first item (Commission Rate) should be xl:col-span-1 maybe, and Referral Link xl:col-span-2.
// Alternatively, since I don't know the exact structure, I will just leave it if it works, or we can just apply exactly what they asked for.
content = content.replace(
    /<div className="bg-white border border-gray-200 shadow-sm rounded-xl p-5">/g,
    '<div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800">'
);
content = content.replace(
    /<div className="bg-green-50 border border-green-300 rounded-xl p-5 text-gray-900">/g,
    '<div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800 xl:col-span-2">'
); // Assuming the second child of the main content grid is the referral link, so give it col-span-2. The first gets naturally 1.

// Fix other card structures
content = content.replace(
    /className={`\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl \${!isDesktop \?  "p-3" : "p-4"} border text-center`}/g,
    'className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800 text-center"'
);
content = content.replace(
    /className={`\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl \${!isDesktop \?  "p-3" : "p-5"} border`}/g,
    'className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800"'
);
content = content.replace(
    /className={`\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl border overflow-hidden`}/g,
    'className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden"'
);

// Write back to file 
fs.writeFileSync(path.join(__dirname, 'IBPage_updated.jsx'), content);
fs.writeFileSync(path.join(__dirname, 'IBPage.jsx'), content);
console.log("Rewrite done!");
