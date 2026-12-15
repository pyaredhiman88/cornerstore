import { useState } from "react";
import Field from "./ui/Field";
import Button from "./ui/Button";
import useForm from "../hooks/useForm";
import { api } from "../lib/api";

const START = { fullName: "", line1: "", line2: "", city: "", postcode: "", country: "GB" };

function check(values) {
    const errors = {};
    for (const name of ["fullName", "line1", "city", "postcode"]) {
        if (values[name].trim() === "") errors[name] = "Please fill this in.";
    }
    if (values.country.trim().length !== 2) errors.country = "Use a two letter code, like GB.";
    return errors;
}

function AddressForm({ onSaved }) {
    const [message, setMessage] = useState("");
    const form = useForm(START, check, async values => {
        try {
            const body = { ...values, line2: values.line2 || undefined };
            await api("/me/addresses", { method: "POST", body });
            onSaved();
        } catch (err) {
            setMessage(err.message);
        }
    });
    return (
        <form onSubmit={form.handleSubmit} noValidate>
            <h3>Add an address</h3>
            <Field label="Full name" {...form.field("fullName")} />
            <Field label="Address line 1" {...form.field("line1")} />
            <Field label="Address line 2 (optional)" {...form.field("line2")} />
            <Field label="City" {...form.field("city")} />
            <Field label="Postcode" {...form.field("postcode")} />
            <Field label="Country code" {...form.field("country")} />
            <Button type="submit" loading={form.submitting}>Save address</Button>
            {message && <p role="alert" className="error">{message}</p>}
        </form>
    );
}

export default AddressForm;
