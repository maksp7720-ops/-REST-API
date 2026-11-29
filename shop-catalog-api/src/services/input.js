export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export function fields(body, allowed) {
    if (!body || Array.isArray(body) || typeof body !== "object") {
        throw new ApiError(400, "Ожидается объект JSON");
    }
    for (const key of Object.keys(body)) {
        if (!allowed.includes(key)) throw new ApiError(400, "Лишнее поле: " + key);
    }
    return body;
}

export function requiredText(value, label) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > 200) {
        throw new ApiError(400, label + ": нужна строка длиной от 1 до 200 символов");
    }
    return value.trim();
}

export function emailAddress(value) {
    const email = requiredText(value, "Email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ApiError(400, "Некорректный email");
    }
    return email;
}

export function newPassword(value) {
    if (typeof value !== "string" || value.length < 12 || value.length > 128) {
        throw new ApiError(400, "Пароль должен содержать от 12 до 128 символов");
    }
    return value;
}

function integer(value, min, label) {
    if (!Number.isInteger(value) || value < min || value > 2147483647) {
        throw new ApiError(400, "Некорректное значение: " + label);
    }
    return value;
}

export function routeId(value) {
    if (!/^[1-9]\d*$/.test(value)) throw new ApiError(400, "Некорректный ID товара");
    return integer(Number(value), 1, "ID товара");
}

export function productInput(body, partial = false) {
    fields(body, ["name", "price", "stockQuantity", "categoryId", "attributes"]);
    if (!Object.keys(body).length) throw new ApiError(400, "Передайте поля товара");
    const data = {};
    if (!partial || "name" in body) data.name = requiredText(body.name, "Название");
    if (!partial || "price" in body) {
        if (!["number", "string"].includes(typeof body.price) ||
            !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(String(body.price))) {
            throw new ApiError(400, "Цена должна быть неотрицательной, до двух знаков после точки");
        }
        data.price = String(body.price);
    }
    if (!partial || "categoryId" in body) data.categoryId = integer(body.categoryId, 1, "categoryId");
    if ("stockQuantity" in body) data.stockQuantity = integer(body.stockQuantity, 0, "stockQuantity");
    if ("attributes" in body) {
        if (!Array.isArray(body.attributes)) throw new ApiError(400, "attributes должен быть массивом");
        const names = new Set();
        data.attributes = body.attributes.map((item) => {
            fields(item, ["name", "value"]);
            const name = requiredText(item.name, "Название характеристики");
            if (names.has(name)) throw new ApiError(400, "Название характеристики повторяется");
            names.add(name);
            return { name, value: requiredText(item.value, "Значение характеристики") };
        });
    }
    return data;
}
