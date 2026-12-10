function DeliveryAddress({ fullName, address, city, postcode, note }) {
    return (
        <>
            <address className="not-italic">
                {fullName}<br />
                {address}<br />
                {city} {postcode}
            </address>
            {note && <p className="mt-2">Note for the courier: {note}</p>}
        </>
    );
}

export default DeliveryAddress;
