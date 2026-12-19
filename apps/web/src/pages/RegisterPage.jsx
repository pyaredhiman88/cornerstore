import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import Field from "../components/ui/Field";
import Button from "../components/ui/Button";
import useForm from "../hooks/useForm";
import usePageTitle from "../hooks/usePageTitle";
import { useAuthStore } from "../stores/authStore";

function validateRegister(values) {
    const errors = {};
    if (values.name.trim() === "") errors.name = "Please enter your name.";
    if (!values.email.includes("@")) errors.email = "Please enter a valid email.";
    if (values.password.length < 8) errors.password = "At least 8 characters.";
    if (values.confirm !== values.password) errors.confirm = "The passwords don't match.";
    return errors;
}

function RegisterPage() {
    usePageTitle("Create an account");
    const [message, setMessage] = useState("");
    const register = useAuthStore(state => state.register);
    const navigate = useNavigate();
    const location = useLocation();
    const form = useForm({ name: "", email: "", password: "", confirm: "" }, validateRegister, async values => {
        try {
            await register(values.name, values.email, values.password);
            navigate(location.state?.from ?? "/account", { replace: true });
        } catch (err) {
            setMessage(err.message);
        }
    });
    return (
        <form onSubmit={form.handleSubmit} noValidate>
            <h2>Create an account</h2>
            <Field label="Your name" {...form.field("name")} />
            <Field label="Email" type="email" {...form.field("email")} />
            <Field label="Password" type="password" autoComplete="new-password" {...form.field("password")} />
            <Field label="Confirm password" type="password" autoComplete="new-password" {...form.field("confirm")} />
            <p>
                By creating an account you agree to our <a href="/terms">terms</a>.
                Our <a href="/privacy">privacy page</a> says what we do with your details.
            </p>
            <Button type="submit" loading={form.submitting}>Create account</Button>
            {message && <p role="status">{message}</p>}
            <p>Already have an account? <Link to="/login" state={location.state}>Sign in</Link></p>
        </form>
    );
}

export default RegisterPage;
