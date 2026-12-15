import { useState } from "react";

function useForm(initialValues, validate, onValid) {
    const [values, setValues] = useState(initialValues);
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

    async function handleSubmit(event) {
        event.preventDefault();
        const found = validate(values);
        setErrors(found);
        const first = Object.keys(found)[0];
        if (first) {
            event.target.elements[first].focus();
            return;
        }
        setSubmitting(true);
        await onValid(values);
        setSubmitting(false);
    }

    // everything one Field needs, for <Field {...form.field("email")} />
    function field(name) {
        return { name, value: values[name], error: errors[name], onChange: handleChange, onBlur: handleBlur };
    }

    return { values, errors, submitting, handleChange, handleBlur, handleSubmit, field };
}

export default useForm;
