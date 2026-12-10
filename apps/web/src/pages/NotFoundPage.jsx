import usePageTitle from "../hooks/usePageTitle";

function NotFoundPage() {
    usePageTitle("Not found");
    return <h2>Sorry, we can't find that page.</h2>;
}

export default NotFoundPage;
