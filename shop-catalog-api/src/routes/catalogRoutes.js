import { Router } from "express";
import {
    listCategories,
    listProducts,
    showProduct
} from "../controllers/catalogController.js";

const router = Router();

router.get("/categories", listCategories);
router.get("/products", listProducts);
router.get("/products/:id", showProduct);

export default router;