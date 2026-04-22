// import { API_URL } from "../config/api";
// import { useState, useEffect, useRef } from "react";
// import { useNavigate, useSearchParams } from "react-router-dom";
// import {
//   Wallet,
//   ArrowDownCircle,
//   ArrowUpCircle,
//   RefreshCw,
//   X,
//   Check,
//   Clock,
//   XCircle,
//   Building,
//   Smartphone,
//   QrCode,
//   Send,
//   Download,
//   ArrowLeft,
//   Home,
//   Upload,
//   ArrowRightLeft,
//   Bitcoin,
//   ExternalLink,
// } from "lucide-react";
// import { useTheme } from "../context/ThemeContext";
// import Sidebar from "../components/Sidebar";
// import MobilePageHeader from "../components/MobilePageHeader.jsx";
// import { Internal_Transfer } from "./Internal_Transfer";
// import NavbarClient from "../components/NavbarClient";
// import { useSidebar } from "../context/SidebarContext.jsx";

// const WalletPage = () => {
//   const [activeTab, setActiveTab] = useState("deposit");
//   const [amount, setAmount] = useState(0);

//   const [wallet, setWallet] = useState(null);

//   const [paymentMethods, setPaymentMethods] = useState([]);

//   const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

//   const [showPaymentForm, setShowPaymentForm] = useState(false);
//   const [error, setError] = useState("");
//   const [transactionRef, setTransactionRef] = useState("");
//   const [screenshot, setScreenshot] = useState(null);
//   const [screenshotPreview, setScreenshotPreview] = useState(null);

//   const [withdrawAmount, setWithdrawAmount] = useState("");
//   const [selectedWithdrawMethod, setSelectedWithdrawMethod] = useState(null);
//   const [withdrawError, setWithdrawError] = useState("");
//   const [withdrawSuccess, setWithdrawSuccess] = useState("");

//   const [cryptoWithdrawAvailable, setCryptoWithdrawAvailable] = useState(false);
//   const [cryptoWithdrawConfig, setCryptoWithdrawConfig] = useState(null);
//   const [showCryptoWithdrawModal, setShowCryptoWithdrawModal] = useState(false);
//   const [cryptoWithdrawForm, setCryptoWithdrawForm] = useState({
//     amount: "",
//     cryptoCurrency: "USDT",
//     walletAddress: "",
//   });
//   const [cryptoWithdrawLoading, setCryptoWithdrawLoading] = useState(false);

//   const [transferAmount, setTransferAmount] = useState("");

//   const [fromAccount, setFromAccount] = useState("");
//   const [toAccount, setToAccount] = useState("");
//   const [transferLoading, setTransferLoading] = useState(false);
//   const [transferError, setTransferError] = useState("");
//   const [transferSuccess, setTransferSuccess] = useState("");
//   const [accounts, setAccounts] = useState([]);

//   const [transactions, setTransactions] = useState([]);
//   const [loadingTransactions, setLoadingTransactions] = useState(false);

//   const [currentPage, setCurrentPage] = useState(1);
//   const { sidebarExpanded } = useSidebar();
//     const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
//   const rowsPerPage = 10;

//   const fileInputRef = useRef(null);

//     useEffect(() => {
//     const handleResize = () => setIsMobile(window.innerWidth < 768)
//     window.addEventListener('resize', handleResize)
//     return () => window.removeEventListener('resize', handleResize)
//   }, [])

//   const fetchPaymentMethods = async () => {
//     try {
//       const res = await fetch(`${API_URL}/payment-methods`, { headers: authHeaders() });
//       const data = await res.json();
//       setPaymentMethods(data.paymentMethods || []);
//     } catch (error) {
//       console.error("Error fetching payment methods:", error);
//     }
//   };

//   const cards = [
//     {
//       title: "Available Balance",
//       value: `$${wallet?.balance?.toLocaleString() || "0.00"}`,
//       sub: "Ready to withdraw",
//       color: "text-green-500",
//     },
//     {
//       title: "Pending Deposits",
//       value: `$${wallet?.pendingDeposits?.toLocaleString() || "0.00"}`,
//       sub: "Pending approval",
//       color: "text-yellow-500",
//     },
//     {
//       title: "Pending Withdrawals",
//       value: `$${wallet?.pendingWithdrawals?.toLocaleString() || "0.00"}`,
//       sub: "Processing",
//       color: "text-orange-500",
//     },
//     {
//       title: "Wallet Balance",
//       value: `$${wallet?.balance?.toLocaleString() || "0.00"}`,
//       sub: "Total wallet value",
//       color: "text-blue-500",
//     },
//   ];

//   const tabs = [
//     { key: "deposit", label: "Deposit", icon: ArrowDownCircle },
//     { key: "withdraw", label: "Withdraw", icon: ArrowUpCircle },
//     { key: "transfer", label: "Transfer", icon: ArrowRightLeft },
//   ];

//   const storedUser = localStorage.getItem("user");
//   const user = storedUser ? JSON.parse(storedUser) : null;

//   const fetchCryptoWithdrawStatus = async () => {
//     try {
//       const res = await fetch(`${API_URL}/oxapay/withdraw/status`, { headers: authHeaders() });
//       const data = await res.json();

//       if (data.success && data.available) {
//         setCryptoWithdrawAvailable(true);
//         setCryptoWithdrawConfig(data);
//       }
//     } catch (error) {
//       console.error("Crypto withdraw status error:", error);
//     }
//   };

//   useEffect(() => {
//     if (!user?._id) return;

//     const fetchWallet = async () => {
//       try {
//         const res = await fetch(`${API_URL}/wallet/${user._id}`, { headers: authHeaders() });
//         const data = await res.json();
//         setWallet(data.wallet);
//       } catch (error) {
//         console.error("Error fetching wallet:", error);
//       }
//     };

//     fetchWallet();
//     fetchPaymentMethods();
//     fetchCryptoWithdrawStatus();
//     fetchAccounts();
//     fetchTransactions(); // ✅ ADD THIS
//   }, [user?._id]);

//   const getFromBalance = () => {
//     if (!fromAccount) return 0;

//     if (fromAccount === "wallet") {
//       return Number(wallet?.balance || 0);
//     }

//     const acc = accounts.find((a) => a._id === fromAccount);
//     return Number(acc?.balance || 0);
//   };

//   const fromBalance = getFromBalance();
//   const amountNum = Number(transferAmount || 0);
//   const isInsufficientBalance = amountNum > fromBalance;

//   // ✅ ADD THIS (below all useState)
//   useEffect(() => {
//     setShowPaymentForm(false);
//     setTransactionRef("");
//     setScreenshot(null);
//     setScreenshotPreview(null);
//     // fetchCryptoWithdrawStatus();
//   }, [selectedPaymentMethod]);

//   const handleWithdraw = async () => {
//     if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
//       setWithdrawError("Please enter a valid amount");
//       return;
//     }

//     if (!selectedWithdrawMethod) {
//       setWithdrawError("Please select withdrawal method");
//       return;
//     }

//     if (wallet && parseFloat(withdrawAmount) > wallet.balance) {
//       setWithdrawError("Insufficient balance");
//       return;
//     }

//     try {
//       const res = await fetch(`${API_URL}/wallet/withdraw`, {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           userId: user._id,
//           amount: parseFloat(withdrawAmount),
//           paymentMethod: selectedWithdrawMethod.type,
//         }),
//       });

//       const data = await res.json();

//       if (res.ok) {
//         setWithdrawSuccess("Withdrawal request submitted!");
//         setWithdrawAmount("");
//         setSelectedWithdrawMethod(null);
//         setWithdrawError("");

//         // refresh wallet
//         const walletRes = await fetch(`${API_URL}/wallet/${user._id}`, { headers: authHeaders() });
//         const walletData = await walletRes.json();
//         setWallet(walletData.wallet);

