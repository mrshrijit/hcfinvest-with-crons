// More_Notification.jsx

import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "../config/api";
import Sidebar from "../components/Sidebar";
import NavbarClient from "../components/NavbarClient";
import Footer from "../components/Footer";
import { useSidebar } from "../context/SidebarContext";
import { Trash2 } from "lucide-react";

const More_Notification = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const { sidebarExpanded } = useSidebar();
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    if (notifications.length === 0) return;

    if (selectedIds.length === notifications.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(notifications.map((n) => n._id));
    }
  };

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

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_URL}/notifications/${id}`);

      // ✅ Remove from UI without refetch
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.log("Delete error", err);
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

  const handleDeleteSelected = async () => {
    if (!window.confirm("Delete selected notifications?")) return;

    try {
      await Promise.all(
        selectedIds.map((id) => axios.delete(`${API_URL}/notifications/${id}`)),
      );

      setNotifications((prev) =>
        prev.filter((n) => !selectedIds.includes(n._id)),
      );

      setSelectedIds([]);
    } catch (err) {
      console.log("Delete selected error", err);
    }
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

            <div className="flex gap-2">
              {/* SELECT ALL */}
              <button
                onClick={handleSelectAll}
                className="text-sm bg-gray-600 text-white px-3 py-1.5 rounded-md hover:bg-gray-700"
              >
                {selectedIds.length === notifications.length
                  ? "Unselect All"
                  : "Select All"}
              </button>

              {/* DELETE SELECTED */}
              {selectedIds.length > 0 && (
                <button
                  onClick={handleDeleteSelected}
                  className="text-sm bg-red-600 text-white px-3 py-1.5 rounded-md hover:bg-red-700"
                >
                  🗑 Delete Selected ({selectedIds.length})
                </button>
              )}

              {/* EXISTING BUTTON */}
              <button
                onClick={handleMarkAllRead}
                className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition"
              >
                ✅ Mark All as Read
              </button>
            </div>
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
                  <div className="flex items-start gap-2">
                    {/* ✅ CHECKBOX */}
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item._id)}
                      onChange={() => handleSelect(item._id)}
                      className="mt-1"
                    />

                    <div className="flex-1">
                      {/* TITLE */}
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-gray-800 text-sm">
                          {item.title}
                        </p>

                        <div className="flex items-center gap-2">
                          {isNew(item.createdAt) && (
                            <span className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded">
                              NEW
                            </span>
                          )}

                          {/* 🗑 DELETE BUTTON */}
                          <button
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Are you sure you want to delete this notification?",
                                )
                              ) {
                                handleDelete(item._id);
                              }
                            }}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      {/* MESSAGE */}
                      <p className="text-xs text-gray-600 mt-1">
                        {item.message}
                      </p>

                      {/* TIME */}
                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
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
