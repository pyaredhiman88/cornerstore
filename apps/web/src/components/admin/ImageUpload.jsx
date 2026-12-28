import { useEffect, useState } from "react";
import Button from "../ui/Button";
import { api, sendForm } from "../../lib/api";

const MAX = 5 * 1024 * 1024;

function ImageUpload({ product, onUploaded }) {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState("");
    const [alt, setAlt] = useState(product.imageAlt || product.name);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    // The preview's temporary address is released when it changes, or when the page goes away
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    // Checked at once in the browser, to save a pointless upload; the server still enforces it
    function choose(event) {
        const picked = event.target.files[0];
        setMessage("");
        if (!picked || picked.size > MAX) {
            setFile(null);
            setPreview("");
            if (picked) setMessage("That file is over 5 MB.");
            return;
        }
        setFile(picked);
        setPreview(URL.createObjectURL(picked));
    }

    // The sizes are made in the background: while they are, ask again every two seconds
    async function waitUntilReady() {
        for (;;) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            const now = await api(`/admin/products/${product.id}`);
            if (now.imageStatus !== "processing") return now;
        }
    }

    async function upload() {
        const form = new FormData();
        form.append("image", file);
        form.append("alt", alt);
        setBusy(true);
        try {
            const result = await sendForm(`/admin/products/${product.id}/image`, form);
            setFile(null);
            if (result.status === "processing") {
                setMessage("Uploaded. Processing...");
                const now = await waitUntilReady();
                if (now.imageStatus === "failed") throw new Error("We couldn't make the sizes for that image. Please try another.");
                onUploaded({ image: now.image, imageAlt: now.imageAlt });
            } else {
                onUploaded(result);
            }
            setMessage("Image updated.");
        } catch (err) {
            setMessage(err.message);
        }
        setBusy(false);
    }

    return (
        <div className="mb-8 max-w-md">
            <h3 className="mb-2 font-bold">Image</h3>
            {busy && !file
                ? <div className="mb-3 flex h-48 w-48 items-center justify-center rounded-lg bg-gray-200 text-sm text-gray-600" aria-hidden="true">Processing...</div>
                : <img src={file ? preview : product.image} alt="" className="mb-3 h-48 w-48 rounded-lg bg-white object-contain" />}
            <label htmlFor="image-file">Product image</label>
            <input id="image-file" type="file" accept="image/jpeg,image/png,image/webp"
                onChange={choose} className="mb-3 block" />
            <label htmlFor="image-alt">Describe this image</label>
            <input id="image-alt" value={alt} onChange={e => setAlt(e.target.value)} className="mb-3 w-full" />
            <Button disabled={!file || busy} onClick={upload}>{busy ? "Uploading..." : "Upload"}</Button>
            <p role="status">{message}</p>
        </div>
    );
}

export default ImageUpload;