//         setTimeout(() => setWithdrawSuccess(""), 3000);
//       } else {
//         setWithdrawError(data.message);
//       }
//     } catch (err) {
//       setWithdrawError("Error submitting withdrawal");
//     }
//   };

//   const fetchAccounts = async () => {
//     try {
//       const res = await fetch(`${API_URL}/trading-accounts/user/${user._id}`, { headers: authHeaders() });
//       const data = await res.json();
//       setAccounts(data.accounts || []);
//     } catch (err) {
//       console.error("Error fetching accounts", err);
//     }
//   };

//   const handleInternalTransfer = async () => {
//     if (!fromAccount || !toAccount || !transferAmount) {
//       setTransferError("Please fill all fields");
//       return;
//     }

//     try {
//       setTransferLoading(true);

//       const res = await fetch(`${API_URL}/transfer/internal-transfer`, {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           userId: user._id,
//           fromAccount,
//           toAccount,
//           amount: parseFloat(transferAmount),
//         }),
//       });

//       const data = await res.json();

//       if (res.ok) {
//         setTransferSuccess("Transfer successful");
//         setTransferError("");
//         setTransferAmount("");
//       } else {
//         setTransferError(data.message);
//       }
//     } catch (err) {
//       setTransferError("Transfer failed");
//     } finally {
//       setTransferLoading(false);
//     }
//   };

//   const fetchTransactions = async () => {
//     if (!user?._id) return;

//     setLoadingTransactions(true);

//     try {
//       const res = await fetch(`${API_URL}/wallet/transactions/${user._id}`, { headers: authHeaders() });
//       const data = await res.json();

//       setTransactions(data.transactions || []);
//     } catch (err) {
//       console.error("Error fetching transactions:", err);
//     } finally {
//       setLoadingTransactions(false);
//     }
//   };

//   const getTransferText = (tx) => {
//     const getId = (fallback, obj) => fallback || obj?.accountId || "N/A";

//     if (tx.type === "Transfer_To_Account") {
//       return `Wallet → Account ${getId(tx.toAccountNumber, tx.tradingAccountId)}`;
//     }

//     if (tx.type === "Transfer_From_Account") {
//       return `Account ${getId(tx.fromAccountNumber, tx.tradingAccountId)} → Wallet`;
//     }

//     if (
//       tx.type === "Account_Transfer_Out" ||
//       tx.type === "Account_Transfer_In"
//     ) {
//       return `Account ${getId(tx.fromAccountNumber, tx.fromTradingAccountId)} → Account ${getId(tx.toAccountNumber, tx.toTradingAccountId)}`;
//     }

//     return tx.type;
//   };

//   const indexOfLastRow = currentPage * rowsPerPage;
//   const indexOfFirstRow = indexOfLastRow - rowsPerPage;

//   const currentTransactions = transactions.slice(
//     indexOfFirstRow,
//     indexOfLastRow,
//   );

//   const totalPages = Math.ceil(transactions.length / rowsPerPage);

//   return (
//     <div className="min-h-screen flex bg-[#f4f6fb] text-gray-800">
//       {!isMobile && <Sidebar activeMenu="Wallet" />}
//       {isMobile && <MobilePageHeader title="Funds & Wallet" />}

//       <main
//         className={`flex-1 overflow-y-auto transition-all duration-300 ${
//           isMobile
//             ? "p-4 pt-20"
//             : sidebarExpanded
//             ? "p-6 ml-[280px]"
//             : "p-6 ml-[64px]"
//         }`}
//       >
//         {!isMobile && (
//           <NavbarClient
//             title="Funds & Wallet"
//             subtitle="Manage your funds easily"
//           />
//         )}

//         {/* CARDS */}
//         <div className="grid gap-4 mb-6 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
//           {cards.map((card, index) => (
//             <Card key={index} {...card} />
//           ))}
//         </div>

//         {/* TABS */}
//         {/* <div className="flex gap-2 bg-gray-200 p-1 rounded-lg w-fit mb-6">
//           {tabs.map((tab) => (
//             <button
//               key={tab}
//               onClick={() => setActiveTab(tab)}
//               className={`px-4 py-1 rounded-md text-sm font-medium capitalize ${
//                 activeTab === tab
//                   ? "bg-white shadow text-black"
//                   : "text-gray-600"
//               }`}
//             >
//               {tab}
//             </button>
//           ))}
//         </div> */}

//         <div className="flex gap-2 bg-gray-200 p-1 rounded-lg w-fit mb-6">
//           {tabs.map((tab) => {
//             const Icon = tab.icon;

//             return (
//               <button
//                 key={tab.key}
//                 onClick={() => setActiveTab(tab.key)}
//                 className={`flex items-center gap-2 px-4 py-1 rounded-md text-sm font-medium ${
//                   activeTab === tab.key
//                     ? "bg-white shadow text-black"
//                     : "text-gray-600"
//                 }`}
//               >
//                 <Icon size={16} />
//                 {tab.label}
//               </button>
//             );
//           })}
//         </div>

//         {/* ================= DEPOSIT ================= */}
//         {activeTab === "deposit" && (
//           <div className="grid lg:grid-cols-2 gap-6">
//             <div className="bg-white p-6 rounded-xl shadow-sm border">
//               <h3 className="font-semibold text-lg">Deposit Funds</h3>

//               <label className="text-sm">Select Account</label>
//               <select
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//                 value="wallet"
//                 disabled
//               >
//                 <option value="wallet">
//                   Wallet (${wallet?.balance?.toLocaleString() || "0.00"})
//                 </option>
//               </select>

//               <label className="text-sm">Amount</label>
//               <input
//                 type="number"
//                 value={amount}
//                 onChange={(e) => setAmount(Number(e.target.value))}
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               />

//               <div className="flex gap-2 mb-4">
//                 {[100, 500, 1000, 5000].map((val) => (
//                   <button
//                     key={val}
//                     onClick={() => setAmount(val)}
//                     className="flex-1 border rounded-md py-2"
//                   >
//                     ${val}
//                   </button>
//                 ))}
//               </div>

//               <button
//                 disabled={!selectedPaymentMethod || amount <= 0 || !user?._id}
//                 onClick={() => {

//                   if (!selectedPaymentMethod) {
//                     setError("Firstly Select Payment Method");
//                     return;
//                   }

//                   if (amount <= 0) {
//                     setError("Enter valid amount");
//                     return;
//                   }

//                   setError("");
//                   setShowPaymentForm(true);
//                 }}
//                 className="w-full bg-green-600 text-white py-2 rounded-md disabled:opacity-50"
//               >
//                 Continue to Payment
//               </button>
//               {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
//             </div>

//             <div className="bg-white p-6 rounded-xl shadow-sm border">
//               <h3 className="font-semibold text-lg">Payment Methods</h3>

//               <div className="space-y-3 mt-4">
//                 {paymentMethods.length === 0 ? (
//                   <p className="text-gray-500 text-sm">
//                     No payment methods available
//                   </p>
//                 ) : (
//                   paymentMethods.map((method) => (
//                     <PaymentItem
//                       key={method._id}
//                       method={method}
//                       selected={selectedPaymentMethod?._id === method._id}
//                       onSelect={setSelectedPaymentMethod}
//                     />
//                   ))
//                 )}
//               </div>
//             </div>
//           </div>
//         )}

//         {activeTab === "deposit" &&
//           showPaymentForm &&
//           selectedPaymentMethod && (
//             <div className="bg-white p-6 rounded-xl shadow-sm border mt-6">
//               <h3 className="font-semibold text-lg mb-4">
//                 Complete Payment ({selectedPaymentMethod.type})
//               </h3>

//               {/* BANK TRANSFER */}
//               {selectedPaymentMethod.type === "Bank Transfer" && (
//                 <div className="space-y-2 text-sm mb-4">
//                   <p>Bank: {selectedPaymentMethod.bankName}</p>
//                   <p>Account: {selectedPaymentMethod.accountNumber}</p>
//                   <p>Name: {selectedPaymentMethod.accountHolderName}</p>
//                   <p>IFSC: {selectedPaymentMethod.ifscCode}</p>
//                 </div>
//               )}

