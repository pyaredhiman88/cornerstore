import { NavLink } from "react-router";
import useCartTotals from "../hooks/useCartTotals";
import { useAuthStore } from "../stores/authStore";

function Header() {
    const { count } = useCartTotals();
    const user = useAuthStore(state => state.user);
    const logout = useAuthStore(state => state.logout);
    return (
    <header>
        <h1>Cornerstore</h1>
        <nav>
            <a href="/">Home</a>
            <a href="/sale">Sale</a>
            <NavLink to="/cart" aria-label={`Cart, ${count} items`}>Cart ({count})</NavLink>
            {user ? (
                <>
                    <NavLink to="/account">Hi {user.name.split(" ")[0]}</NavLink>
                    {user.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
                    <button type="button" onClick={logout}>Sign out</button>
                </>
            ) : (
                <NavLink to="/login">Sign in</NavLink>
            )}
        </nav>
    </header>
    );
}

export default Header;
