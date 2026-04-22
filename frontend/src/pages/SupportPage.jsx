
// SupportPage.jsx

import { API_URL } from "../config/api";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MessageCircle,
  Send,
  Clock,
  CheckCircle,
  AlertCircle,
  Plus,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import Sidebar from "../components/Sidebar";
import NavbarClient from "../components/NavbarClient";
import Footer from "../components/Footer";
import { useSidebar } from "../context/SidebarContext";
import { authHeaders } from '../utils/auth'

const SupportPage = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const [activeTab, setActiveTab] = useState("new");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("general");
  const [submitting, setSubmitting] = useState(false);
  const [challengeModeEnabled, setChallengeModeEnabled] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const { sidebarExpanded } = useSidebar();

  // const { isDarkMode, toggleDarkMode } = useTheme();
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => { 
    fetchChallengeStatus();
    fetchTickets();
  }, []);

  const fetchChallengeStatus = async () => {
    try {
      const res = await fetch(`${API_URL}/prop/status`, {
        headers: authHeaders()
      });
      const data = await res.json();
      if (data.success) setChallengeModeEnabled(data.enabled);
    } catch (error) {}
  };

  const fetchTickets = async () => {
    try {
      const res = await fetch(`${API_URL}/support/user/${user._id}`, {
        headers: authHeaders()
      });
      const data = await res.json();
      setTickets(data.tickets || []);
    } catch (error) {
      console.error("Error fetching tickets:", error);
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject || !message) {
      toast.warning("Please fill in all fields");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/support/create`, {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: user._id,
          subject,
          message,
          category: category.toUpperCase(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Ticket submitted successfully!");
        setSubject("");
        setMessage("");
        setCategory("general");
        setActiveTab("history");
        fetchTickets();
      } else {
        toast.error(data.message || "Failed to submit ticket");
      }
    } catch (error) {
      console.error("Error submitting ticket:", error);
      toast.error("Failed to submit ticket");
    }
    setSubmitting(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/user/login");
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "OPEN":
        return <Clock size={16} className="text-yellow-500" />;
      case "IN_PROGRESS":
        return <AlertCircle size={16} className="text-blue-500" />;
      case "WAITING_USER":
        return <AlertCircle size={16} className="text-orange-500" />;
      case "RESOLVED":
        return <CheckCircle size={16} className="text-green-500" />;
      case "CLOSED":
        return <CheckCircle size={16} className="text-gray-500" />;
      default:
        return <Clock size={16} className="text-gray-500" />;
    }
  };

  const openTicketChat = async (ticketId) => {
    try {
      const res = await fetch(`${API_URL}/support/ticket/${ticketId}`, {
        headers: authHeaders()
      });
      const data = await res.json();
      if (data.success) {
        setSelectedTicket(data.ticket);
      }
    } catch (error) {
      console.error("Error fetching ticket:", error);
    }
  };

  const handleSendReply = async () => {
    if (!replyMessage.trim() || !selectedTicket) return;

    setSendingReply(true);
    try {
      const res = await fetch(
        `${API_URL}/support/reply/${selectedTicket.ticketId}`,
        {
          method: "POST",
          headers: {
            ...authHeaders(),
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            senderId: user._id,
            senderType: "USER",
            message: replyMessage,
          }),
        },
      );
      const data = await res.json();
      if (data.success) {
        setSelectedTicket(data.ticket);
        setReplyMessage("");
        fetchTickets();
      }
    } catch (error) {
      console.error("Error sending reply:", error);
    }
    setSendingReply(false);
  };

  return (
    <div className="flex bg-[#f4f6fb]">
  {/* Sidebar */}
  <Sidebar />

      {/* Main Content */}
     {/* Main Content */}
  {/* <div className="flex-1 overflow-y-auto p-4 md:p-6 pt-16 md:pt-20 lg:pt-6"> */}
    <div
      
    className={`flex-1 overflow-y-auto p-6 transition-all duration-300 
      ${isMobile ? "ml-0" : sidebarExpanded ? "ml-[280px]" : "ml-[64px]"}
    `}
    >
    
    <NavbarClient
      title="Support"
      subtitle="Get help and resolve your queries quickly"
    />

        {/* PAGE CONTENT */}
        <div className="space-y-6">
          {/* Tabs */}
          <div className="flex gap-3">
            <button
              onClick={() => setActiveTab("new")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
                activeTab === "new"
                  ? "bg-blue-500 text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Plus size={16} />
              New Ticket
            </button>

            <button
              onClick={() => setActiveTab("history")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
                activeTab === "history"
                  ? "bg-blue-500 text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              <MessageCircle size={16} />
              Tickets ({tickets.length})
            </button>
          </div>

          {/* NEW TICKET */}
          {activeTab === "new" ? (
            <div className="w-full">
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                <h2 className="font-semibold text-gray-900 mb-6">
                  Submit a Support Ticket
                </h2>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-2 block">
                      Category
                    </label>

                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-lg px-4 py-2 border border-gray-300 bg-gray-50 text-gray-900"
                    >
                      <option value="general">General Inquiry</option>
                      <option value="deposit">Deposit Issue</option>
                      <option value="withdrawal">Withdrawal Issue</option>
                      <option value="trading">Trading Issue</option>
                      <option value="account">Account Issue</option>
                      <option value="technical">Technical Problem</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-2 block">
                      Subject
                    </label>

                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Brief description of your issue"
                      className="w-full rounded-lg px-4 py-2 border border-gray-300 bg-gray-50 text-gray-900"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-2 block">
                      Message
                    </label>

                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe your issue in detail..."
                      rows={6}
                      className="w-full rounded-lg px-4 py-2 border border-gray-300 bg-gray-50 text-gray-900 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-blue-500 text-white py-3 rounded-lg font-medium hover:bg-blue-600 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Send size={16} />
                    {submitting ? "Submitting..." : "Submit Ticket"}
                  </button>
                </form>
              </div>

              {/* FAQ */}
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mt-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  Frequently Asked Questions
                </h3>

                <div className="space-y-4 text-sm">
                  <div className="border-b border-gray-200 pb-4">
                    <p className="font-medium">How long does a deposit take?</p>
                    <p className="text-gray-600 mt-1">
                      Deposits are usually processed within 24 hours after
                      verification.
                    </p>
                  </div>

                  <div className="border-b border-gray-200 pb-4">
                    <p className="font-medium">How do I withdraw funds?</p>
                    <p className="text-gray-600 mt-1">
                      Go to Wallet → Withdraw and follow the instructions.
                    </p>
                  </div>

                  <div className="border-b border-gray-200 pb-4">
                    <p className="font-medium">What is the minimum deposit?</p>
                    <p className="text-gray-600 mt-1">
                      Minimum deposit depends on account type.
                    </p>
                  </div>

                  <div>
                    <p className="font-medium">How do I become an IB?</p>
                    <p className="text-gray-600 mt-1">
                      Go to IB section and apply.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              {loading ? (
                <div className="text-center py-12 text-gray-500">
                  Loading tickets...
                </div>
              ) : tickets.length === 0 ? (
                <div className="text-center py-12">
                  <MessageCircle
                    size={48}
                    className="mx-auto text-gray-400 mb-4"
                  />

                  <p className="text-gray-500">No support tickets yet</p>

                  <button
                    onClick={() => setActiveTab("new")}
                    className="mt-4 text-blue-500 hover:underline"
                  >
                    Create your first ticket →
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {tickets.map((ticket) => (
                    <div
                      key={ticket._id}
                      className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm cursor-pointer hover:border-gray-400"
                      onClick={() => openTicketChat(ticket.ticketId)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-medium text-gray-900">
                            {ticket.subject}
                          </h3>

                          <p className="text-gray-500 text-sm">
                            #{ticket.ticketId} • {ticket.category}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {getStatusIcon(ticket.status)}

                          <span className="text-sm text-gray-600">
                            {ticket.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>

                      <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                        {ticket.messages?.[0]?.message || "No message"}
                      </p>

                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>
                          Created: {new Date(ticket.createdAt).toLocaleString()}
                        </span>

                        <span className="text-blue-500">
                          {ticket.messages?.length || 0} messages • Click to
                          view
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <Footer />
      </div>
    </div>
  );
};

export default SupportPage;
