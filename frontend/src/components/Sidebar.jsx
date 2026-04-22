// Sidebar.jsx

import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  User,
  Wallet,
  Users,
  Copy,
  HelpCircle,
  FileText,
  Menu,
  TrendingUp,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { MdLeaderboard } from "react-icons/md";
import { useTheme } from "../context/ThemeContext";
import { useSidebar } from "../context/SidebarContext";

const Sidebar = ({ activeMenu = "Dashboard" }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode, toggleDarkMode } = useTheme();

  const { sidebarExpanded, toggleSidebar } = useSidebar();

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { name: "Account", icon: User, path: "/account" },
    { name: "Wallet", icon: Wallet, path: "/wallet" },
    { name: "Orders", icon: FileText, path: "/orders" },
    { name: "Analytics", icon: TrendingUp, path: "/analytics" },
    { name: "IB", icon: Users, path: "/ib" },
    { name: "Copytrade", icon: Copy, path: "/copytrade" },
    { name: "Competition", icon: MdLeaderboard, path: "/competition" },
    /* { name: "Leader Board", icon: FileText, path: "/leader-board" }, */
    //{ name: "Profile", icon: UserCircle, path: "/profile" },
    { name: "Support", icon: HelpCircle, path: "/support" },
    { name: "Instructions", icon: FileText, path: "/instructions" },
  ];

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/user/login");
  };

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    if (path === '/dashboard') return location.pathname === '/dashboard';
    return location.pathname.startsWith(path);
  };

  return (
    <aside
      className={`${
        sidebarExpanded ? "w-[280px]" : "w-[64px]"
      } fixed top-0 left-0 h-screen bg-white border-r border-gray-200 flex flex-col transition-all duration-300 z-50`}
    >
      {/* TOP SECTION */}
      <div className="flex items-center justify-between p-4 border-b h-20">
        {/* LOGO */}
        <div className="flex items-center gap-3 overflow-hidden">
          {sidebarExpanded && (
            <img
              src="/sidebarlogo.jpeg"
              alt="HCFinvest"
              className="h-8 w-auto object-contain transition-all duration-300 transform scale-110"
            />
          )}
        </div>

        <button
          onClick={toggleSidebar}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-blue-600"
          aria-label="Toggle Sidebar"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* MENU */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto custom-scrollbar">
        {menuItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button
              key={item.name}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                active
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-200 font-semibold"
                  : "text-gray-500 hover:bg-blue-50 hover:text-blue-600"
              }`}
            >
              <item.icon 
                size={18} 
                className={`transition-colors duration-200 ${
                  active ? "text-white" : "text-gray-400 group-hover:text-blue-500"
                }`} 
              />
              {sidebarExpanded && (
                <span className="text-sm whitespace-nowrap">{item.name}</span>
              )}
              {active && sidebarExpanded && (
                <div className="ml-auto w-1.5 h-1.5 bg-white rounded-full shadow-inner" />
              )}
            </button>
          );
        })}
      </nav>

      {/* LOGOUT / BOTTOM SECTION */}
      <div className="p-4 border-t">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-gray-500 hover:bg-red-50 hover:text-red-600 transition-all duration-200 group"
        >
          <Menu size={18} className="rotate-180 text-gray-400 group-hover:text-red-500" />
          {sidebarExpanded && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
