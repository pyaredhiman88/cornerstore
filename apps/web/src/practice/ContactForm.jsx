import { useState } from "react";

function validate(values) {
    const errors = {};
    if (values.name.trim() === "") errors.name = "Please enter your name.";
    if (!values.email.includes("@")) errors.email = "Please enter a valid email.";
    return errors;
}

function ContactForm() {
    const [values, setValues] = useState({ name: "", email: "", message: "" });
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    function handleChange(event) {
        const { name, value } = event.target;
        setValues({ ...values, [name]: value });
        if (errors[name]) setErrors({ ...errors, [name]: validate({ ...values, [name]: value })[name] });
    }

    function handleBlur(event) {
        const { name } = event.target;
        setErrors({ ...errors, [name]: validate(values)[name] });
    }

    function handleSubmit(event) {
        event.preventDefault();
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length > 0) return;
        setSubmitting(true);
        // no server yet: pretend that sending takes two seconds
        setTimeout(() => setSubmitting(false), 2000);
    }

    return (
        <form onSubmit={handleSubmit} noValidate>
            <h2>Contact us</h2>
            <p>
                <label htmlFor="name">Name</label>
                <input id="name" name="name" value={values.name} onChange={handleChange} onBlur={handleBlur}
                    aria-invalid={Boolean(errors.name)} aria-describedby="name-error" />
                {errors.name && <span id="name-error" className="error">{errors.name}</span>}
            </p>
            <p>
                <label htmlFor="email">Email</label>
                <input id="email" name="email" value={values.email} onChange={handleChange} onBlur={handleBlur}
                    aria-invalid={Boolean(errors.email)} aria-describedby="email-error" />
                {errors.email && <span id="email-error" className="error">{errors.email}</span>}
            </p>
            <p>
                <label htmlFor="message">Message</label>
                <textarea id="message" name="message" value={values.message} onChange={handleChange} />
            </p>
            <button type="submit" disabled={submitting}>{submitting ? "Sending..." : "Send"}</button>
        </form>
    );
}

export default ContactForm;
