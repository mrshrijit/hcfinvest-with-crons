// NavbarClient.jsx

// import { User, LogOut, Bell, Megaphone } from "lucide-react";
// import { useNavigate } from "react-router-dom";
// import { useState, useEffect } from "react";
// import axios from "axios";
// import { API_URL } from "../config/api";
// import { getSafeJSON } from "../utils/safeLocalStorage";

// const NavbarClient = ({ title, subtitle }) => {
//   const navigate = useNavigate();
  

//   const [open, setOpen] = useState(false);
//   const [notifOpen, setNotifOpen] = useState(false);
//   const [announcements, setAnnouncements] = useState([]);
//   const [hasNew, setHasNew] = useState(false);
//   const [newIds, setNewIds] = useState([]); // ðŸ”µ track new announcements

//   const user = getSafeJSON("user", {});

//   const initial =
//     `${user?.firstName || ""} ${user?.lastName || ""}`
//       .trim()
//       .split(" ")
//       .map((n) => n.charAt(0))
//       .slice(0, 2)
//       .join("")
//       .toUpperCase() || "U";

//   const handleLogout = () => {
//     localStorage.removeItem("token");
//     localStorage.removeItem("user");
//     navigate("/user/login");
//   };

//   // âœ… Fetch announcements + detect new
//   const fetchAnnouncements = async () => {
//     try {
//       const res = await axios.get(
//         `${API_URL}/announcement/get/announcements`
//       );

//       const data = res.data || [];
//       setAnnouncements(data);

//       const lastSeen = localStorage.getItem("lastSeenAnnouncement");

//       if (data.length > 0) {
//         const latest = new Date(data[0].createdAt).getTime();

//         if (!lastSeen || latest > Number(lastSeen)) {
//           setHasNew(true);

//           const newItems = data.filter(
//             (item) =>
//               new Date(item.createdAt).getTime() >
//               Number(lastSeen || 0)
//           );

//           setNewIds(newItems.map((item) => item._id));
//         }
//       }
//     } catch (error) {
//       // console.log("Error fetching announcements", error);
//     }
//   };

//   useEffect(() => {
//     fetchAnnouncements();
//   }, []);

//   // âœ… Close dropdowns on outside click
//   useEffect(() => {
//     const handleClickOutside = () => {
//       setOpen(false);
//       setNotifOpen(false);
//     };

//     window.addEventListener("click", handleClickOutside);
//     return () => window.removeEventListener("click", handleClickOutside);
//   }, []);

//   return (
//     <div className="flex items-center justify-between mb-6 border-b border-gray-300 pb-4">
      
//       {/* LEFT */}
//       <div>
//         <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
//         <p className="text-gray-500 text-sm">{subtitle}</p>
//       </div>

//       {/* RIGHT SECTION */}
//       <div className="flex items-center gap-4 relative">

//         {/* ðŸ”” ANNOUNCEMENT BELL */}
//         <div className="relative">
//           <div
//             onClick={(e) => {
//               e.stopPropagation();
//               setNotifOpen(!notifOpen);

//               // âœ… Mark as seen (BUT DO NOT CLEAR newIds)
//               if (announcements.length > 0) {
//                 const latest = new Date(
//                   announcements[0].createdAt
//                 ).getTime();

//                 localStorage.setItem(
//                   "lastSeenAnnouncement",
//                   latest
//                 );

//                 setHasNew(false);

//                 // âŒ IMPORTANT: removed setNewIds([])
//               }
//             }}
//             className="p-2 rounded-full bg-green-200 hover:bg-gray-200 transition cursor-pointer"
//           >
//             <Megaphone size={20} className="text-gray-700" />
//           </div>

//           {/* ðŸ”´ SHOW ONLY 1 */}
//           {hasNew && (
//             <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-semibold">
//               1
//             </span>
//           )}

//           {/* ðŸ”½ ANNOUNCEMENT DROPDOWN */}
//           {notifOpen && (
//             <div
//               onClick={(e) => e.stopPropagation()}
//               className="absolute right-0 mt-3 w-80 bg-white shadow-xl rounded-xl border z-50 overflow-hidden"
//             >
//               <div className="p-3 border-b font-semibold text-gray-700 bg-gray-50">
//                 ðŸ“¢ Announcements
//               </div>

