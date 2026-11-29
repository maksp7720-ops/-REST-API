import "dotenv/config";
import { prisma } from "../src/config/db.js";
import { emailAddress, newPassword } from "../src/services/input.js";
import { hashPassword } from "../src/services/passwordService.js";

try {
    const email = emailAddress(process.env.ADMIN_EMAIL);
    const password = newPassword(process.env.ADMIN_PASSWORD);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.role !== "admin") {
        throw new Error("Этот email занят обычным пользователем. Выбери другой ADMIN_EMAIL.");
    }
    if (!existing) {
        await prisma.user.create({
            data: { email, name: "Администратор", role: "admin", passwordHash: await hashPassword(password) }
        });
    }
    console.log(existing ? "Администратор уже существует." : "Администратор создан.");
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
