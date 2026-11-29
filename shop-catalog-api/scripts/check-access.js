import "dotenv/config";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "../src/config/db.js";

const base = "http://localhost:" + (process.env.PORT || "3000") + "/api";
const email = "check-" + randomUUID() + "@example.test";
const password = randomBytes(24).toString("hex");
let createdUser, adminToken, productId;

async function request(method, path, expected, body, token) {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
        method, headers, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (response.status !== expected) {
        throw new Error(method + " " + path + ": ожидался " + expected +
            ", получен " + response.status + ". " + (data.error || ""));
    }
    console.log(method, path, "→", response.status);
    return data;
}

try {
    const account = { name: "Тест этапа 4", email, password };
    createdUser = await request("POST", "/auth/register", 201, account);
    assert.equal(createdUser.role, "user");
    assert.ok(!("passwordHash" in createdUser));
    await request("POST", "/auth/register", 409, account);
    await request("POST", "/auth/register", 400, { ...account, role: "admin" });
    await request("POST", "/auth/login", 401, { email, password: password + "x" });
    const user = await request("POST", "/auth/login", 200, { email, password });
    const profile = await request("GET", "/users/me", 200, undefined, user.token);
    assert.equal(profile.email, email);
    assert.ok(!("passwordHash" in profile));

    const categories = await request("GET", "/categories", 200);
    if (!categories.length) throw new Error("Сначала выполни npx.cmd prisma db seed");
    const sample = {
        categoryId: categories[0].id, name: "Тест этапа 4", price: "12500.50",
        stockQuantity: 3, attributes: [{ name: "Цвет", value: "Чёрный" }]
    };
    await request("POST", "/products", 401, sample);
    await request("POST", "/products", 403, sample, user.token);
    const admin = await request("POST", "/auth/login", 200, {
        email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD
    });
    adminToken = admin.token;
    const product = await request("POST", "/products", 201, sample, adminToken);
    productId = product.id;
    const path = "/products/" + productId;
    await request("PATCH", path, 400, { stockQuantity: -1 }, adminToken);
    await request("PATCH", path, 200, { stockQuantity: 0 }, adminToken);
    const card = await request("GET", path, 200);
    assert.equal(card.stockQuantity, 0);
    assert.equal(card.category.id, sample.categoryId);
    assert.equal(card.attributes[0].value, "Чёрный");
    await request("PATCH", path, 200, { attributes: [] }, adminToken);
    assert.deepEqual((await request("GET", path, 200)).attributes, []);
    await request("DELETE", path, 200, undefined, adminToken);
    productId = undefined;
    await request("GET", path, 404);
    console.log("Проверка этапа 4 пройдена.");
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    try {
        if (productId) await request("DELETE", "/products/" + productId, 200, undefined, adminToken);
    } finally {
        try {
            if (createdUser) await prisma.user.deleteMany({ where: { id: createdUser.id, email, role: "user" } });
        } finally {
            await prisma.$disconnect();
        }
    }
}
