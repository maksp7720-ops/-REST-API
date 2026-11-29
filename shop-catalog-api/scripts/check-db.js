import { prisma } from "../src/config/db.js";

try {
    const count = await prisma.product.count();
    console.log(`Подключение к PostgreSQL работает. Товаров в каталоге: ${count}`);
} catch (error) {
    console.error("Ошибка подключения к базе:", error.message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}