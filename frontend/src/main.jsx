// main.jsx

import React from "react";
import ReactDOM from "react-dom/client";
import "./utils/fetchInterceptor"; // Initialize global fetch interceptor
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import App from "./App.jsx";
import "./index.css";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { SidebarProvider } from "./context/SidebarContext.jsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <SidebarProvider>
        <App />
        <ToastContainer position="top-right" autoClose={3000} />
      </SidebarProvider>
    </ThemeProvider>
  </QueryClientProvider>
);
