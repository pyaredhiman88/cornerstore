import { indexProduct } from "../search/indexProduct.js";

// One product's search document, brought up to date. It returns what it did: Bull Board shows it beside the job
export const indexOne = job => indexProduct(job.data.productId);
