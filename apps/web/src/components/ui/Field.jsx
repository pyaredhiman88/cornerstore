function Field({ label, name, type = "text", value, error, onChange, onBlur, autoComplete }) {
    const id = `field-${name}`;
    const errorId = `${id}-error`;
    return (
        <p className="mb-4">
            <label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
            <input id={id} name={name} type={type} value={value} onChange={onChange} onBlur={onBlur} autoComplete={autoComplete}
                aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
                className="w-full max-w-md rounded-md border border-slate-400 px-3 py-2 aria-invalid:border-sale" />
            {error && <span id={errorId} className="mt-1 block font-semibold text-sale">{error}</span>}
        </p>
    );
}

export default Field;
