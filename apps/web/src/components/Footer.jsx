function Footer() {
    return (
    <footer>
        <p>© {new Date().getFullYear()} Cornerstore</p>
        {/* the storefront serves these pages: plain links, the same on every page of both apps */}
        <nav aria-label="Shop information">
            <a href="/terms">Terms</a> <a href="/privacy">Privacy</a>
            <a href="/returns">Returns</a> <a href="/contact">Contact</a>
        </nav>
        <button type="button" className="back-to-top" onClick={() => window.scrollTo(0, 0)}>Back to top</button>
    </footer>
    );
}

export default Footer;
