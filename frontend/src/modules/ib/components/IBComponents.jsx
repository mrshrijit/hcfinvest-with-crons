import React from 'react';

export const IBButton = ({ children, onClick, variant = 'primary', size = 'md', className = '', type = 'button', disabled = false, isLoading = false }) => {
    const baseStyles = 'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';
    
    const variants = {
        primary: 'bg-blue-600 text-white hover:bg-blue-700',
        secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200',
        danger: 'bg-red-600 text-white hover:bg-red-700',
        outline: 'border border-gray-300 bg-transparent hover:bg-gray-50'
    };
    
    const sizes = {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 py-2 text-sm',
        lg: 'h-12 px-6 text-base'
    };

    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled || isLoading}
            className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        >
            {isLoading ? (
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
            ) : null}
            {children}
        </button>
    );
};

export const IBBadge = ({ children, variant = 'gray' }) => {
    const variants = {
        gray: 'bg-gray-100 text-gray-800',
        blue: 'bg-blue-100 text-blue-800',
        green: 'bg-green-100 text-green-800',
        red: 'bg-red-100 text-red-800',
        yellow: 'bg-yellow-100 text-yellow-800'
    };

    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variants[variant]}`}>
            {children}
        </span>
    );
};

export const IBModal = ({ isOpen, onClose, title, children, footer }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-x-hidden overflow-y-auto outline-none focus:outline-none">
            <div className="fixed inset-0 transition-opacity bg-black bg-opacity-50" onClick={onClose}></div>
            <div className="relative w-full max-w-lg mx-auto bg-white rounded-lg shadow-xl">
                <div className="flex items-start justify-between p-4 border-b border-gray-200 rounded-t">
                    <h3 className="text-xl font-semibold text-gray-900">{title}</h3>
                    <button onClick={onClose} className="p-1 ml-auto bg-transparent border-0 text-gray-400 hover:text-gray-600 outline-none focus:outline-none">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                <div className="relative p-6 flex-auto">
                    {children}
                </div>
                {footer && (
                    <div className="flex items-center justify-end p-4 border-t border-gray-200 rounded-b space-x-2">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

export const IBTable = ({ headers, data, renderRow, isLoading, emptyMessage = 'No data found' }) => {
    // Standard headers or Config-based headers
    const normalizedHeaders = headers.map(h => typeof h === 'string' ? { label: h, className: '' } : h);

    return (
        <div className="w-full bg-white">
            <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                        {normalizedHeaders.map((header, idx) => (
                            <th 
                                key={idx} 
                                className={`px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest ${header.className || ''}`}
                            >
                                {header.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                    {isLoading ? (
                        <tr>
                            <td colSpan={headers.length} className="px-6 py-10 text-center">
                                <div className="flex justify-center items-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                </div>
                            </td>
                        </tr>
                    ) : data?.length === 0 ? (
                        <tr>
                            <td colSpan={headers.length} className="px-6 py-10 text-center text-slate-500 font-medium">
                                {emptyMessage}
                            </td>
                        </tr>
                    ) : (
                        data?.map((item, idx) => renderRow(item, idx))
                    )}
                </tbody>
            </table>
        </div>
    );
};
