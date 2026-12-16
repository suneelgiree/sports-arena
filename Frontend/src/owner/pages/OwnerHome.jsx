import { useCallback, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../config/api";
import OwnerSidebar from "../components/OwnerSidebar";
import OwnerDashboard from "../components/OwnerDashboard";
import OwnerArena from "./OwnerArena";
import AllBooking from "./AllBooking";
import ArenaReview from "./ArenaReview";
import OwnerProfile from "./OwnerProfile";
import OwnerVerification from "./OwnerVerification";
import OwnerSchedule from "./OwnerSchedule";
import Feed from "../../client/Pages/Feed";

const OwnerHome = () => {
  const [state, setState] = useState({ loading: true, ownerStatus: null, verification: null });

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/owner/verification`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      setState({ loading: false, ...res.data });
    } catch {
      setState({ loading: false, ownerStatus: "unverified", verification: null });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const approved = state.ownerStatus === "approved";

  return (
    <div className="flex h-screen bg-gradient-to-br from-dark-blue to-accent-blue">
      <div className="w-64"><OwnerSidebar ownerStatus={state.ownerStatus} /></div>
      <div className="flex-1 overflow-auto">
        {state.loading ? (
          <p className="p-10 text-gray-300" role="status">Loading…</p>
        ) : (
          <Routes>
            <Route path="/verification" element={<OwnerVerification state={state} onChanged={load} />} />
            <Route path="/profile" element={<OwnerProfile />} />
            {approved ? (
              <>
                <Route path="/" element={<OwnerDashboard />} />
                <Route path="/arena" element={<OwnerArena />} />
                <Route path="/schedule" element={<OwnerSchedule />} />
                <Route path="/bookings" element={<AllBooking />} />
                <Route path="/reviews" element={<ArenaReview />} />
                <Route path="/feed" element={<Feed />} />
                <Route path="*" element={<Navigate to="/owner" replace />} />
              </>
            ) : (
              <Route path="*" element={<Navigate to="/owner/verification" replace />} />
            )}
          </Routes>
        )}
      </div>
    </div>
  );
};

export default OwnerHome;