//               {/* UPI */}
//               {selectedPaymentMethod.type === "UPI" && (
//                 <p className="mb-4">
//                   UPI ID: <b>{selectedPaymentMethod.upiId}</b>
//                 </p>
//               )}

//               {/* QR CODE */}
//               {selectedPaymentMethod.type === "QR Code" &&
//                 selectedPaymentMethod.qrCodeImage && (
//                   <img
//                     src={selectedPaymentMethod.qrCodeImage}
//                     alt="QR Code"
//                     className="max-h-40 mb-4"
//                   />
//                 )}

//               {/* CRYPTO */}
//               {selectedPaymentMethod.type === "Crypto" && (
//                 <div className="mb-4 text-sm">
//                   <p>
//                     Wallet Address: <b>{selectedPaymentMethod.walletAddress}</b>
//                   </p>
//                 </div>
//               )}

//               {/* Crypto */}
//               {selectedPaymentMethod.type === "Crypto" && (
//                 <div className="mb-4 text-sm">
//                   <p>
//                     Wallet Address: <b>{selectedPaymentMethod.walletAddress}</b>
//                   </p>
//                   <p className="text-gray-500 text-xs mt-1">
//                     Send crypto to this address and submit proof below
//                   </p>
//                 </div>
//               )}

//               {/* Transaction Ref */}
//               <input
//                 type="text"
//                 placeholder="Transaction Reference"
//                 value={transactionRef}
//                 onChange={(e) => setTransactionRef(e.target.value)}
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               />

//               {/* Screenshot Upload */}
//               <input
//                 type="file"
//                 ref={fileInputRef}
//                 onChange={(e) => {
//                   const file = e.target.files[0];
//                   if (file) {
//                     setScreenshot(file);
//                     setScreenshotPreview(URL.createObjectURL(file));
//                   }
//                 }}
//                 className="mb-4"
//               />

//               {screenshotPreview && (
//                 <img src={screenshotPreview} className="max-h-40 mb-4" />
//               )}

//               {/* SUBMIT BUTTON */}
//               <button
//                 onClick={async () => {
//                   // CALL SAME API FROM Wallet.jsx
//                   if (!user || !user._id) {
//                     setError("User not logged in. Please login again.");
//                     return;
//                   }

//                   const res = await fetch(`${API_URL}/wallet/deposit`, {
//                     method: "POST",
//                     headers: {
//                       "Content-Type": "application/json",
//                     },
//                     body: JSON.stringify({
//                       userId: user._id,
//                       amount: parseFloat(amount),
//                       paymentMethod: selectedPaymentMethod.type,
//                       transactionRef,
//                       screenshot: screenshotPreview, // optional
//                     }),
//                   });

//                   const data = await res.json();

//                   if (res.ok) {
//                     alert("Deposit Success");
//                     setShowPaymentForm(false);
//                     setAmount("");
//                     setSelectedPaymentMethod(null);
//                     setTransactionRef("");
//                     setScreenshot(null);
//                     setScreenshotPreview(null);
//                     setError("");
//                   } else {
//                     setError(data.message);
//                   }
//                 }}
//                 className="w-full bg-blue-600 text-white py-2 rounded-md"
//               >
//                 Submit Deposit
//               </button>
//             </div>
//           )}

//         {/* ================= WITHDRAW ================= */}
//         {activeTab === "withdraw" && (
//           <div className="grid lg:grid-cols-2 gap-6">
//             {/* LEFT: Withdraw Form */}
//             <div className="bg-white p-6 rounded-xl shadow-sm border">
//               <h3 className="font-semibold text-lg mb-4">Withdraw Funds</h3>

//               {/* SUCCESS / ERROR */}
//               {withdrawSuccess && (
//                 <p className="text-green-600 text-sm mb-2">{withdrawSuccess}</p>
//               )}
//               {withdrawError && (
//                 <p className="text-red-500 text-sm mb-2">{withdrawError}</p>
//               )}

//               {/* SELECT ACCOUNT */}
//               <label className="text-sm">Select Account</label>
//               <select
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//                 disabled
//               >
//                 <option>
//                   Wallet (${wallet?.balance?.toLocaleString() || "0.00"})
//                 </option>
//               </select>

//               {/* WITHDRAWAL METHOD (DYNAMIC) */}
//               <label className="text-sm">Withdrawal Method</label>
//               <div className="space-y-2 mb-4">
//                 {paymentMethods.length === 0 ? (
//                   <p className="text-gray-500 text-sm">No methods available</p>
//                 ) : (
//                   paymentMethods.map((method) => (
//                     <div
//                       key={method._id}
//                       onClick={() => setSelectedWithdrawMethod(method)}
//                       className={`p-3 border rounded-lg cursor-pointer flex justify-between items-center
//                 ${
//                   selectedWithdrawMethod?._id === method._id
//                     ? "border-blue-500 bg-blue-50"
//                     : "border-gray-200"
//                 }
//               `}
//                     >
//                       <span>{method.type}</span>
//                       <span className="text-xs text-gray-500">
//                         {method.fee || "Free"}
//                       </span>
//                     </div>
//                   ))
//                 )}
//               </div>

//               {/* AMOUNT */}
//               <label className="text-sm">Amount</label>
//               <input
//                 type="number"
//                 value={withdrawAmount}
//                 onChange={(e) => setWithdrawAmount(e.target.value)}
//                 placeholder="Enter amount"
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               />

//               {/* SUBMIT BUTTON */}
//               <button
//                 onClick={() => {
//                   if (
//                     selectedWithdrawMethod?.type === "Crypto" &&
//                     cryptoWithdrawAvailable
//                   ) {
//                     setShowCryptoWithdrawModal(true);
//                   } else {
//                     handleWithdraw();
//                   }
//                 }}
//                 className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700"
//               >
//                 Submit Withdrawal
//               </button>
//             </div>

//             {/* RIGHT: INFO */}
//             <div className="bg-white p-6 rounded-xl shadow-sm border">
//               <h3 className="font-semibold text-lg mb-4">Withdrawal Info</h3>

//               <Info title="Bank Transfer (Processing Time)" desc="24-48 hours" />
//               <Info title="UPI (Processing Time)" desc="4 hours" />
//               <Info title="Minimum Amount" desc="$10" />
//               <Info title="Maximum Amount" desc="$10,000" />
//               <Info title="Status" desc="Requires admin approval" />
//             </div>
//           </div>
//         )}

//         {showCryptoWithdrawModal && (
//           <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
//             <div className="bg-white p-6 rounded-xl w-full max-w-md">
//               <h3 className="text-lg font-semibold mb-4">Crypto Withdrawal</h3>

//               <label className="text-sm">Amount</label>
//               <input
//                 type="number"
//                 value={cryptoWithdrawForm.amount}
//                 onChange={(e) =>
//                   setCryptoWithdrawForm({
//                     ...cryptoWithdrawForm,
//                     amount: e.target.value,
//                   })
//                 }
//                 className="w-full border rounded-md px-3 py-2 mb-3"
//               />

//               <label className="text-sm">Currency</label>
//               <select
//                 value={cryptoWithdrawForm.cryptoCurrency}
//                 onChange={(e) =>
//                   setCryptoWithdrawForm({
//                     ...cryptoWithdrawForm,
//                     cryptoCurrency: e.target.value,
//                   })
//                 }
//                 className="w-full border rounded-md px-3 py-2 mb-3"
//               >
//                 {cryptoWithdrawConfig?.currencies?.map((c) => (
//                   <option key={c} value={c}>
//                     {c}
//                   </option>
//                 ))}
//               </select>

