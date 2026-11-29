import { saveProduct, deleteProduct } from "../services/productWriteService.js";
import { routeId } from "../services/input.js";

export async function createProduct(req, res) {
    res.status(201).json(await saveProduct(req.body));
}

export async function updateProduct(req, res) {
    res.json(await saveProduct(req.body, routeId(req.params.id)));
}

export async function removeProduct(req, res) {
    res.json(await deleteProduct(routeId(req.params.id)));
}
