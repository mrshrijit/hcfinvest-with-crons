
// Admin_Set_Withdrable_Limit.jsx

import { useEffect, useState } from "react";
import axios from "axios";
import AdminLayout from "../components/AdminLayout";
import { API_URL } from "../config/api";

export default function Admin_Set_Withdrable_Limit() {
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [message, setMessage] = useState("");

  // ✅ Fetch current limits
  const fetchLimits = async () => {
    try {
      const res = await axios.get(`${API_URL}/withdraw-limit`);

      if (res.data.settings) {
        setMin(res.data.settings.minWithdrawAmount);
        setMax(res.data.settings.maxWithdrawAmount);
      }
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    fetchLimits();
  }, []);

  // ✅ UPDATE LIMITS
  const handleSubmit = async () => {
    try {
      const res = await axios.put(`${API_URL}/withdraw-limit`, {
        minWithdrawAmount: Number(min),
        maxWithdrawAmount: Number(max),
      });

      if (res.status === 200) {
        setMessage("Updated successfully ✅");
        fetchLimits();
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    }
  };

  return (
    <AdminLayout
      title="Withdraw Limit Management"
      subtitle="Set minimum and maximum withdrawal limits"
    >
      <div className="grid md:grid-cols-2 gap-6">
        
        {/* 🔥 LEFT: FORM */}
        <div className="bg-white shadow-xl rounded-2xl p-6">
          <h2 className="text-xl font-bold mb-4">
            💰 Set Withdraw Limits
          </h2>

          <label className="text-sm">Minimum Withdraw</label>
          <input
            type="number"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            className="w-full mb-3 border px-3 py-2 rounded"
          />

          <label className="text-sm">Maximum Withdraw</label>
          <input
            type="number"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            className="w-full mb-4 border px-3 py-2 rounded"
          />

          <button
            onClick={handleSubmit}
            className="w-full py-2 rounded text-white bg-blue-600"
          >
            Save Limits
          </button>

          {message && (
            <p className="text-sm mt-3 text-green-600">{message}</p>
          )}
        </div>

        {/* 📊 RIGHT: INFO PANEL */}
        <div className="bg-white shadow-xl rounded-2xl p-6">
          <h2 className="text-xl font-bold mb-4">
            📊 Current Settings
          </h2>

          <div className="space-y-4">
            <Info title="Minimum Withdraw Amount" value={`$${min || 0}`} />
            <Info title="Maximum Withdraw Amount" value={`$${max || 0}`} />

            <Info
              title="Note"
              value="These limits apply to all users globally"
            />

            <Info
              title="Validation"
              value="Users cannot withdraw below or above these limits"
            />
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

/* ✅ Reusable Info Component (same pattern as your Wallet.jsx) */
const Info = ({ title, value }) => (
  <div className="flex gap-3">
    <span>⚙️</span>
    <div>
      <p className="font-medium">{title}</p>
      <p className="text-sm text-gray-500">{value}</p>
    </div>
  </div>
);