import { readToken } from "../config/token.js";
import { getProfile } from "../services/accountService.js";
import { ApiError } from "../services/input.js";

export async function requireAuth(req, res, next) {
    const match = /^Bearer (\S+)$/i.exec(req.get("Authorization") || "");
    if (!match) throw new ApiError(401, "Нужен Bearer-токен");
    let id;
    try {
        id = Number(readToken(match[1]).sub);
    } catch {
        throw new ApiError(401, "Недействительный или просроченный токен");
    }
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new ApiError(401, "Некорректный токен");
    req.user = await getProfile(id);
    if (!req.user) throw new ApiError(401, "Пользователь не найден");
    next();
}

export function requireRole(role) {
    return (req, res, next) => {
        if (req.user.role !== role) return next(new ApiError(403, "Недостаточно прав"));
        next();
    };
}

export function apiErrorHandler(error, req, res, next) {
    if (!(error instanceof ApiError) || res.headersSent) return next(error);
    res.status(error.status).json({ error: error.message });
}
