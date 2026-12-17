import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import Field from "../components/ui/Field";
import Button from "../components/ui/Button";
import useForm from "../hooks/useForm";
import usePageTitle from "../hooks/usePageTitle";
import { useAuthStore } from "../stores/authStore";
import { startAuthentication } from "@simplewebauthn/browser";
import { api } from "../lib/api";
import TwoStepCode from "../components/TwoStepCode";
import EmailLinkForm from "../components/EmailLinkForm";

function validateLogin(values) {
    const errors = {};
    if (!values.email.includes("@")) errors.email = "Please enter a valid email.";
    if (values.password === "") errors.password = "Please enter your password.";
    return errors;
}

// What the server's Google callback sends back in ?error=
const GOOGLE_ERRORS = {
    "google-failed": "Sign in with Google didn't work. Please try again.",
    "google-link": "That email already has an account. Sign in with your password to connect Google.",
    "bad-link": "That confirmation link didn't work. It may have expired.",
    "old-link": "That sign-in link has expired or was already used. Ask for a new one below."
};

function LoginPage() {
    usePageTitle("Sign in");
    const [params] = useSearchParams();
    const [message, setMessage] = useState(GOOGLE_ERRORS[params.get("error")] ?? "");
    const [step, setStep] = useState(params.get("step") === "code" ? "code" : "password");
    const login = useAuthStore(state => state.login);
    const navigate = useNavigate();
    const location = useLocation();
    const form = useForm({ email: "", password: "" }, validateLogin, async values => {
        try {
            const result = await login(values.email, values.password);
            if (result.twoStep) return setStep("code");
            navigate(location.state?.from ?? "/account", { replace: true });
        } catch (err) {
            setMessage(err.message);
        }
    });
    async function passkey() {
        try {
            const optionsJSON = await api("/auth/passkeys/signin/options", { method: "POST" });
            const response = await startAuthentication({ optionsJSON });
            await api("/auth/passkeys/signin/verify", { method: "POST", body: response });
            await useAuthStore.getState().loadUser();
            navigate(location.state?.from ?? "/account", { replace: true });
        } catch (err) {
            setMessage(err.message);
        }
    }
    if (step === "code") {
        const done = note => note
            ? navigate("/account/security", { replace: true, state: { note } })
            : navigate(location.state?.from ?? "/account", { replace: true });
        return <TwoStepCode onDone={done} />;
    }
    return (
        <form onSubmit={form.handleSubmit} noValidate>
            <h2>Sign in</h2>
            <Field label="Email" type="email" {...form.field("email")} />
            <Field label="Password" type="password" autoComplete="current-password" {...form.field("password")} />
            <Button type="submit" loading={form.submitting}>Sign in</Button>
            <a
                className="ml-3 rounded-lg border-2 border-brand px-4 py-2 font-semibold text-brand"
                href={import.meta.env.VITE_API_URL + "/api/v1/auth/google"}
            >
                Continue with Google
            </a>
            <Button variant="secondary" onClick={passkey}>Sign in with a passkey</Button>
            {message && <p role="status">{message}</p>}
            <p>New here? <Link to="/register" state={location.state}>Create an account</Link></p>
            <p><Link to="/reset-password">Forgotten your password?</Link></p>
            <EmailLinkForm />
        </form>
    );
}

export default LoginPage;
