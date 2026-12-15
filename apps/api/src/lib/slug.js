// "Home & Garden" → "home-garden". Accents dropped ("Café" → "cafe"); anything that isn't
// a letter or a digit becomes one dash; no dash at either end. Symbols only → "".
export function slugify(name) {
    return name
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}