//               <div className="max-h-72 overflow-y-auto">
//                 {announcements.length === 0 ? (
//                   <p className="p-3 text-gray-500 text-sm">
//                     No announcements
//                   </p>
//                 ) : (
//                   announcements.map((item) => (
//                     <div
//                       key={item._id}
//                       className={`p-3 border-b transition 
//                         ${
//                           newIds.includes(item._id)
//                             ? "bg-blue-50 border-l-4 border-blue-500"
//                             : "hover:bg-gray-50"
//                         }`}
//                     >
//                       <p className="font-semibold text-sm text-gray-800 flex items-center">
//                         {item.title}

//                         {/* ðŸ†• NEW BADGE */}
//                         {newIds.includes(item._id) && (
//                           <span className="ml-2 text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded">
//                             NEW
//                           </span>
//                         )}
//                       </p>

//                       <p className="text-xs text-gray-600 mt-1">
//                         {item.description}
//                       </p>

//                       <p className="text-[10px] text-gray-400 mt-1">
//                         {new Date(item.createdAt).toLocaleString()}
//                       </p>
//                     </div>
//                   ))
//                 )}
//               </div>
//             </div>
//           )}
//         </div>

//         {/* ðŸ‘¤ PROFILE */}
//         <div className="relative">
//           <div
//             onClick={(e) => {
//               e.stopPropagation();
//               setOpen(!open);
//             }}
//             className="flex items-center gap-2 cursor-pointer px-2 py-1 rounded-md hover:bg-gray-100 transition"
//           >
//             <div className="w-9 h-9 rounded-full bg-[#22c55e] text-white flex items-center justify-center font-semibold text-sm">
//               {initial}
//             </div>

//             <div>
//               <p className="text-sm font-semibold text-gray-900">
//                 {user?.firstName || "User"}
//               </p>
//             </div>
//           </div>

//           {/* PROFILE DROPDOWN */}
//           {open && (
//             <div
//               onClick={(e) => e.stopPropagation()}
//               className="absolute right-0 mt-3 w-52 bg-white shadow-xl rounded-xl border z-50 overflow-hidden"
//             >
//               <div className="px-4 py-3 border-b bg-gray-50">
//                 <p className="text-sm font-semibold text-gray-800">
//                   {user?.firstName || "User"}
//                 </p>
//               </div>

//               <ul className="text-sm">
//                 <li
//                   onClick={() => navigate("/profile")}
//                   className="flex items-center gap-2 px-4 py-3 hover:bg-gray-100 cursor-pointer"
//                 >
//                   <User size={16} />
//                   Profile
//                 </li>

//                 <li
//                   onClick={handleLogout}
//                   className="flex items-center gap-2 px-4 py-3 hover:bg-red-50 text-red-500 cursor-pointer"
//                 >
//                   <LogOut size={16} />
//                   Logout
//                 </li>
//               </ul>
//             </div>
//           )}
//         </div>

//       </div>
//     </div>
//   );
// };

// export default NavbarClient;

// NavbarClient.jsx

// NavbarClient.jsx

