// Checkout's rules, in a file of their own: the server will need the same ones (Section 11)
export function validateCheckout(values) {
    const errors = {};
    if (values.fullName.trim() === "") errors.fullName = "Please enter your full name.";
    if (!values.email.includes("@")) errors.email = "Please enter a valid email.";
    if (values.address.trim() === "") errors.address = "Please enter your address.";
    if (values.city.trim() === "") errors.city = "Please enter your city.";
    if (values.postcode.trim() === "") errors.postcode = "Please enter your postcode.";
    return errors;
}
