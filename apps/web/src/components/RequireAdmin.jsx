import { Navigate, useLocation } from "react-router";
import { useAuthStore } from "../stores/authStore";
import Header from "./Header";
import NotFoundPage from "../pages/NotFoundPage";

// Navigation, not security: every admin endpoint checks the role on its own
function RequireAdmin({ children }) {
    const user = useAuthStore(state => state.user);
    const status = useAuthStore(state => state.status);
    const location = useLocation();
    if (status === "loading") return <p role="status">Loading...</p>;
    if (status === "signedOut") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    // Not found, not "no permission": that would confirm there's something here
    if (user.role !== "admin") return <><Header /><main><NotFoundPage /></main></>;
    return children;
}

export default RequireAdmin;
