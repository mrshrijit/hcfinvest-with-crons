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
// Instead of <div className="flex bg-gray-100"> ... </div>
// and NavbarClient inside, we wrap the whole thing with DashboardLayout.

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
content = content.replace(
    /<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">/g,
    '<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">'
);

// Commission Rate + Referral Link Grid
content = content.replace(
    /<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">/g,
    '<div className="grid grid-cols-1 xl:grid-cols-2 gap-6">' // Assuming md -> xl makes it match
);

// 5. Update Card Consistency
// Replace generic card classes with the one specified by user:
// 'bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800'
const genericCardRegex = /bg-white border border-gray-200 shadow-sm rounded-xl p-5/g;
content = content.replace(genericCardRegex, 'bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800');

// Also catch the other ones that might be similar
const genericCard2Regex = /\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl \${!isDesktop \?  "p-3" : "p-4"} border text-center/g;
content = content.replace(genericCard2Regex, 'bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800 text-center');

const genericCard3Regex = /\${isDarkMode \? "bg-dark-800 border-gray-800" : "bg-white border-gray-200 shadow-sm"} rounded-xl \${!isDesktop \?  "p-3" : "p-5"} border/g;
content = content.replace(genericCard3Regex, 'bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-5 border border-gray-200 dark:border-gray-800');

// 6. Header Alignment
// If user wanted header alignment manually, wait, DashboardLayout has title/subtitle.
// We'll leave it as is, since DashboardLayout matches the global layout.

// Write back to file to check it
fs.writeFileSync(path.join(__dirname, 'IBPage_updated.jsx'), content);
console.log("Rewrite done!");