import { User, LogOut, Bell, Megaphone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "../config/api";
import { io } from "socket.io-client";
import { useRef } from "react";

const NavbarClient = ({ title, subtitle }) => {
  const navigate = useNavigate();

  const [socket, setSocket] = useState(null);
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [hasNew, setHasNew] = useState(false);
  const [newIds, setNewIds] = useState([]); // 🔵 track new announcements
  const [notifications, setNotifications] = useState([]);
  const [notifBellOpen, setNotifBellOpen] = useState(false);

  const [newNotifIds, setNewNotifIds] = useState([]);
  const [hasNewNotif, setHasNewNotif] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0); // ✅ driven from DB, not localStorage

  const notifRef = useRef(null);
  const bellRef = useRef(null);
  const announcementBtnRef = useRef(null);
  const announcementDropRef = useRef(null);

  /* 
const fetchNotifications = async () => {
  try {
    const res = await axios.get(
      `${API_URL}/notifications/${user?._id}`
    );
    setNotifications(res.data);
  } catch (err) {
    console.log("Error fetching notifications", err);
  }
};
 */

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case "high":
        return "bg-red-50 border-l-4 border-red-500";
      case "medium":
        return "bg-yellow-50 border-l-4 border-yellow-500";
      default:
        return "bg-blue-50 border-l-4 border-blue-500";
    }
  };

  // ─── User (declared first so fetchNotifications can safely reference it) ──────
  let user = {};
  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const fetchNotifications = async () => {
    try {
      const isValidId = user?._id && user._id !== "undefined" && user._id !== "null";
      if (!isValidId) return;

      const res = await axios.get(`${API_URL}/notifications/${user._id}`);

      // ✅ Bug #4 Fixed: new route returns { notifications, unreadCount }
      const { notifications: data = [], unreadCount = 0 } = res.data || {};
      setNotifications(data);

      // ✅ Bug #2 Fixed: use DB unreadCount, not localStorage timestamp hack
      if (unreadCount > 0) {
        setHasNewNotif(true);
        setUnreadCount(unreadCount);
        // Track IDs of unread items for the NEW badge inside the list
        const unreadIds = data.filter(n => !n.isRead).map(n => n._id);
        setNewNotifIds(unreadIds);
      } else {
        setHasNewNotif(false);
        setUnreadCount(0);
        setNewNotifIds([]);
      }
    } catch (err) {
      console.error("[Notifications] Error fetching:", err.message);
    }
  };

  // ─── User re-declared here removed (moved above) ─────────────────────────────

  useEffect(() => {
    if (user?._id) {
      fetchNotifications();
    }
  }, [user?._id]);

  const initial =
    `${user?.firstName || ""} ${user?.lastName || ""}`
      .trim()
      .split(" ")
      .map((n) => n.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/user/login");
  };

  // ✅ Fetch announcements + detect new
  const fetchAnnouncements = async () => {
    try {
      const res = await axios.get(`${API_URL}/announcement/get/announcements`);

      const data = res.data || [];
      setAnnouncements(data);

      const lastSeen = localStorage.getItem("lastSeenAnnouncement");
      const alreadyOpened = sessionStorage.getItem("announcementOpened");

      // ✅ ALWAYS check announcements
      if (data.length > 0) {
        const latest = new Date(data[0].createdAt).getTime();

        // 🔴 Detect new
        if (!lastSeen || latest > Number(lastSeen)) {
          setHasNew(true);

          const newItems = data.filter(
            (item) =>
              new Date(item.createdAt).getTime() > Number(lastSeen || 0),
          );

          setNewIds(newItems.map((item) => item._id));
        }

          // Removed forced auto-open behavior entirely
        }
    } catch (error) {
      console.log("Error fetching announcements", error);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  // ✅ Fixed: each dropdown closed independently — no cross-ref null short-circuit
  useEffect(() => {
    const handleClickOutside = (e) => {
      // Close bell notification dropdown
      if (notifBellOpen) {
        const insideBellBtn = bellRef.current?.contains(e.target);
        const insideBellDrop = notifRef.current?.contains(e.target);
        if (!insideBellBtn && !insideBellDrop) setNotifBellOpen(false);
      }
      // Close announcement dropdown
      if (notifOpen) {
        const insideAnnBtn = announcementBtnRef.current?.contains(e.target);
        const insideAnnDrop = announcementDropRef.current?.contains(e.target);
        if (!insideAnnBtn && !insideAnnDrop) setNotifOpen(false);
      }
    };
    // mousedown fires before click so dropdown closes before any re-render
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notifBellOpen, notifOpen]);

  useEffect(() => {
    if (!user?._id) return;

    const BASE_URL = API_URL.split("/api")[0];

    const newSocket = io(BASE_URL, {
      transports: ["websocket"],
      reconnection: true,
    });

    // ✅ STORE SOCKET
    setSocket(newSocket);
    /* 
    newSocket.on("connect", () => {
      console.log("✅ Connected:", newSocket.id);

      // 🔥 JOIN ROOM
      newSocket.emit("joinUserRoom", user._id);

      newSocket.on("newAnnouncement", (data) => {
        setAnnouncements((prev) => {
          if (prev.find((a) => a._id === data._id)) return prev;
          return [data, ...prev];
        });

        setHasNew(true);
        setNewIds((prev) => [data._id, ...prev]);

        if (data.priority === "high") {
          setNotifOpen(true);
        }
      });
    });
 */

    newSocket.on("connect", () => {
      console.log("✅ Connected:", newSocket.id);
      newSocket.emit("joinUserRoom", user._id);
    });

    // ✅ CORRECT PLACE
    newSocket.on("newAnnouncement", (data) => {
      console.log("📢 REALTIME RECEIVED:", data);

      setAnnouncements((prev) => {
        if (prev.find((a) => a._id === data._id)) return prev;
        return [data, ...prev];
      });

      setHasNew(true);
      setNewIds((prev) => [data._id, ...prev]);

      // 🚨 AUTO OPEN FOR HIGH
      if (data.priority === "high") {
        setNotifOpen(true);
      }
    });

    // ✅ DEBUG CONFIRMATION (VERY IMPORTANT)
    newSocket.on("connect_error", (err) => {
      console.log("❌ Socket error:", err.message);
    });

    newSocket.on("newNotification", (data) => {
      console.log("🔔 RECEIVED:", data);

      setNotifications((prev) => {
        if (prev.find((n) => n._id === data._id)) return prev;
        return [data, ...prev];
      });

      setHasNewNotif(true);
      setUnreadCount(prev => prev + 1); // ✅ increment live count
      setNewNotifIds((prev) => [data._id, ...prev]);
    });

    return () => {
      newSocket.off("newAnnouncement"); // ✅ remove listener
      newSocket.off("newNotification");
      newSocket.disconnect();
    };
  }, [user?._id]);

  return (
    <div className="flex items-center justify-between mb-6 border-b border-gray-300 pb-4">
      {/* LEFT */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
        <p className="text-gray-500 text-sm">{subtitle}</p>
      </div>

      {/* RIGHT SECTION */}
      <div className="flex items-center gap-4 relative">
        {/* 🔔 NOTIFICATION BELL */}
        {/* 🔔 NOTIFICATION BELL */}
        <div className="relative" ref={bellRef}>
          <div
            onClick={(e) => {
              e.stopPropagation();

              setNotifBellOpen((prev) => !prev);

              // 🔥 CLOSE ANNOUNCEMENT PANEL
              setNotifOpen(false);

              // ✅ Bug #3 Fixed: actually mark as read in DB
              if (notifications.length > 0 && user?._id) {
                axios.patch(`${API_URL}/notifications/read-all/${user._id}`).catch(() => {});
                setHasNewNotif(false);
                setUnreadCount(0);        // ✅ clear live count
                setNewNotifIds([]);        // ✅ Bug #8 Fixed: clear NEW labels
              }
            }}
            className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300 hover:bg-gray-50 transition-all duration-200 cursor-pointer"
          >
            <Bell size={17} className="text-gray-600" strokeWidth={1.8} />
            {hasNewNotif && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] flex items-center justify-center rounded-full font-bold shadow-sm leading-none">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>

          {/* 🔽 NOTIFICATION DROPDOWN */}
          {notifBellOpen && (
            <div
              ref={notifRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute mt-3 w-[92vw] max-w-sm 
    left-1/2 -translate-x-1/2 
    sm:left-auto sm:right-0 sm:translate-x-0
    bg-white shadow-xl rounded-xl border z-50 overflow-hidden flex flex-col"
            >
              {/* HEADER */}
              <div className="p-3 border-b font-semibold text-gray-700 bg-gray-50">
                🔔 Notifications
              </div>

              {/* LIST */}
              <div className="max-h-72 overflow-y-auto flex-1">
                {notifications.length === 0 ? (
                  <p className="p-3 text-gray-500 text-sm">No notifications</p>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item._id}
                      className={`p-3 border-b transition 
              ${
                newNotifIds.includes(item._id)
                  ? "bg-blue-50 border-l-4 border-blue-500"
                  : "hover:bg-gray-50"
              }`}
                    >
                      <p className="font-semibold text-sm text-gray-800 flex items-center">
                        {item.title}

                        {newNotifIds.includes(item._id) && (
                          <span className="ml-2 text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded">
                            NEW
                          </span>
                        )}
                      </p>

                      <p className="text-xs text-gray-600 mt-1">
                        {item.message}
                      </p>

                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* ✅ KNOW MORE BUTTON (ADDED HERE) */}
              <div className="p-2 border-t bg-gray-50 text-center">
                <button
                  onClick={() => {
                    navigate("/more-notifications");
                    setNotifBellOpen(false);
                  }}
                  className="text-sm text-blue-600 font-semibold hover:underline"
                >
                  Know More →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 🔔 ANNOUNCEMENT BUTTON */}
        <div className="relative" ref={announcementBtnRef}>
          <div
            onClick={(e) => {
              e.stopPropagation();

              setNotifOpen((prev) => !prev);

              // 🔥 CLOSE NOTIFICATION PANEL
              setNotifBellOpen(false);

              // ✅ Mark as seen (BUT DO NOT CLEAR newIds)
              if (announcements.length > 0) {
                const latest = new Date(announcements[0].createdAt).getTime();

                localStorage.setItem("lastSeenAnnouncement", latest);

                setHasNew(false);

                // ❌ IMPORTANT: removed setNewIds([])
              }
            }}
            className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300 hover:bg-gray-50 transition-all duration-200 cursor-pointer"
          >
            <Megaphone size={17} className="text-gray-600" strokeWidth={1.8} />
          </div>

          {/* 🔴 SHOW ONLY 1 */}
          {hasNew && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] flex items-center justify-center rounded-full font-bold shadow-sm leading-none">
              {newIds.length > 99 ? '99+' : newIds.length}
            </span>
          )}

          {/* 🔽 ANNOUNCEMENT DROPDOWN */}
          {notifOpen && (
            <div
              ref={announcementDropRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute mt-3 w-[92vw] max-w-sm 
             left-1/2 -translate-x-1/2 
             sm:left-auto sm:right-0 sm:translate-x-0
             bg-white shadow-xl rounded-xl border z-50 overflow-hidden"
            >
              <div className="p-3 border-b font-semibold text-gray-700 bg-gray-50">
                📢 Announcements
              </div>

              <div className="max-h-72 overflow-y-auto">
                {announcements.length === 0 ? (
                  <p className="p-3 text-gray-500 text-sm">No announcements</p>
                ) : (
                  announcements.map((item) => (
                    <div
                      key={item._id}
                      className={`p-4 border-b transition-colors flex flex-col gap-2 ${
                        newIds.includes(item._id) 
                          ? "bg-blue-50 border-l-4 border-blue-500" 
                          : "hover:bg-gray-50 bg-white"
                      }`}
                    >
                      {/* Top Row: Title & Badges */}
                      <div className="flex justify-between items-start gap-3">
                        <h4 className="font-bold text-sm text-gray-800 leading-snug">
                          {item.title}
                        </h4>
                        
                        <div className="flex shrink-0 gap-1 mt-0.5">
                          {newIds.includes(item._id) && (
                            <span className="text-[9px] bg-blue-600 text-white font-bold px-2 py-0.5 rounded shadow-sm tracking-wider">
                              NEW
                            </span>
                          )}
                          <span
                            className={`text-[9px] text-white font-bold px-2 py-0.5 rounded shadow-sm tracking-wider ${
                              item.priority === "high"
                                ? "bg-red-500"
                                : item.priority === "medium"
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                          >
                            {item.priority?.toUpperCase() || "LOW"}
                          </span>
                        </div>
                      </div>

                      {/* Body Row: Description */}
                      <p className="text-xs text-gray-600 leading-relaxed max-w-[280px]">
                        {item.description}
                      </p>

                      {/* Bottom Row: Timestamp */}
                      <p className="text-[10px] text-gray-400 font-medium tracking-wide">
                        {new Intl.DateTimeFormat('en-US', {
                          month: 'short', day: 'numeric', year: 'numeric',
                          hour: 'numeric', minute: '2-digit', hour12: true
                        }).format(new Date(item.createdAt))}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* 👤 PROFILE */}
        <div className="relative">
          <div
            onClick={(e) => {
              e.stopPropagation();
              setOpen(!open);
            }}
            className="flex items-center gap-2 cursor-pointer px-2 py-1 rounded-md hover:bg-gray-100 transition"
          >
            <div className="w-9 h-9 rounded-full bg-[#22c55e] text-white flex items-center justify-center font-semibold text-sm">
              {initial}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-900">
                {user?.firstName || "User"}
              </p>
            </div>
          </div>

          {/* PROFILE DROPDOWN */}
          {open && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 mt-3 w-52 bg-white shadow-xl rounded-xl border z-50 overflow-hidden"
            >
              <div className="px-4 py-3 border-b bg-gray-50">
                <p className="text-sm font-semibold text-gray-800">
                  {user?.firstName || "User"}
                </p>
              </div>

              <ul className="text-sm">
                <li
                  onClick={() => navigate("/profile")}
                  className="flex items-center gap-2 px-4 py-3 hover:bg-gray-100 cursor-pointer"
                >
                  <User size={16} />
                  Profile
                </li>

                <li
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-4 py-3 hover:bg-red-50 text-red-500 cursor-pointer"
                >
                  <LogOut size={16} />
                  Logout
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NavbarClient;
