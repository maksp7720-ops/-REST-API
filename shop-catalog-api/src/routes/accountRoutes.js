import { Router } from "express";
import { registerUser, loginUser, showProfile } from "../controllers/accountController.js";
import { createProduct, updateProduct, removeProduct } from "../controllers/productWriteController.js";
import { requireAuth, requireRole } from "../middleware/access.js";

const router = Router();
const adminOnly = [requireAuth, requireRole("admin")];

router.post("/auth/register", registerUser);
router.post("/auth/login", loginUser);
router.get("/users/me", requireAuth, showProfile);
router.post("/products", ...adminOnly, createProduct);
router.patch("/products/:id", ...adminOnly, updateProduct);
router.delete("/products/:id", ...adminOnly, removeProduct);

export default router;