//               <label className="text-sm">Wallet Address</label>
//               <input
//                 type="text"
//                 value={cryptoWithdrawForm.walletAddress}
//                 onChange={(e) =>
//                   setCryptoWithdrawForm({
//                     ...cryptoWithdrawForm,
//                     walletAddress: e.target.value,
//                   })
//                 }
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               />

//               <div className="flex gap-2">
//                 <button
//                   onClick={() => setShowCryptoWithdrawModal(false)}
//                   className="flex-1 border rounded-md py-2"
//                 >
//                   Cancel
//                 </button>

//                 <button
//                   onClick={async () => {
//                     setCryptoWithdrawLoading(true);

//                     try {
//                       const res = await fetch(`${API_URL}/oxapay/withdraw`, {
//                         method: "POST",
//                         headers: {
//                           "Content-Type": "application/json",
//                         },
//                         body: JSON.stringify({
//                           userId: user._id,
//                           amount: parseFloat(cryptoWithdrawForm.amount),
//                           currency: cryptoWithdrawForm.cryptoCurrency,
//                           address: cryptoWithdrawForm.walletAddress,
//                         }),
//                       });

//                       const data = await res.json();

//                       if (res.ok) {
//                         alert("Crypto withdrawal submitted");
//                         setShowCryptoWithdrawModal(false);
//                         setCryptoWithdrawForm({
//                           amount: "",
//                           cryptoCurrency: "USDT",
//                           walletAddress: "",
//                         });
//                       } else {
//                         alert(data.message);
//                       }
//                     } catch (err) {
//                       alert("Error processing crypto withdrawal");
//                     }

//                     setCryptoWithdrawLoading(false);
//                   }}
//                   className="flex-1 bg-green-600 text-white rounded-md py-2"
//                 >
//                   {cryptoWithdrawLoading ? "Processing..." : "Submit"}
//                 </button>
//               </div>
//             </div>
//           </div>
//         )}

//         {/* ================= TRANSFER ================= */}
//         {activeTab === "transfer" && (
//           <div className="max-w-xl">
//             <div className="bg-white p-6 rounded-xl shadow-sm border">
//               <h3 className="font-semibold text-lg">Internal Transfer</h3>
//               <p className="text-sm text-gray-500 mb-4">
//                 Transfer funds between your accounts
//               </p>

//               {/* FROM */}
//               <label className="text-sm">From Account</label>
//               <select
//                 value={fromAccount}
//                 onChange={(e) => {
//                   setFromAccount(e.target.value);
//                   setToAccount("");
//                 }}
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               >
//                 <option value="">Select Account</option>

//                 <option value="wallet">
//                   Wallet - ${wallet?.balance?.toLocaleString() || "0"}
//                 </option>

//                 {accounts
//                   .filter((acc) => !acc.isDemo)
//                   .map((acc) => (
//                     <option key={acc._id} value={acc._id}>
//                       {acc.accountId} - $
//                       {Number(acc.balance || 0).toLocaleString()}
//                     </option>
//                   ))}
//               </select>

//               {/* TO */}
//               <label className="text-sm">To Account</label>
//               <select
//                 value={toAccount}
//                 onChange={(e) => setToAccount(e.target.value)}
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               >
//                 <option value="">Select Account</option>

//                 {fromAccount !== "wallet" && (
//                   <option value="wallet">
//                     Wallet - ${wallet?.balance?.toLocaleString() || "0"}
//                   </option>
//                 )}

//                 {accounts
//                   .filter((acc) => acc._id !== fromAccount && !acc.isDemo)
//                   .map((acc) => (
//                     <option key={acc._id} value={acc._id}>
//                       {acc.accountId} - $
//                       {Number(acc.balance || 0).toLocaleString()}
//                     </option>
//                   ))}
//               </select>

//               {/* AMOUNT */}
//               <label className="text-sm">Amount (USD)</label>
//               <input
//                 type="number"
//                 placeholder="0.00"
//                 value={transferAmount}
//                 onChange={(e) => setTransferAmount(e.target.value)}
//                 className="w-full border rounded-md px-3 py-2 mb-4"
//               />

//               {/* ERROR / SUCCESS */}
//               {transferError && (
//                 <p className="text-red-500 text-sm mb-2">{transferError}</p>
//               )}
//               {transferSuccess && (
//                 <p className="text-green-600 text-sm mb-2">{transferSuccess}</p>
//               )}

//               {/* SUBMIT */}
//               <button
//                 onClick={handleInternalTransfer}
//                 disabled={transferLoading}
//                 className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
//               >
//                 {transferLoading ? "Processing..." : "Transfer Funds"}
//               </button>
//             </div>
//           </div>
//         )}

//         {/* ================= TRANSACTION HISTORY (NEW) ================= */}
//         <div className="mt-6 bg-white rounded-xl shadow-sm border">
//           <div className="p-6 border-b">
//             <h3 className="font-semibold text-lg">Transaction History</h3>
//             <p className="text-sm text-gray-500">
//               Your recent deposits, withdrawals, and transfers
//             </p>
//           </div>

//           <div className="p-6 overflow-x-auto">
//             <table className="w-full text-sm">
//               <thead>
//                 <tr className="border-b text-gray-500 text-left">
//                   <th className="py-2">Transaction ID</th>
//                   <th className="py-2">Type</th>
//                   <th className="py-2">Method</th>
//                   <th className="py-2">Account</th>
//                   <th className="py-2">Date</th>
//                   <th className="py-2">Status</th>
//                   <th className="py-2 text-right">Amount</th>
//                 </tr>
//               </thead>

//               <tbody>
//                 {loadingTransactions ? (
//                   <tr>
//                     <td colSpan="7" className="text-center py-4">
//                       Loading...
//                     </td>
//                   </tr>
//                 ) : transactions.length === 0 ? (
//                   <tr>
//                     <td colSpan="7" className="text-center py-4 text-gray-500">
//                       No transactions found
//                     </td>
//                   </tr>
//                 ) : (
//                   currentTransactions.map((txn) => (
//                     <tr key={txn._id} className="border-b hover:bg-gray-50">
//                       <td className="py-2 font-mono">{txn._id.slice(-6)}</td>

//                       <td className="py-2">{txn.type}</td>

//                       <td className="py-2">
//                         {txn.paymentMethod || "Internal"}
//                       </td>

//                       <td className="py-2 font-mono">{getTransferText(txn)}</td>

//                       <td className="py-2">
//                         {new Date(txn.createdAt).toLocaleString()}
//                       </td>

//                       <td className="py-2">
//                         <span
//                           className={`px-2 py-1 rounded text-xs font-medium ${
//                             txn.status === "Completed" ||
//                             txn.status === "Approved"
//                               ? "bg-green-100 text-green-600"
//                               : txn.status === "Pending"
//                                 ? "bg-yellow-100 text-yellow-600"
//                                 : "bg-red-100 text-red-600"
//                           }`}
//                         >
//                           {txn.status}
//                         </span>
//                       </td>

//                       <td
//                         className={`py-2 text-right font-medium ${
//                           txn.type === "Deposit" ||
//                           txn.type === "Transfer_From_Account"
//                             ? "text-green-600"
//                             : "text-red-600"
//                         }`}
//                       >
//                         {txn.type === "Deposit" ||
//                         txn.type === "Transfer_From_Account"
//                           ? "+"
//                           : "-"}
//                         ${txn.amount?.toLocaleString()}
//                       </td>
//                     </tr>
//                   ))
//                 )}
//               </tbody>
//             </table>

//             <div className="flex justify-between items-center mt-4">
//               <button
//                 onClick={() => setCurrentPage((prev) => prev - 1)}
//                 disabled={currentPage === 1}
//                 className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
//               >
//                 Previous
//               </button>

//               <span className="text-sm text-gray-600">
//                 Page {currentPage} of {totalPages || 1}
//               </span>

//               <button
//                 onClick={() => setCurrentPage((prev) => prev + 1)}
//                 disabled={currentPage === totalPages}
//                 className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
//               >
//                 Next
//               </button>
//             </div>
//           </div>
//         </div>
//       </main>
//     </div>
//   );
// };

