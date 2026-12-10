function TailwindCard() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">Coffee Mug</h3>
                <p className="text-slate-600">$12</p>
                <button type="button" className="mt-4 rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark focus:ring-2 focus:ring-offset-2">Add to cart</button>
            </article>
        </div>
    );
}

export default TailwindCard;
