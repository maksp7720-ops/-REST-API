import { prisma } from "../config/db.js";
import { hashPassword, matchesPassword } from "./passwordService.js";
import { issueToken } from "../config/token.js";
import { ApiError, emailAddress, fields, newPassword, requiredText } from "./input.js";

const publicProfile = { id: true, name: true, email: true, role: true };

export function getProfile(id) {
    return prisma.user.findUnique({ where: { id }, select: publicProfile });
}

export async function register(body) {
    fields(body, ["name", "email", "password"]);
    const name = requiredText(body.name, "Имя");
    const email = emailAddress(body.email);
    const passwordHash = await hashPassword(newPassword(body.password));
    try {
        return await prisma.user.create({
            data: { name, email, passwordHash, role: "user" },
            select: publicProfile
        });
    } catch (error) {
        if (error.code === "P2002") throw new ApiError(409, "Email уже зарегистрирован");
        throw error;
    }
}

export async function login(body) {
    fields(body, ["email", "password"]);
    const email = emailAddress(body.email);
    if (typeof body.password !== "string" || !body.password.length || body.password.length > 128) {
        throw new ApiError(400, "Некорректный формат пароля");
    }
    const account = await prisma.user.findUnique({ where: { email } });
    if (!account || !(await matchesPassword(body.password, account.passwordHash))) {
        throw new ApiError(401, "Неверный email или пароль");
    }
    return { token: issueToken(account.id) };
}
