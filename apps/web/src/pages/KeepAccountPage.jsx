import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import usePageTitle from "../hooks/usePageTitle";
import { api } from "../lib/api";

// The link in the "your account will be deleted" email: one click keeps the account
function KeepAccountPage() {
    usePageTitle("Keep your account");
    const [params] = useSearchParams();
    const [state, setState] = useState("Keeping your account...");
    useEffect(() => {
        api("/auth/keep-account", { method: "POST", body: { token: params.get("token") ?? "" } })
            .then(() => setState("done"))
            .catch(err => setState(err.message));
    }, [params]);
    if (state === "done")
        return (
            <p>
                Your account is safe: it won't be deleted. <Link to="/login">Sign in</Link>
            </p>
        );
    return <p role="status">{state}</p>;
}

export default KeepAccountPage;
