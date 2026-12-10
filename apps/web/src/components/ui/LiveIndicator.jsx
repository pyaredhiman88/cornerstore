// A live screen that has quietly stopped updating is worse than one that never did: say which it is
function LiveIndicator({ status }) {
    const live = status === "live";
    return (
        <p role="status" className="flex items-center gap-2 text-sm">
            <span className={"h-2.5 w-2.5 rounded-full " + (live ? "bg-green-500" : "bg-slate-400")} />
            {live ? "Live" : "Reconnecting..."}
        </p>
    );
}

export default LiveIndicator;
