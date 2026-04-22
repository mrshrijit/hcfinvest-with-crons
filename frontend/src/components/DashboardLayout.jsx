import React from "react";
import Sidebar from "./Sidebar";
import NavbarClient from "./NavbarClient";
import Footer from "./Footer";
import { useSidebar } from "../context/SidebarContext";

/**
 * DashboardLayout - A unified layout for all client dashboard pages.
 * Ensures consistent sidebar, navbar, and spacing across the platform.
 * NavbarClient is rendered INSIDE <main> so it gets the same padding
 * as the content — matching how every other page (Wallet, Dashboard, etc.) works.
 */
const DashboardLayout = ({
  children,
  title = "Dashboard",
  subtitle = "Welcome back to HCFinvest",
  showFooter = true,
}) => {
  const { sidebarExpanded } = useSidebar();

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-800 font-sans">
      {/* Sidebar — fixed on the left */}
      <Sidebar />

      {/* Content area — shifts right by sidebar width */}
      <div
        className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ease-in-out ${
          sidebarExpanded ? "ml-[280px]" : "ml-[64px]"
        }`}
      >
        {/* Padded content: NavbarClient + page children share the same padding */}
        <main className="flex-1 px-4 pt-4 pb-8 md:px-6 md:pt-6 lg:px-8 lg:pt-8 overflow-x-hidden">
          <div className="max-w-[1600px] mx-auto w-full">
            {/* Page title header — identical positioning to Wallet / Dashboard pages */}
            <NavbarClient title={title} subtitle={subtitle} />
            {children}
          </div>
        </main>

        {showFooter && <Footer className="bg-transparent" />}
      </div>
    </div>
  );
};

export default DashboardLayout;