// /* COMPONENTS */

// const Card = ({ title, value, sub, color }) => (
//   <div className="bg-white p-5 rounded-xl shadow-sm border">
//     <p className="text-sm text-gray-500">{title}</p>
//     <p className="text-2xl font-bold">{value}</p>
//     <p className={`text-sm ${color}`}>{sub}</p>
//   </div>
// );

// const PaymentItem = ({ method, selected, onSelect }) => {
//   const getIcon = () => {
//     if (method.type === "Bank Transfer") return <Building size={18} />;
//     if (method.type === "UPI") return <Smartphone size={18} />;
//     if (method.type === "QR Code") return <QrCode size={18} />;
//     if (method.type === "Crypto") return <Bitcoin size={18} />;
//     return <Wallet size={18} />;
//   };

//   const getSubtitle = () => {
//     if (method.type === "Bank Transfer") return "1-3 days";
//     if (method.type === "UPI") return "Instant";
//     if (method.type === "QR Code") return "Instant";
//     return "Instant";
//   };

//   return (
//     <div
//       onClick={() => {
//         // Selected method
//         onSelect(method);
//       }}
//       className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition
//         ${selected ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}
//       `}
//     >
//       <div className="flex items-center gap-3">
//         <div className="bg-gray-100 p-2 rounded-md">{getIcon()}</div>

//         <div>
//           <p className="font-medium">{method.type}</p>
//           <p className="text-xs text-gray-500">{getSubtitle()}</p>
//         </div>
//       </div>

//       <span className="text-xs bg-gray-200 px-2 py-1 rounded">
//         {method.fee || "Free"}
//       </span>
//     </div>
//   );
// };

// const Input = ({ label, defaultValue }) => (
//   <div className="mb-3">
//     <label className="text-sm">{label}</label>
//     <input
//       defaultValue={defaultValue}
//       className="w-full border rounded-md px-3 py-2"
//     />
//   </div>
// );

// const Info = ({ title, desc }) => (
//   <div className="flex gap-3 mb-3">
//     <span>⚠</span>
//     <div>
//       <p className="font-medium">{title}</p>
//       <p className="text-sm text-gray-500">{desc}</p>
//     </div>
//   </div>
// );

// export default WalletPage;




// Wallet.jsx

import { API_URL } from "../config/api";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  RefreshCw,
  X,
  Check,
  Clock,
  XCircle,
  Building,
  Smartphone,
  QrCode,
  Send,
  Download,
  ArrowLeft,
  Home,
  Upload,
  ArrowRightLeft,
  Bitcoin,
  ExternalLink,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import Sidebar from "../components/Sidebar";
import { Internal_Transfer } from "./Internal_Transfer";
import NavbarClient from "../components/NavbarClient";
import { useSidebar } from "../context/SidebarContext.jsx";
import { toast } from "react-toastify";
import Footer from "../components/Footer";
import { authHeaders } from "../utils/auth";

