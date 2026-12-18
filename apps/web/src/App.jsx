import { useState, useEffect, lazy, Suspense } from "react";
import { Routes, Route } from "react-router";
import ShopLayout from "./components/ShopLayout";
import HomePage from "./pages/HomePage";
import CartPage from "./pages/CartPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProductPage from "./pages/ProductPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AccountPage from "./pages/AccountPage";
import SecurityPage from "./pages/SecurityPage";
import PrivacyPage from "./pages/PrivacyPage";
import KeepAccountPage from "./pages/KeepAccountPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import OrderHistoryPage from "./pages/OrderHistoryPage";
import OrderPage from "./pages/OrderPage";
import RequireAuth from "./components/RequireAuth";
import RequireAdmin from "./components/RequireAdmin";
import { useAuthStore } from "./stores/authStore";
import useLocalStorage from "./hooks/useLocalStorage";

const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
// development only: a production build leaves the style guide's code out entirely
const StyleGuidePage = import.meta.env.DEV ? lazy(() => import("./pages/StyleGuidePage")) : null;
// The admin's code is fetched only when someone opens /admin
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const DashboardPage = lazy(() => import("./pages/admin/DashboardPage"));
const ProductsPage = lazy(() => import("./pages/admin/ProductsPage"));
const ProductEditPage = lazy(() => import("./pages/admin/ProductEditPage"));
const CategoriesPage = lazy(() => import("./pages/admin/CategoriesPage"));
const OrdersPage = lazy(() => import("./pages/admin/OrdersPage"));
const OrderDetailPage = lazy(() => import("./pages/admin/OrderDetailPage"));
const LowStockPage = lazy(() => import("./pages/admin/LowStockPage"));
const InsightsPage = lazy(() => import("./pages/admin/InsightsPage"));
const CustomersPage = lazy(() => import("./pages/admin/CustomersPage"));
const CustomerPage = lazy(() => import("./pages/admin/CustomerPage"));

function App() {
    const loadUser = useAuthStore(state => state.loadUser);
    useEffect(() => { loadUser(); }, [loadUser]);
    const [term, setTerm] = useState("");
    const [saleOnly, setSaleOnly] = useLocalStorage("saleOnly", false);
    const [sortBy, setSortBy] = useLocalStorage("sortBy", "featured");
    return (
        <Suspense fallback={<p role="status">Loading...</p>}>
            <Routes>
                <Route element={<ShopLayout />}>
                    <Route index element={<HomePage term={term} setTerm={setTerm} saleOnly={saleOnly} setSaleOnly={setSaleOnly} sortBy={sortBy} setSortBy={setSortBy} />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/products/:id" element={<ProductPage />} />
                    <Route path="/checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
                    <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
                    <Route path="/orders/:id/confirmation" element={<RequireAuth><OrderConfirmationPage /></RequireAuth>} />
                    <Route path="/account/orders" element={<RequireAuth><OrderHistoryPage /></RequireAuth>} />
                    <Route path="/account/security" element={<RequireAuth><SecurityPage /></RequireAuth>} />
                    <Route path="/account/privacy" element={<RequireAuth><PrivacyPage /></RequireAuth>} />
                    <Route path="/account/keep" element={<KeepAccountPage />} />
                    <Route path="/account/orders/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    {/* for us, while building: a production build doesn't have it, so customers get the 404 */}
                    {import.meta.env.DEV && <Route path="/styleguide" element={<StyleGuidePage />} />}
                    <Route path="*" element={<NotFoundPage />} />
                </Route>
                <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
                    <Route index element={<DashboardPage />} />
                    <Route path="products" element={<ProductsPage />} />
                    <Route path="products/:id" element={<ProductEditPage />} />
                    <Route path="categories" element={<CategoriesPage />} />
                    <Route path="orders" element={<OrdersPage />} />
                    <Route path="orders/:id" element={<OrderDetailPage />} />
                    <Route path="low-stock" element={<LowStockPage />} />
                    <Route path="insights" element={<InsightsPage />} />
                    <Route path="customers" element={<CustomersPage />} />
                    <Route path="customers/:id" element={<CustomerPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                </Route>
            </Routes>
        </Suspense>
    );
}

export default App;
