// OrderBook.jsx

import { API_URL } from "../config/api";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Download,
  Activity,
  History,
  Clock,
  ArrowLeft,
  Home,
  Sun,
  Moon,
  FileSpreadsheet,
} from "lucide-react";
import * as XLSX from "xlsx";
import React from "react";
import { useTheme } from "../context/ThemeContext";
import Sidebar from "../components/Sidebar";
import NavbarClient from "../components/NavbarClient";
import { useSidebar } from "../context/SidebarContext.jsx";
import Footer from "../components/Footer";
import { authHeaders } from "../utils/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { 
  StatCard, 
  LoadingSkeleton, 
  ClosePositionModal, 
  EmptyState 
} from "./OrderBookComponents";

const OrderBook = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [activeTab, setActiveTab ] = useState("positions"); // positions, history, pending
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [livePrices, setLivePrices] = useState({});
  const [historyType, setHistoryType] = useState("all"); // all, trades, transactions
  const [historyFilter, setHistoryFilter] = useState("month");
  const [currentPage, setCurrentPage] = useState(1);
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const { sidebarExpanded } = useSidebar();
  
  // Close Modal State
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [selectedTradeToClose, setSelectedTradeToClose] = useState(null);
  
  const queryClient = useQueryClient();
  const itemsPerPage = 20;

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // React Query Fetchers
  const { data: accountsData } = useQuery({
    queryKey: ['accounts', user._id],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/trading-accounts/user/${user._id}`, { headers: authHeaders() });
      const data = await res.json();
      return data.accounts || [];
    },
    enabled: !!user._id,
  });

  const { data: tradesData, isLoading: tradesLoading } = useQuery({
    queryKey: ['user-trades', user._id],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/trade/user-trades/${user._id}`, { headers: authHeaders() });
      const data = await res.json();
      return data;
    },
    enabled: !!user._id,
    refetchInterval: 10000, 
  });

  const { data: txData } = useQuery({
    queryKey: ['transactions', user._id],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/wallet/transactions/${user._id}`, { headers: authHeaders() });
      const data = await res.json();
      return data.transactions || [];
    },
    enabled: !!user._id,
  });

  const accounts = accountsData || [];
  const openTradesRaw = tradesData?.openTrades || [];
  const closedTradesRaw = tradesData?.closedTrades || [];
  const pendingOrdersRaw = tradesData?.pendingOrders || [];
  const transactions = txData || [];

  const openTrades = selectedAccount === "all" ? openTradesRaw : openTradesRaw.filter(t => t.tradingAccountId === selectedAccount);
  const closedTrades = selectedAccount === "all" ? closedTradesRaw : closedTradesRaw.filter(t => t.tradingAccountId === selectedAccount);
  const pendingOrders = selectedAccount === "all" ? pendingOrdersRaw : pendingOrdersRaw.filter(t => t.tradingAccountId === selectedAccount);

  useEffect(() => {
    const fetchPrices = async () => {
      const symbols = [...new Set(openTrades.map((t) => t.symbol))];
      if (symbols.length === 0) return;

      try {
        const res = await fetch(`${API_URL}/prices/batch`, {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ symbols }),
        });
        const data = await res.json();
        if (data.success && data.prices) {
          setLivePrices(data.prices);
        }
      } catch (e) {
        console.error("Error fetching prices:", e);
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 3000);
    return () => clearInterval(interval);
  }, [openTrades.length]);

  const calculateFloatingPnl = (trade) => {
    const prices = livePrices[trade.symbol];
    if (!prices || (!prices.bid && !prices.rawBid)) return 0;

    const bidToUse = prices.rawBid || prices.bid;
    const askToUse = prices.rawAsk || prices.ask;
    const currentPrice = trade.side === "BUY" ? bidToUse : askToUse;
    
    if (!currentPrice) return 0;

    const contractSize = trade.contractSize || getContractSize(trade.symbol);
    const pnl =
      trade.side === "BUY"
        ? (currentPrice - trade.openPrice) * trade.quantity * contractSize
        : (trade.openPrice - currentPrice) * trade.quantity * contractSize;

    return pnl - (trade.commission || 0) - (trade.swap || 0);
  };

  const getContractSize = (symbol) => {
    if (symbol === "XAUUSD") return 100;
    if (symbol === "XAGUSD") return 5000;
    if (["BTCUSD", "ETHUSD"].includes(symbol)) return 1;
    return 100000;
  };

  const getTotalPnl = () => {
    return openTrades.reduce((sum, trade) => sum + calculateFloatingPnl(trade), 0);
  };

  const getHistoryTotalPnl = () => {
    return getFilteredHistory().reduce((sum, trade) => sum + (trade.realizedPnl || 0), 0);
  };

  const getFilteredHistory = () => {
    const now = new Date();
    const filteredTrades = closedTrades
      .filter((trade) => {
        if (historyFilter === "all") return true;
        const tradeDate = new Date(trade.closedAt);
        if (historyFilter === "today") return tradeDate.toDateString() === now.toDateString();
        if (historyFilter === "week") return tradeDate >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        if (historyFilter === "month") return tradeDate >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        if (historyFilter === "year") return tradeDate >= new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        if (historyFilter === "custom" && customStartDate) {
          const startDate = new Date(customStartDate);
          startDate.setHours(0, 0, 0, 0);
          const endDate = customEndDate ? new Date(customEndDate) : new Date(customStartDate);
          endDate.setHours(23, 59, 59, 999);
          return tradeDate >= startDate && tradeDate <= endDate;
        }
        return true;
      })
      .map((t) => ({ ...t, historyType: "trade" }));

    const filteredTransactions = transactions
      .filter((tx) => {
        if (historyFilter === "all") return true;
        const txDate = new Date(tx.createdAt);
        if (historyFilter === "today") return txDate.toDateString() === now.toDateString();
        if (historyFilter === "week") return txDate >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        if (historyFilter === "month") return txDate >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        if (historyFilter === "year") return txDate >= new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        if (historyFilter === "custom" && customStartDate) {
          const startDate = new Date(customStartDate);
          startDate.setHours(0, 0, 0, 0);
          const endDate = customEndDate ? new Date(customEndDate) : new Date(customStartDate);
          endDate.setHours(23, 59, 59, 999);
          return txDate >= startDate && txDate <= endDate;
        }
        return true;
      })
      .map((tx) => ({ ...tx, historyType: "transaction" }));

    let combined = [];
    if (historyType === "all") combined = [...filteredTrades, ...filteredTransactions];
    else if (historyType === "trades") combined = filteredTrades;
    else combined = filteredTransactions;

    return combined.sort((a, b) => new Date(b.closedAt || b.createdAt) - new Date(a.closedAt || a.createdAt));
  };

  const getPaginatedHistory = () => {
    const filtered = getFilteredHistory();
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filtered.slice(startIndex, startIndex + itemsPerPage);
  };

  const totalPages = Math.ceil(getFilteredHistory().length / itemsPerPage);

  const exportToExcel = (data, filename) => {
    // Transform data for Excel
    const worksheetData = data.map((item) => {
      const isTrade = item.historyType === "trade" || activeTab === "positions" || activeTab === "pending";
      
      if (isTrade) {
        return {
          "Date": new Date(item.closedAt || item.openedAt || item.createdAt).toLocaleString(),
          "Account": item.accountName || "N/A",
          "Symbol": item.symbol,
          "Side": item.side,
          "Quantity": item.quantity,
          "Open Price": item.openPrice?.toFixed(5),
          "Close Price": item.closePrice?.toFixed(5) || "-",
          "P&L": (item.realizedPnl || (item.side ? calculateFloatingPnl(item) : 0)).toFixed(2),
          "Status": item.status || "N/A"
        };
      } else {
        // Transaction data
        return {
          "Date": new Date(item.createdAt).toLocaleString(),
          "Type": item.type,
          "Details": item.paymentMethod || "Wallet",
          "Amount": `$${item.amount?.toFixed(2)}`,
          "Status": item.status,
          "Reference": item.referenceId || "-"
        };
      }
    });

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    
    // Set column widths
    const maxWidths = {};
    worksheetData.forEach(row => {
      Object.keys(row).forEach(key => {
        const val = row[key] ? row[key].toString() : "";
        maxWidths[key] = Math.max(maxWidths[key] || 10, val.length + 2, key.length + 2);
      });
    });
    
    worksheet["!cols"] = Object.keys(maxWidths).map(key => ({ wch: maxWidths[key] }));

    // Create workbook
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Order Report");

    // Generate file
    XLSX.writeFile(workbook, `${filename}_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success(`Excel report generated: ${filename}.xlsx`);
  };

  const handleCloseTrade = async (trade, quantityToClose) => {
    setCloseModalOpen(false);
    try {
      const priceData = livePrices[trade.symbol];
      const bid = priceData?.rawBid || priceData?.bid;
      const ask = priceData?.rawAsk || priceData?.ask;

      if (!bid || !ask) {
        toast.error("Unable to get current price. Please try again.");
        return;
      }

      const res = await fetch(`${API_URL}/trade/close`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ tradeId: trade._id, bid, ask, quantity: quantityToClose }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        toast.success(`Trade ${quantityToClose < trade.quantity ? 'partially' : ''} closed! Realized P&L: $${data.realizedPnl?.toFixed(2) || "0.00"}`);
        queryClient.invalidateQueries(['user-trades']);
      } else {
        toast.error(data.message || "Failed to close trade");
      }
    } catch (error) {
      console.error("Close trade error:", error);
      toast.error("Error closing trade");
    }
  };

  const handleCancelOrder = async (order) => {
    if (!confirm(`Cancel pending ${order.side} ${order.quantity} ${order.symbol} order?`)) return;
    try {
      const res = await fetch(`${API_URL}/trade/cancel`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ tradeId: order._id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Order cancelled successfully");
        queryClient.invalidateQueries(['user-trades']);
      } else {
        toast.error(data.message || "Failed to cancel order");
      }
    } catch (error) {
      console.error("Cancel order error:", error);
      toast.error("Error cancelling order");
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
  };

  return (
    <div className="flex bg-gray-100 min-h-screen">
      <Sidebar />
      <div className={`flex-1 overflow-y-auto p-6 transition-all duration-300 ${isMobile ? "ml-0" : sidebarExpanded ? "ml-[280px]" : "ml-[64px]"}`}>
        <NavbarClient title="Order Book" subtitle="Manage and track your buy and sell orders" />

        <div className={`${isMobile ? "p-4" : ""}`}>
          {/* Stats Bar */}
          <div className={`grid ${isMobile ? "grid-cols-1 gap-3" : "grid-cols-4 gap-4"} mb-4`}>
            <div className={`rounded-2xl p-4 border bg-white border-gray-100 shadow-sm`}>
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2 tracking-widest">Portfolio Source</label>
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-sm font-bold bg-gray-50 border border-gray-100 text-gray-900 focus:ring-2 focus:ring-accent-green/20 outline-none"
              >
                <option value="all">Consolidated View</option>
                {accounts.map((acc) => (<option key={acc._id} value={acc._id}>Account: {acc.accountId}</option>))}
              </select>
            </div>

            <StatCard title="Active Positions" value={openTrades.length} icon={Activity} isDarkMode={isDarkMode} />
            <StatCard 
              title="Floating P&L" 
              value={`${getTotalPnl() >= 0 ? "+" : ""}$${getTotalPnl().toFixed(2)}`} 
              type={getTotalPnl() >= 0 ? 'success' : 'danger'}
              icon={TrendingUp}
              isDarkMode={isDarkMode} 
            />
            <StatCard 
              title="Realized P&L" 
              value={`${getHistoryTotalPnl() >= 0 ? "+" : ""}$${getHistoryTotalPnl().toFixed(2)}`} 
              type={getHistoryTotalPnl() >= 0 ? 'success' : 'danger'}
              icon={History}
              isDarkMode={isDarkMode} 
            />
          </div>

          {/* Main Content Card */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden mb-8">
            <div className="flex border-b border-gray-200">
              <button onClick={() => setActiveTab("positions")} className={`flex-1 py-3 px-4 text-sm font-medium flex items-center justify-center gap-2 ${activeTab === "positions" ? "bg-accent-green/10 text-accent-green border-b-2 border-accent-green" : "text-gray-600 hover:text-gray-900"}`}>
                <Activity size={16} /> Positions ({openTrades.length})
              </button>
              <button onClick={() => setActiveTab("history")} className={`flex-1 py-3 px-4 text-sm font-medium flex items-center justify-center gap-2 ${activeTab === "history" ? "bg-accent-green/10 text-accent-green border-b-2 border-accent-green" : "text-gray-600 hover:text-gray-900"}`}>
                <History size={16} /> History ({closedTrades.length + transactions.length})
              </button>
              <button onClick={() => setActiveTab("pending")} className={`flex-1 py-3 px-4 text-sm font-medium flex items-center justify-center gap-2 ${activeTab === "pending" ? "bg-accent-green/10 text-accent-green border-b-2 border-accent-green" : "text-gray-600 hover:text-gray-900"}`}>
                <Clock size={16} /> Pending ({pendingOrders.length})
              </button>
            </div>

            <div className="p-3 border-b border-gray-200 flex items-center justify-between">
              <button onClick={() => queryClient.invalidateQueries(['user-trades'])} className="flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700">
                <RefreshCw size={14} className={tradesLoading ? "animate-spin" : ""} /> Manual Sync
              </button>
              <button 
                onClick={() => 
                  exportToExcel(
                    activeTab === "positions" ? openTrades : (activeTab === "pending" ? pendingOrders : closedTrades), 
                    activeTab
                  )
                } 
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all duration-300 shadow-sm hover:shadow-md active:scale-95"
              >
                <FileSpreadsheet size={16} /> Export to Excel
              </button>
            </div>

            <div className="relative min-h-[400px]">
              {tradesLoading ? (
                <LoadingSkeleton count={8} />
              ) : (
                <div className="overflow-x-auto">
                  {/* Tab Contents */}
                  {activeTab === "positions" && (
                    openTrades.length === 0 ? (
                      <EmptyState icon={Activity} message="No active positions" subtitle="Your currently running trades will appear here" />
                    ) : (
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                          <tr>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Account</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Symbol</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Side</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Qty</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Open Price</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Current</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">P&L</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">SL/TP</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {openTrades.map((trade) => {
                            const pnl = calculateFloatingPnl(trade);
                            const currentPrice = livePrices[trade.symbol]?.[trade.side === "BUY" ? "bid" : "ask"] || livePrices[trade.symbol]?.rawBid || livePrices[trade.symbol]?.rawAsk;
                            return (
                              <tr key={trade._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                <td className="py-3 px-4 text-gray-600">{trade.accountName}</td>
                                <td className="py-3 px-4 font-bold text-gray-900">{trade.symbol}</td>
                                <td className="py-3 px-4">
                                  <span className={`flex items-center gap-1 font-bold ${trade.side === "BUY" ? "text-emerald-600" : "text-rose-600"}`}>
                                    {trade.side}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-gray-900 font-medium">{trade.quantity}</td>
                                <td className="py-3 px-4 text-gray-600">{trade.openPrice?.toFixed(5)}</td>
                                <td className="py-3 px-4 text-gray-900 font-bold">{currentPrice?.toFixed(5) || "-"}</td>
                                <td className={`py-3 px-4 font-bold ${pnl >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                  {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
                                </td>
                                <td className="py-3 px-4 text-gray-500 text-[10px]">
                                  <div>SL: <span className="text-gray-900 font-medium">{trade.stopLoss || "-"}</span></div>
                                  <div>TP: <span className="text-gray-900 font-medium">{trade.takeProfit || "-"}</span></div>
                                </td>
                                <td className="py-3 px-4">
                                  <button
                                    onClick={() => { setSelectedTradeToClose(trade); setCloseModalOpen(true); }}
                                    className="bg-blue-600 text-white hover:bg-blue-700 px-4 py-1.5 rounded-xl text-xs font-bold transition-all duration-300 shadow-sm hover:shadow-md active:scale-95"
                                  >
                                    Close
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )
                  )}

                  {activeTab === "history" && (
                    <div className="flex flex-col">
                      <div className="flex flex-wrap items-center gap-2 p-3 bg-gray-50/50">
                        <div className="flex items-center gap-1 mr-4 pr-4 border-r border-gray-200">
                          {[{ key: "all", label: "All" }, { key: "trades", label: "Trades" }, { key: "transactions", label: "Transactions" }].map((type) => (
                            <button key={type.key} onClick={() => { setHistoryType(type.key); setCurrentPage(1); }} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${historyType === type.key ? "bg-blue-600 text-white" : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"}`}>{type.label}</button>
                          ))}
                        </div>
                        {[{ key: "all", label: "All" }, { key: "today", label: "Today" }, { key: "week", label: "Week" }, { key: "month", label: "Month" }].map((filter) => (
                           <button key={filter.key} onClick={() => { setHistoryFilter(filter.key); setCurrentPage(1); }} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${historyFilter === filter.key ? "bg-emerald-600 text-white" : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"}`}>{filter.label}</button>
                        ))}
                      </div>

                      {getFilteredHistory().length === 0 ? (
                        <EmptyState icon={History} message="No history found" subtitle="Your completed activities will show up here" />
                      ) : (
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                              <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Date</th>
                              <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Type</th>
                              <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Details</th>
                              <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Qty/Amt</th>
                              <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Result</th>
                            </tr>
                          </thead>
                          <tbody>
                            {getPaginatedHistory().map((item) => (
                              <tr key={item._id} className="border-b border-gray-100 hover:bg-gray-50">
                                <td className="py-3 px-4 text-gray-500 text-xs">{formatDate(item.closedAt || item.createdAt)}</td>
                                <td className="py-3 px-4">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${item.historyType === 'trade' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                    {item.historyType === 'trade' ? 'Trade' : item.type}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-bold text-gray-900">{item.historyType === 'trade' ? item.symbol : (item.paymentMethod || 'Wallet')}</td>
                                <td className="py-3 px-4 font-medium text-gray-900">{item.historyType === 'trade' ? item.quantity : `$${item.amount?.toFixed(2)}`}</td>
                                <td className={`py-3 px-4 font-bold ${ (item.realizedPnl || 0) >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                  {(item.realizedPnl || 0) >= 0 ? "+" : ""}${(item.realizedPnl || 0).toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      
                      {totalPages > 1 && (
                        <div className="flex items-center justify-between p-4 border-t border-gray-100">
                          <span className="text-xs text-gray-400">Page {currentPage} of {totalPages}</span>
                          <div className="flex gap-2">
                            <button onClick={() => setCurrentPage(p => Math.max(1, p-1))} disabled={currentPage === 1} className="px-3 py-1 bg-white border border-gray-200 rounded text-xs disabled:opacity-50">Prev</button>
                            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p+1))} disabled={currentPage === totalPages} className="px-3 py-1 bg-white border border-gray-200 rounded text-xs disabled:opacity-50">Next</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === "pending" && (
                    pendingOrders.length === 0 ? (
                      <EmptyState icon={Clock} message="No pending orders" />
                    ) : (
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                          <tr>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Symbol</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Side</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Qty</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Target</th>
                            <th className="text-left text-gray-500 font-medium py-3 px-4 uppercase text-[10px]">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingOrders.map((order) => (
                            <tr key={order._id} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="py-3 px-4 font-bold">{order.symbol}</td>
                              <td className="py-3 px-4">
                                <span className={`font-bold ${order.side === "BUY" ? "text-emerald-600" : "text-rose-600"}`}>{order.side}</span>
                              </td>
                              <td className="py-3 px-4">{order.quantity}</td>
                              <td className="py-3 px-4 font-medium text-blue-600">{(order.limitPrice || order.stopPrice)?.toFixed(5)}</td>
                              <td className="py-3 px-4">
                                <button 
                                  onClick={() => handleCancelOrder(order)} 
                                  className="text-rose-600 hover:text-rose-700 font-bold text-xs uppercase px-3 py-1.5 border border-rose-200 rounded-xl hover:bg-rose-50 transition-all duration-300 active:scale-95"
                                >
                                  Cancel
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
          <Footer />
        </div>
        
        <ClosePositionModal
          isOpen={closeModalOpen}
          onClose={() => setCloseModalOpen(false)}
          trade={selectedTradeToClose}
          currentPrice={selectedTradeToClose ? (
            livePrices[selectedTradeToClose.symbol]?.[selectedTradeToClose.side === "BUY" ? "bid" : "ask"] || 
            livePrices[selectedTradeToClose.symbol]?.rawBid || 
            livePrices[selectedTradeToClose.symbol]?.rawAsk || 
            selectedTradeToClose.openPrice
          ) : 0}
          onConfirm={handleCloseTrade}
          isDarkMode={isDarkMode}
        />
      </div>
    </div>
  );
};

export default OrderBook;
