import { NavLink, Link, Outlet } from "react-router";
import { useAuthStore } from "../../stores/authStore";
import useAdminSocket from "../../hooks/useAdminSocket";
import LiveIndicator from "../../components/ui/LiveIndicator";
import { apiUrl } from "../../lib/api";

const LINKS = [
    ["/admin", "Dashboard"],
    ["/admin/products", "Products"],
    ["/admin/categories", "Categories"],
    ["/admin/orders", "Orders"],
    ["/admin/customers", "Customers"],
    ["/admin/insights", "Insights"]
];

function AdminLayout() {
    const user = useAuthStore(state => state.user);
    const live = useAdminSocket();
    return (
        <div className="flex min-h-screen">
            <nav aria-label="Admin" className="admin-nav flex w-56 flex-col gap-1 bg-ink p-4 text-white">
                <p className="mb-4 font-bold">Cornerstore admin</p>
                <div className="mb-4"><LiveIndicator status={live.status} /></div>
                {LINKS.map(([to, label]) => (
                    <NavLink key={to} to={to} end className="rounded px-3 py-2 aria-[current=page]:bg-brand">
                        {label}
                    </NavLink>
                ))}
                {/* the queue dashboard is a page of its own, served by the API: a plain link, opened in a new tab */}
                <a href={apiUrl("/admin/queues")} target="_blank" rel="noreferrer" className="rounded px-3 py-2">Background jobs</a>
                <p className="mt-auto text-sm">{user.name}</p>
                <Link to="/" className="text-sm underline">Back to the shop</Link>
            </nav>
            <main className="flex-1 p-8">
                <Outlet context={live} />
            </main>
        </div>
    );
}

export default AdminLayout;
