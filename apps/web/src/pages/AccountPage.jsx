import usePageTitle from "../hooks/usePageTitle";
import { Link } from "react-router";
import { useAuthStore } from "../stores/authStore";
import AddressBook from "../components/AddressBook";

function AccountPage() {
    usePageTitle("Your account");
    const user = useAuthStore(state => state.user);
    return (
        <section>
            <h2>Your account</h2>
            <p>Signed in as {user.name}, {user.email}.</p>
            <p><Link to="/account/orders">Your orders</Link></p>
            <p><Link to="/account/security">Sign-in and security</Link></p>
            <p><Link to="/account/privacy">Privacy: download or delete your data</Link></p>
            <AddressBook />
        </section>
    );
}

export default AccountPage;
