import { prisma } from "../src/config/db.js";

const samples = [
    {
        categoryName: "Ноутбуки",
        name: "Ноутбук для учёбы",
        price: "350000.00",
        stockQuantity: 3,
        attributes: [
            { name: "Оперативная память", value: "16 ГБ" },
            { name: "Накопитель", value: "512 ГБ SSD" }
        ]
    },
    {
        categoryName: "Мониторы",
        name: "TECHNOVA ViewMaster 27Q",
        price: "125000.00",
        stockQuantity: 5,
        attributes: [
            { name: "Диагональ", value: "27 дюймов" },
            { name: "Разрешение", value: "2560×1440" }
        ]
    }
];

async function seed() {
    await prisma.$transaction(async (db) => {
        for (const sample of samples) {
            const category = await db.category.upsert({
                where: { name: sample.categoryName },
                update: {},
                create: { name: sample.categoryName }
            });

            const existing = await db.product.findFirst({
                where: { categoryId: category.id, name: sample.name }
            });

            if (existing) continue;

            await db.product.create({
                data: {
                    name: sample.name,
                    price: sample.price,
                    stockQuantity: sample.stockQuantity,
                    categoryId: category.id,
                    attributes: { create: sample.attributes }
                }
            });
        }
    }, { isolationLevel: "Serializable" });
}

try {
    await seed();
    console.log("Тестовый каталог готов.");
} catch (error) {
    console.error("Ошибка заполнения каталога:", error.message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}