const WalletPage = () => {
  const [activeTab, setActiveTab] = useState("deposit");
  const [amount, setAmount] = useState("");

  const [wallet, setWallet] = useState(null);

  const [paymentMethods, setPaymentMethods] = useState([]);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [error, setError] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [screenshot, setScreenshot] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);

  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [selectedWithdrawMethod, setSelectedWithdrawMethod] = useState(null);
  const [withdrawError, setWithdrawError] = useState("");
  const [withdrawSuccess, setWithdrawSuccess] = useState("");

  const [cryptoWithdrawAvailable, setCryptoWithdrawAvailable] = useState(false);
  const [cryptoWithdrawConfig, setCryptoWithdrawConfig] = useState(null);
  const [showCryptoWithdrawModal, setShowCryptoWithdrawModal] = useState(false);
  const [cryptoWithdrawForm, setCryptoWithdrawForm] = useState({
    amount: "",
    cryptoCurrency: "USDT",
    walletAddress: "",
  });
  const [cryptoWithdrawLoading, setCryptoWithdrawLoading] = useState(false);

  const [transferAmount, setTransferAmount] = useState("");

  const [fromAccount, setFromAccount] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");
  const [accounts, setAccounts] = useState([]);

  const [transactions, setTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const { sidebarExpanded } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [withdrawLimits, setWithdrawLimits] = useState({
    min: 0,
    max: 0,
  });

  const rowsPerPage = 10;

  const fileInputRef = useRef(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchPaymentMethods = async () => {
    try {
      const res = await fetch(`${API_URL}/payment-methods`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      setPaymentMethods(data.paymentMethods || []);
    } catch (error) {
      console.error("Error fetching payment methods:", error);
    }
  };

  const fetchWithdrawLimits = async () => {
    try {
      const res = await fetch(`${API_URL}/withdraw-limit`, {
        headers: authHeaders(),
      });
      const data = await res.json();

      if (data.settings) {
        setWithdrawLimits({
          min: data.settings.minWithdrawAmount,
          max: data.settings.maxWithdrawAmount,
        });
      }
    } catch (err) {
      console.error("Error fetching withdraw limits:", err);
    }
  };

  const cards = [
    {
      title: "Available Balance",
      value: `$${wallet?.balance?.toLocaleString() || "0.00"}`,
      sub: "Ready to withdraw",
      color: "text-green-500",
    },
    {
      title: "Pending Deposits",
      value: `$${wallet?.pendingDeposits?.toLocaleString() || "0.00"}`,
      sub: "Pending approval",
      color: "text-yellow-500",
    },
    {
      title: "Pending Withdrawals",
      value: `$${wallet?.pendingWithdrawals?.toLocaleString() || "0.00"}`,
      sub: "Processing",
      color: "text-orange-500",
    },
    {
      title: "Wallet Balance",
      value: `$${wallet?.balance?.toLocaleString() || "0.00"}`,
      sub: "Total wallet value",
      color: "text-blue-500",
    },
  ];

  const tabs = [
    { key: "deposit", label: "Deposit", icon: ArrowDownCircle },
    { key: "withdraw", label: "Withdraw", icon: ArrowUpCircle },
    { key: "transfer", label: "Transfer", icon: ArrowRightLeft },
  ];

  const storedUser = localStorage.getItem("user");
  const user = storedUser ? JSON.parse(storedUser) : null;

  useEffect(() => {
    if (!user?._id) return;

    const fetchWallet = async () => {
      try {
        const res = await fetch(`${API_URL}/wallet/${user._id}`, {
          headers: authHeaders(),
        });
        const data = await res.json();
        setWallet(data.wallet);
      } catch (error) {
        console.error("Error fetching wallet:", error);
      }
    };

    fetchWallet();
    fetchPaymentMethods();
    fetchCryptoWithdrawStatus();
    fetchAccounts();
    fetchTransactions();
    fetchWithdrawLimits(); // ✅ ADD THIS
  }, [user?._id]);

  const fetchCryptoWithdrawStatus = async () => {
    try {
      const res = await fetch(`${API_URL}/oxapay/withdraw/status`, {
        headers: authHeaders(),
      });
      const data = await res.json();

      if (data.success && data.available) {
        setCryptoWithdrawAvailable(true);
        setCryptoWithdrawConfig(data);
      }
    } catch (error) {
      console.error("Crypto withdraw status error:", error);
    }
  };

  useEffect(() => {
    if (!user?._id) return;

    const fetchWallet = async () => {
      try {
        const res = await fetch(`${API_URL}/wallet/${user._id}`, {
          headers: authHeaders(),
        });
        const data = await res.json();
        setWallet(data.wallet);
      } catch (error) {
        console.error("Error fetching wallet:", error);
      }
    };

    fetchWallet();
    fetchPaymentMethods();
    fetchCryptoWithdrawStatus();
    fetchAccounts();
    fetchTransactions(); // ✅ ADD THIS
  }, [user?._id]);

  const getFromBalance = () => {
    if (!fromAccount) return 0;

    if (fromAccount === "wallet") {
      return Number(wallet?.balance || 0);
    }

    const acc = accounts.find((a) => a._id === fromAccount);
    return Number(acc?.balance || 0);
  };

  const fromBalance = getFromBalance();
  const amountNum = Number(transferAmount || 0);
  const isInsufficientBalance = amountNum > fromBalance;

  // ✅ ADD THIS (below all useState)
  useEffect(() => {
    setShowPaymentForm(false);
    setTransactionRef("");
    setScreenshot(null);
    setScreenshotPreview(null);
    // fetchCryptoWithdrawStatus();
  }, [selectedPaymentMethod]);

  const handleWithdraw = async () => {
    /* if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      setWithdrawError("Please enter a valid amount");
      return;
    }

    if (!selectedWithdrawMethod) {
      setWithdrawError("Please select withdrawal method");
      return;
    } */

    if (parseFloat(withdrawAmount) < withdrawLimits.min) {
      setWithdrawError(`Minimum withdraw is $${withdrawLimits.min}`);
      return;
    }

    if (parseFloat(withdrawAmount) > withdrawLimits.max) {
      setWithdrawError(`Maximum withdraw is $${withdrawLimits.max}`);
      return;
    }

    if (wallet && parseFloat(withdrawAmount) > wallet.balance) {
      setWithdrawError("Insufficient balance");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/wallet/withdraw`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          userId: user._id,
          amount: parseFloat(withdrawAmount),
          paymentMethod: selectedWithdrawMethod.type,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setWithdrawSuccess("Withdrawal request submitted!");
        setWithdrawAmount("");
        setSelectedWithdrawMethod(null);
        setWithdrawError("");

        // refresh wallet
        const walletRes = await fetch(`${API_URL}/wallet/${user._id}`, {
          headers: authHeaders(),
        });
        const walletData = await walletRes.json();
        setWallet(walletData.wallet);

        setTimeout(() => setWithdrawSuccess(""), 3000);
      } else {
        setWithdrawError(data.message);
      }
    } catch (err) {
      setWithdrawError("Error submitting withdrawal");
    }
  };

  const fetchAccounts = async () => {
    try {
      const res = await fetch(`${API_URL}/trading-accounts/user/${user._id}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      setAccounts(data.accounts || []);
    } catch (err) {
      console.error("Error fetching accounts", err);
    }
  };

  const handleInternalTransfer = async () => {
    if (!fromAccount || !toAccount || !transferAmount) {
      setTransferError("Please fill all fields");
      return;
    }

    try {
      setTransferLoading(true);

      const res = await fetch(`${API_URL}/transfer/internal-transfer`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          userId: user._id,
          fromAccount,
          toAccount,
          amount: parseFloat(transferAmount),
        }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Transfer successful");
        setTransferSuccess("Transfer successful");
        setTransferError("");
        setTransferAmount("");
      } else {
        setTransferError(data.message);
      }
    } catch (err) {
      setTransferError("Transfer failed");
    } finally {
      setTransferLoading(false);
    }
  };

  const fetchTransactions = async () => {
    if (!user?._id) return;

    setLoadingTransactions(true);

    try {
      const res = await fetch(`${API_URL}/wallet/transactions/${user._id}`, {
        headers: authHeaders(),
      });
      const data = await res.json();

      setTransactions(data.transactions || []);
    } catch (err) {
      console.error("Error fetching transactions:", err);
    } finally {
      setLoadingTransactions(false);
    }
  };

  const getTransferText = (tx) => {
    const getId = (fallback, obj) => fallback || obj?.accountId || "N/A";

    if (tx.type === "Transfer_To_Account") {
      return `Wallet → Account ${getId(tx.toAccountNumber, tx.tradingAccountId)}`;
    }

    if (tx.type === "Transfer_From_Account") {
      return `Account ${getId(tx.fromAccountNumber, tx.tradingAccountId)} → Wallet`;
    }

    if (
      tx.type === "Account_Transfer_Out" ||
      tx.type === "Account_Transfer_In"
    ) {
      return `Account ${getId(tx.fromAccountNumber, tx.fromTradingAccountId)} → Account ${getId(tx.toAccountNumber, tx.toTradingAccountId)}`;
    }

    return tx.type;
  };

  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;

  const currentTransactions = transactions.slice(
    indexOfFirstRow,
    indexOfLastRow,
  );

  const totalPages = Math.ceil(transactions.length / rowsPerPage);

  return (
    <div className="min-h-screen flex bg-[#f4f6fb] text-gray-800">
      <Sidebar activeMenu="Wallet" />

      <main
        className={`flex-1 p-6 overflow-y-auto transition-all duration-300
  ${isDesktop ? (sidebarExpanded ? "ml-[280px]" : "ml-[64px]") : "ml-0"}`}
      >
        <NavbarClient
          title="Funds & Wallet"
          subtitle="Manage your funds easily"
        />

        {/* CARDS */}
        <div className="grid gap-4 mb-6 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {cards.map((card, index) => (
            <Card key={index} {...card} />
          ))}
        </div>

        {/* TABS */}
        {/* <div className="flex gap-2 bg-gray-200 p-1 rounded-lg w-fit mb-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1 rounded-md text-sm font-medium capitalize ${
                activeTab === tab
                  ? "bg-white shadow text-black"
                  : "text-gray-600"
              }`}
            >
              {tab}
            </button>
          ))}
        </div> */}

        <div className="flex gap-2 bg-gray-200 p-1 rounded-lg w-fit mb-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-1 rounded-md text-sm font-medium ${
                  activeTab === tab.key
                    ? "bg-white shadow text-black"
                    : "text-gray-600"
                }`}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ================= DEPOSIT ================= */}
        {activeTab === "deposit" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h3 className="font-semibold text-lg">Deposit Funds</h3>

              <label className="text-sm">Select Account</label>
              <select
                className="w-full border rounded-md px-3 py-2 mb-4"
                value="wallet"
                disabled
              >
                <option value="wallet">
                  Wallet (${wallet?.balance?.toLocaleString() || "0.00"})
                </option>
              </select>

              <label className="text-sm">Amount</label>
              <input
                type="number"
                value={amount || ""}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border rounded-md px-3 py-2 mb-4"
              />

              <div className="flex gap-2 mb-4">
                {[100, 500, 1000, 5000].map((val) => (
                  <button
                    key={val}
                    onClick={() => setAmount(val)}
                    className="flex-1 border rounded-md py-2"
                  >
                    ${val}
                  </button>
                ))}
              </div>

              <button
                disabled={!selectedPaymentMethod || amount <= 0 || !user?._id}
                onClick={() => {
                  console.log("Clicked Continue");
                  console.log("Amount:", amount);
                  console.log("Method:", selectedPaymentMethod);

                  if (!selectedPaymentMethod) {
                    setError("Firstly Select Payment Method");
                    return;
                  }

                  if (amount <= 0) {
                    setError("Enter valid amount");
                    return;
                  }

                  setError("");
                  setShowPaymentForm(true);
                }}
                className="w-full bg-green-600 text-white py-2 rounded-md disabled:opacity-50"
              >
                Continue to Payment
              </button>
              {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h3 className="font-semibold text-lg">Payment Methods</h3>

              <div className="space-y-3 mt-4">
                {paymentMethods.length === 0 ? (
                  <p className="text-gray-500 text-sm">
                    No payment methods available
                  </p>
                ) : (
                  paymentMethods.map((method) => (
                    <PaymentItem
                      key={method._id}
                      method={method}
                      selected={selectedPaymentMethod?._id === method._id}
                      onSelect={setSelectedPaymentMethod}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "deposit" &&
          showPaymentForm &&
          selectedPaymentMethod && (
            <div className="bg-white p-6 rounded-xl shadow-sm border mt-6">
              <h3 className="font-semibold text-lg mb-4">
                Complete Payment ({selectedPaymentMethod.type})
              </h3>

              {/* BANK TRANSFER */}
              {selectedPaymentMethod.type === "Bank Transfer" && (
                <div className="space-y-2 text-sm mb-4">
                  <p>Bank: {selectedPaymentMethod.bankName}</p>
                  <p>Account: {selectedPaymentMethod.accountNumber}</p>
                  <p>Name: {selectedPaymentMethod.accountHolderName}</p>
                  <p>IFSC: {selectedPaymentMethod.ifscCode}</p>
                </div>
              )}

              {/* UPI */}
              {selectedPaymentMethod.type === "UPI" && (
                <p className="mb-4">
                  UPI ID: <b>{selectedPaymentMethod.upiId}</b>
                </p>
              )}

              {/* QR CODE */}
              {selectedPaymentMethod.type === "QR Code" &&
                selectedPaymentMethod.qrCodeImage && (
                  <img
                    src={selectedPaymentMethod.qrCodeImage}
                    alt="QR Code"
                    className="max-h-40 mb-4"
                  />
                )}

              {/* CRYPTO */}
              {selectedPaymentMethod.type === "Crypto" && (
                <div className="mb-4 text-sm">
                  <p>
                    Wallet Address: <b>{selectedPaymentMethod.walletAddress}</b>
                  </p>
                </div>
              )}

              {/* Crypto */}
              {selectedPaymentMethod.type === "Crypto" && (
                <div className="mb-4 text-sm">
                  <p>
                    Wallet Address: <b>{selectedPaymentMethod.walletAddress}</b>
                  </p>
                  <p className="text-gray-500 text-xs mt-1">
                    Send crypto to this address and submit proof below
                  </p>
                </div>
              )}

              {/* Transaction Ref */}
              <input
                type="text"
                placeholder="Transaction Reference"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="w-full border rounded-md px-3 py-2 mb-4"
              />

              {/* Screenshot Upload */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) {
                    setScreenshot(file);
                    setScreenshotPreview(URL.createObjectURL(file));
                  }
                }}
                className="mb-4"
              />

              {screenshotPreview && (
                <img src={screenshotPreview} className="max-h-40 mb-4" />
              )}

              {/* SUBMIT BUTTON */}
              <button
                onClick={async () => {
                  // CALL SAME API FROM Wallet.jsx
                  if (!user || !user._id) {
                    setError("User not logged in. Please login again.");
                    return;
                  }

                  /* const res = await fetch(`${API_URL}/wallet/deposit`, {
                    method: "POST",
                    headers: authHeaders(),
                    body: JSON.stringify({
                      userId: user._id,
                      amount: parseFloat(amount),
                      paymentMethod: selectedPaymentMethod.type,
                      transactionRef,
                      screenshot: screenshotPreview, // optional
                    }),
                  }); */

                  const formData = new FormData();

                  formData.append("userId", user._id);
                  formData.append("amount", parseFloat(amount));
                  formData.append("paymentMethod", selectedPaymentMethod.type);
                  formData.append("transactionRef", transactionRef);

                  // ✅ REAL FILE UPLOAD
                  if (screenshot) {
                    formData.append("screenshot", screenshot);
                  }

                  const res = await fetch(`${API_URL}/wallet/deposit`, {
                    method: "POST",
                    headers: {
                      Authorization: authHeaders().Authorization, // ✅ IMPORTANT
                    },
                    body: formData,
                  });

                  const data = await res.json();
                  console.log("DEPOSIT RESPONSE:", data);

                  if (res.ok) {
                    toast.success("Deposit Request Sended!");
                    setShowPaymentForm(false);
                    setAmount("");
                    setSelectedPaymentMethod(null);
                    setTransactionRef("");
                    setScreenshot(null);
                    setScreenshotPreview(null);
                    setError("");
                  } else {
                    setError(data.message);
                  }
                }}
                className="w-full bg-blue-600 text-white py-2 rounded-md"
              >
                Submit Deposit
              </button>
            </div>
          )}

        {/* ================= WITHDRAW ================= */}
        {activeTab === "withdraw" && (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* LEFT: Withdraw Form */}
            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h3 className="font-semibold text-lg mb-4">Withdraw Funds</h3>

              {/* SUCCESS / ERROR */}
              {withdrawSuccess && (
                <p className="text-green-600 text-sm mb-2">{withdrawSuccess}</p>
              )}
              {withdrawError && (
                <p className="text-red-500 text-sm mb-2">{withdrawError}</p>
              )}

              {/* SELECT ACCOUNT */}
              <label className="text-sm">Select Account</label>
              <select
                className="w-full border rounded-md px-3 py-2 mb-4"
                disabled
              >
                <option>
                  Wallet (${wallet?.balance?.toLocaleString() || "0.00"})
                </option>
              </select>

              {/* WITHDRAWAL METHOD (DYNAMIC) */}
              <label className="text-sm">Withdrawal Method</label>
              <div className="space-y-2 mb-4">
                {paymentMethods.length === 0 ? (
                  <p className="text-gray-500 text-sm">No methods available</p>
                ) : (
                  paymentMethods.map((method) => (
                    <div
                      key={method._id}
                      onClick={() => setSelectedWithdrawMethod(method)}
                      className={`p-3 border rounded-lg cursor-pointer flex justify-between items-center
                ${
                  selectedWithdrawMethod?._id === method._id
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200"
                }
              `}
                    >
                      <span>{method.type}</span>
                      <span className="text-xs text-gray-500">
                        {method.fee || "Free"}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* AMOUNT */}
              <label className="text-sm">Amount</label>
              <input
                type="number"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full border rounded-md px-3 py-2 mb-4"
              />

              {/* SUBMIT BUTTON */}
              <button
                onClick={() => {
                  if (
                    selectedWithdrawMethod?.type === "Crypto" &&
                    cryptoWithdrawAvailable
                  ) {
                    setShowCryptoWithdrawModal(true);
                  } else {
                    handleWithdraw();
                  }
                }}
                className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700"
              >
                Submit Withdrawal
              </button>
            </div>

            {/* RIGHT: INFO */}
            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h3 className="font-semibold text-lg mb-4">Withdrawal Info</h3>

              <Info
                title="Bank Transfer (Processing Time)"
                desc="24-48 hours"
              />
              <Info title="UPI (Processing Time)" desc="4 hours" />
              <Info
                title="Minimum Amount"
                desc={`$${withdrawLimits.min || 0}`}
              />

              <Info
                title="Maximum Amount"
                desc={`$${withdrawLimits.max || 0}`}
              />
              <Info title="Status" desc="Requires admin approval" />
            </div>
          </div>
        )}

        {showCryptoWithdrawModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-xl w-full max-w-md">
              <h3 className="text-lg font-semibold mb-4">Crypto Withdrawal</h3>

              <label className="text-sm">Amount</label>
              <input
                type="number"
                value={cryptoWithdrawForm.amount}
                onChange={(e) =>
                  setCryptoWithdrawForm({
                    ...cryptoWithdrawForm,
                    amount: e.target.value,
                  })
                }
                className="w-full border rounded-md px-3 py-2 mb-3"
              />

              <label className="text-sm">Currency</label>
              <select
                value={cryptoWithdrawForm.cryptoCurrency}
                onChange={(e) =>
                  setCryptoWithdrawForm({
                    ...cryptoWithdrawForm,
                    cryptoCurrency: e.target.value,
                  })
                }
                className="w-full border rounded-md px-3 py-2 mb-3"
              >
                {cryptoWithdrawConfig?.currencies?.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <label className="text-sm">Wallet Address</label>
              <input
                type="text"
                value={cryptoWithdrawForm.walletAddress}
                onChange={(e) =>
                  setCryptoWithdrawForm({
                    ...cryptoWithdrawForm,
                    walletAddress: e.target.value,
                  })
                }
                className="w-full border rounded-md px-3 py-2 mb-4"
              />

              <div className="flex gap-2">
                <button
                  onClick={() => setShowCryptoWithdrawModal(false)}
                  className="flex-1 border rounded-md py-2"
                >
                  Cancel
                </button>

                <button
                  onClick={async () => {
                    setCryptoWithdrawLoading(true);

                    try {
                      const res = await fetch(`${API_URL}/oxapay/withdraw`, {
                        method: "POST",
                        headers: authHeaders(),
                        body: JSON.stringify({
                          userId: user._id,
                          amount: parseFloat(cryptoWithdrawForm.amount),
                          currency: cryptoWithdrawForm.cryptoCurrency,
                          address: cryptoWithdrawForm.walletAddress,
                        }),
                      });

                      const data = await res.json();

                      if (res.ok) {
                        toast.success("Crypto withdrawal submitted");
                        setShowCryptoWithdrawModal(false);
                        setCryptoWithdrawForm({
                          amount: "",
                          cryptoCurrency: "USDT",
                          walletAddress: "",
                        });
                      } else {
                        toast.error(data.message || "Crypto withdrawal failed");
                      }
                    } catch (err) {
                      toast.error("Error processing crypto withdrawal ❌");
                    }

                    setCryptoWithdrawLoading(false);
                  }}
                  className="flex-1 bg-green-600 text-white rounded-md py-2"
                >
                  {cryptoWithdrawLoading ? "Processing..." : "Submit"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TRANSFER ================= */}
        {activeTab === "transfer" && (
          <div className="max-w-xl">
            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h3 className="font-semibold text-lg">Internal Transfer</h3>
              <p className="text-sm text-gray-500 mb-4">
                Transfer funds between your accounts
              </p>

              {/* FROM */}
              <label className="text-sm">From Account</label>
              <select
                value={fromAccount}
                onChange={(e) => {
                  setFromAccount(e.target.value);
                  setToAccount("");
                }}
                className="w-full border rounded-md px-3 py-2 mb-4"
              >
                <option value="">Select Account</option>

                <option value="wallet">
                  Wallet - ${wallet?.balance?.toLocaleString() || "0"}
                </option>

                {accounts
                  .filter((acc) => !acc.isDemo)
                  .map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.accountId} - $
                      {Number(acc.balance || 0).toLocaleString()}
                    </option>
                  ))}
              </select>

              {/* TO */}
              <label className="text-sm">To Account</label>
              <select
                value={toAccount}
                onChange={(e) => setToAccount(e.target.value)}
                className="w-full border rounded-md px-3 py-2 mb-4"
              >
                <option value="">Select Account</option>

                {fromAccount !== "wallet" && (
                  <option value="wallet">
                    Wallet - ${wallet?.balance?.toLocaleString() || "0"}
                  </option>
                )}

                {accounts
                  .filter((acc) => acc._id !== fromAccount && !acc.isDemo)
                  .map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.accountId} - $
                      {Number(acc.balance || 0).toLocaleString()}
                    </option>
                  ))}
              </select>

              {/* AMOUNT */}
              <label className="text-sm">Amount (USD)</label>
              <input
                type="number"
                placeholder="0.00"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                className="w-full border rounded-md px-3 py-2 mb-4"
              />

              {/* ERROR / SUCCESS */}
              {transferError && (
                <p className="text-red-500 text-sm mb-2">{transferError}</p>
              )}
              {transferSuccess && (
                <p className="text-green-600 text-sm mb-2">{transferSuccess}</p>
              )}

              {/* SUBMIT */}
              <button
                onClick={handleInternalTransfer}
                disabled={transferLoading}
                className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                {transferLoading ? "Processing..." : "Transfer Funds"}
              </button>
            </div>
          </div>
        )}

        {/* ================= TRANSACTION HISTORY (NEW) ================= */}
        <div className="mt-6 bg-white rounded-xl shadow-sm border">
          <div className="p-6 border-b">
            <h3 className="font-semibold text-lg">Transaction History</h3>
            <p className="text-sm text-gray-500">
              Your recent deposits, withdrawals, and transfers
            </p>
          </div>

          <div className="p-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-gray-500 text-left">
                  <th className="py-2">Transaction ID</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Method</th>
                  <th className="py-2">Account</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>

              <tbody>
                {loadingTransactions ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      Loading...
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-gray-500">
                      No transactions found
                    </td>
                  </tr>
                ) : (
                  currentTransactions.map((txn) => (
                    <tr key={txn._id} className="border-b hover:bg-gray-50">
                      <td className="py-2 font-mono">{txn._id.slice(-6)}</td>

                      <td className="py-2">{txn.type}</td>

                      <td className="py-2">
                        {txn.paymentMethod || "Internal"}
                      </td>

                      <td className="py-2 font-mono">{getTransferText(txn)}</td>

                      <td className="py-2">
                        {new Date(txn.createdAt).toLocaleString()}
                      </td>

                      <td className="py-2">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            txn.status === "Completed" ||
                            txn.status === "Approved"
                              ? "bg-green-100 text-green-600"
                              : txn.status === "Pending"
                                ? "bg-yellow-100 text-yellow-600"
                                : "bg-red-100 text-red-600"
                          }`}
                        >
                          {txn.status}
                        </span>
                      </td>

                      <td
                        className={`py-2 text-right font-medium ${
                          txn.type === "Deposit" ||
                          txn.type === "Transfer_From_Account"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {txn.type === "Deposit" ||
                        txn.type === "Transfer_From_Account"
                          ? "+"
                          : "-"}
                        ${txn.amount?.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="flex justify-between items-center mt-4">
              <button
                onClick={() => setCurrentPage((prev) => prev - 1)}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
              >
                Previous
              </button>

              <span className="text-sm text-gray-600">
                Page {currentPage} of {totalPages || 1}
              </span>

              <button
                onClick={() => setCurrentPage((prev) => prev + 1)}
                disabled={currentPage === totalPages}
                className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
};

/* COMPONENTS */

const Card = ({ title, value, sub, color }) => (
  <div className="bg-white p-5 rounded-xl shadow-sm border">
    <p className="text-sm text-gray-500">{title}</p>
    <p className="text-2xl font-bold">{value}</p>
    <p className={`text-sm ${color}`}>{sub}</p>
  </div>
);

const PaymentItem = ({ method, selected, onSelect }) => {
  const getIcon = () => {
    if (method.type === "Bank Transfer") return <Building size={18} />;
    if (method.type === "UPI") return <Smartphone size={18} />;
    if (method.type === "QR Code") return <QrCode size={18} />;
    if (method.type === "Crypto") return <Bitcoin size={18} />;
    return <Wallet size={18} />;
  };

  const getSubtitle = () => {
    if (method.type === "Bank Transfer") return "1-3 days";
    if (method.type === "UPI") return "Instant";
    if (method.type === "QR Code") return "Instant";
    return "Instant";
  };

  return (
    <div
      onClick={() => {
        console.log("Selected:", method);
        onSelect(method);
      }}
      className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition
        ${selected ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}
      `}
    >
      <div className="flex items-center gap-3">
        <div className="bg-gray-100 p-2 rounded-md">{getIcon()}</div>

        <div>
          <p className="font-medium">{method.type}</p>
          <p className="text-xs text-gray-500">{getSubtitle()}</p>
        </div>
      </div>

      <span className="text-xs bg-gray-200 px-2 py-1 rounded">
        {method.fee || "Free"}
      </span>
    </div>
  );
};

const Input = ({ label, defaultValue }) => (
  <div className="mb-3">
    <label className="text-sm">{label}</label>
    <input
      defaultValue={defaultValue}
      className="w-full border rounded-md px-3 py-2"
    />
  </div>
);

const Info = ({ title, desc }) => (
  <div className="flex gap-3 mb-3">
    <span>⚠</span>
    <div>
      <p className="font-medium">{title}</p>
      <p className="text-sm text-gray-500">{desc}</p>
    </div>
  </div>
);

export default WalletPage;
