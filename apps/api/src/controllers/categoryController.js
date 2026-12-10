import { listCategories, listCategoryProducts } from "../services/categoryService.js";

export async function list(req, res) {
    res.json(await listCategories());
}

export async function products(req, res) {
    res.json(await listCategoryProducts(req.params.slug, req.valid));
}
