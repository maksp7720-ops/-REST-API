import { prisma } from "../config/db.js";
import { ApiError, productInput } from "./input.js";

const include = { category: true, attributes: { orderBy: { name: "asc" } } };

export async function saveProduct(body, id) {
    const editing = id !== undefined;
    const { attributes, ...data } = productInput(body, editing);
    if (attributes !== undefined) {
        data.attributes = editing
            ? { deleteMany: {}, create: attributes }
            : { create: attributes };
    }
    try {
        if (editing) return await prisma.product.update({ where: { id }, data, include });
        return await prisma.product.create({ data, include });
    } catch (error) {
        if (error.code === "P2003") throw new ApiError(400, "Указанная категория не существует");
        if (error.code === "P2025") throw new ApiError(404, "Товар не найден");
        throw error;
    }
}

export async function deleteProduct(id) {
    try {
        return await prisma.product.delete({ where: { id }, select: { id: true } });
    } catch (error) {
        if (error.code === "P2025") throw new ApiError(404, "Товар не найден");
        throw error;
    }
}
