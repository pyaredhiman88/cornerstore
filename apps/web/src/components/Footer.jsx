function Footer() {
    return (
    <footer>
        <p>Cornerstore, built during the AI-Native Full Stack course. © {new Date().getFullYear()}</p>
        <button type="button" className="back-to-top" onClick={() => window.scrollTo(0, 0)}>Back to top</button>
    </footer>
    );
}

export default Footer;
