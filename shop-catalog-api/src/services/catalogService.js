import { prisma } from "../config/db.js";

export function getCategories() {
    return prisma.category.findMany({
        orderBy: { name: "asc" }
    });
}

export function getProducts() {
    return prisma.product.findMany({
        orderBy: { id: "asc" },
        select: {
            id: true,
            name: true,
            price: true,
            stockQuantity: true
        }
    });
}

export function getProductById(id) {
    return prisma.product.findUnique({
        where: { id },
        include: {
            category: { select: { id: true, name: true } },
            attributes: {
                select: { name: true, value: true },
                orderBy: { name: "asc" }
            }
        }
    });
}