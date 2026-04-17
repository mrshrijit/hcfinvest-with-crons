import React from 'react';

const Footer = ({ className = '', showBranding = true }) => {
  const version = "2.5.0"; // Placeholder version
  
  return (
    <div className={`mt-auto pt-6 pb-4 px-4 text-center border-t border-gray-100 ${className}`}>
      <p className="text-[10px] sm:text-xs text-gray-400 font-medium tracking-tight">
        {showBranding && (
          <>
            Hcfinvest By <span className="text-gray-500">Heddge Capitals Wealth Management LLC</span>
            <span className="mx-2 opacity-50">|</span>
          </>
        )}
        Version : <span className="text-blue-500/70">{version}</span>
      </p>
    </div>
  );
};

export default Footer;
