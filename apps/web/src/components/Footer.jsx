function Footer() {
    return (
    <footer>
        <p>© {new Date().getFullYear()} Cornerstore</p>
        <button type="button" className="back-to-top" onClick={() => window.scrollTo(0, 0)}>Back to top</button>
    </footer>
    );
}

export default Footer;
