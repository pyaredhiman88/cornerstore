import usePageTitle from "../hooks/usePageTitle";

function NotFoundPage() {
    usePageTitle("Not found");
    // a plain link, like the header's Home: the shop's home page is the storefront's
    return (
        <>
            <h2>Sorry, we can't find that page.</h2>
            <p><a href="/">Back to the shop</a></p>
        </>
    );
}

export default NotFoundPage;
