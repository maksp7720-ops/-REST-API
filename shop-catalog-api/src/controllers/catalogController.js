import {
    getCategories,
    getProducts,
    getProductById
} from "../services/catalogService.js";

export async function listCategories(req, res) {
    const categories = await getCategories();
    res.json(categories);
}

export async function listProducts(req, res) {
    const products = await getProducts();
    res.json(products);
}

export async function showProduct(req, res) {
    const rawId = req.params.id;
    const id = Number(rawId);

    // В схеме Prisma поле id имеет тип Int.
    if (!/^[1-9]\d*$/.test(rawId) || id > 2147483647) {
        return res.status(400).json({
            error: "ID товара должен быть целым числом от 1 до 2147483647"
        });
    }

    const product = await getProductById(id);

    if (!product) {
        return res.status(404).json({ error: "Товар не найден" });
    }

    res.json(product);
}