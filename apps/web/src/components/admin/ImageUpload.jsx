import { useEffect, useState } from "react";
import Button from "../ui/Button";
import { sendForm } from "../../lib/api";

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

    async function upload() {
        const form = new FormData();
        form.append("image", file);
        form.append("alt", alt);
        setBusy(true);
        try {
            onUploaded(await sendForm(`/admin/products/${product.id}/image`, form));
            setFile(null);
            setMessage("Image updated.");
        } catch (err) {
            setMessage(err.message);
        }
        setBusy(false);
    }

    return (
        <div className="mb-8 max-w-md">
            <h3 className="mb-2 font-bold">Image</h3>
            <img src={file ? preview : product.image} alt="" className="mb-3 h-48 w-48 rounded-lg bg-white object-contain" />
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
