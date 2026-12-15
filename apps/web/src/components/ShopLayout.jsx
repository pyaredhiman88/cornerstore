import { Outlet } from "react-router";
import Header from "./Header";
import Footer from "./Footer";
import ScrollToTop from "./ScrollToTop";
import FocusHeading from "./FocusHeading";
import { useCartStore } from "../stores/cartStore";

function ShopLayout() {
    const message = useCartStore(state => state.message);
    const error = useCartStore(state => state.error);
    return (
        <>
            <a href="#main" className="skip-link">Skip to content</a>
            <ScrollToTop />
            <FocusHeading />
            <Header cartCount={0} />
            <main id="main">
                {error && <p role="alert" className="error">{error}</p>}
                <Outlet />
            </main>
            <Footer />
            <p role="status" className="sr-only">{message}</p>
        </>
    );
}

export default ShopLayout;
