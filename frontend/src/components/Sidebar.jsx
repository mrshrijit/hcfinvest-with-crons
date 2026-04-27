// Sidebar.jsx

import { useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  User,
  Wallet,
  Users,
  Copy,
  HelpCircle,
  FileText,
  Menu,
  X,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { MdLeaderboard } from "react-icons/md";
import { useTheme } from "../context/ThemeContext";
import { useSidebar } from "../context/SidebarContext";

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // const { isDarkMode, toggleDarkMode } = useTheme();

  const { isDarkMode } = useTheme();
  const { sidebarExpanded, toggleSidebar } = useSidebar();

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 1024); // tablet + mobile
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { name: "Account", icon: User, path: "/account" },
    { name: "Wallet & Funds", icon: Wallet, path: "/wallet" },
    { name: "Orders", icon: FileText, path: "/orders" },
    { name: "Analytics", icon: TrendingUp, path: "/analytics" },
    { name: "IB", icon: Users, path: "/ib" },
    { name: "Copytrade", icon: Copy, path: "/copytrade" },
    { name: "Competition", icon: MdLeaderboard, path: "/competition" },
    { name: "Support", icon: HelpCircle, path: "/support" },
    { name: "Instructions", icon: FileText, path: "/instructions" },
  ];

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/user/login");
  };

  return (
    <>
      {/* 🔥 OVERLAY (only mobile/tablet) */}
      {isMobile && sidebarExpanded && (
        <div
          className="fixed inset-0 bg-black/40 z-30"
          onClick={toggleSidebar}
        />
      )}

      {/* 🔥 SIDEBAR */}
      <aside
        className={`
          fixed top-0 left-0 h-screen bg-white border-r z-50
          transition-all duration-300 flex flex-col

          ${
            isMobile
              ? `w-[260px] ${sidebarExpanded ? "translate-x-0" : "-translate-x-full"}`
              : `${sidebarExpanded ? "w-[245px]" : "w-[64px]"}`
          }
        `}
      >
        {/* TOP SECTION */}
        <div className="flex items-center justify-between p-4 border-b h-24">
          {/* 🔥 LOGO (ONLY WHEN EXPANDED) */}
          {sidebarExpanded && (
            <img
              src="/sidebarlogo.jpeg"
              alt="logo"
              className="h-8 object-contain"
            />
          )}

          <button
            onClick={toggleSidebar}
            className="p-2 hover:bg-gray-100 rounded text-gray-800"
          >
            {isMobile ? <X size={22} /> : <Menu size={25} />}
          </button>
        </div>

        {/* MENU */}
        <nav className="flex-1 p-3 space-y-2">
          {menuItems.map((item) => (
            <button
              key={item.name}
              onClick={() => {
                navigate(item.path);
                if (isMobile) toggleSidebar(); // close after click
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition ${
                location.pathname === item.path
                  ? "bg-blue-50 text-blue-600"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <item.icon size={18} />
              {sidebarExpanded && <span>{item.name}</span>}
            </button>
          ))}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
