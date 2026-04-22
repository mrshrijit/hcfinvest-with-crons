// More_Notification.jsx

import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "../config/api";
import Sidebar from "../components/Sidebar";
import NavbarClient from "../components/NavbarClient";
import Footer from "../components/Footer";
import { useSidebar } from "../context/SidebarContext";

const More_Notification = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const { sidebarExpanded } = useSidebar();
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // ✅ Fetch all notifications
  const fetchNotifications = async () => {
    try {
      const res = await axios.get(`${API_URL}/notifications/${user?._id}`);

      setNotifications(res.data || []);
    } catch (err) {
      console.log("Error fetching notifications", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      fetchNotifications();
    }
  }, [user?._id]);

  // ✅ Mark all as read
  const handleMarkAllRead = () => {
    if (notifications.length === 0) return;

    const latest = new Date(notifications[0].createdAt).getTime();

    localStorage.setItem("lastSeenNotification", latest);

    // 🔄 Force UI update
    setNotifications((prev) => [...prev]);
  };

  // ✅ Check NEW
  const lastSeen = Number(localStorage.getItem("lastSeenNotification") || 0);

  const isNew = (date) => {
    return new Date(date).getTime() > lastSeen;
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div
        className={`flex-1 overflow-y-auto p-6 transition-all duration-300 
      ${isDesktop ? (sidebarExpanded ? "ml-[280px]" : "ml-[64px]") : "ml-0"}`}
      >
        {/* Navbar */}
        <NavbarClient
          title="Notifications"
          subtitle="View all your notifications"
        />

        {/* ORIGINAL CONTENT (UNCHANGED) */}
        <div className="max-w-3xl mx-auto">
          {/* HEADER */}
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-800">
              🔔 All Notifications
            </h2>

            <button
              onClick={handleMarkAllRead}
              className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition"
            >
              ✅ Mark All as Read
            </button>
          </div>

          {/* LIST */}
          <div className="bg-white shadow-md rounded-xl border overflow-hidden">
            {loading ? (
              <p className="p-4 text-gray-500 text-sm">Loading...</p>
            ) : notifications.length === 0 ? (
              <p className="p-4 text-gray-500 text-sm">
                No notifications found
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item._id}
                  className={`p-4 border-b transition ${
                    isNew(item.createdAt)
                      ? "bg-blue-50 border-l-4 border-blue-500"
                      : "hover:bg-gray-50"
                  }`}
                >
                  {/* TITLE */}
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-gray-800 text-sm">
                      {item.title}
                    </p>

                    {isNew(item.createdAt) && (
                      <span className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded">
                        NEW
                      </span>
                    )}
                  </div>

                  {/* MESSAGE */}
                  <p className="text-xs text-gray-600 mt-1">{item.message}</p>

                  {/* TIME */}
                  <p className="text-[10px] text-gray-400 mt-1">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default More_Notification;
