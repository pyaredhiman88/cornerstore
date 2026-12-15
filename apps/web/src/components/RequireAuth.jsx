import { Navigate, useLocation } from "react-router";
import { useAuthStore } from "../stores/authStore";

// Navigation, not security: the API checks every request on its own
function RequireAuth({ children }) {
    const status = useAuthStore(state => state.status);
    const location = useLocation();
    if (status === "loading") return <p role="status">Loading...</p>;
    if (status === "signedOut") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return children;
}

export default RequireAuth;
