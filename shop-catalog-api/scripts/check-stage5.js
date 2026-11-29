import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { fork } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { prisma } from "../src/config/db.js";

const base = "http://127.0.0.1:" + (process.env.PORT || 3000) + "/api";
const runId = randomUUID();
const email = "test-" + runId + "@example.test";
const password = randomBytes(24).toString("hex");
const demoName = "Проверка " + runId;
const startedAt = new Date().toISOString();
const rows = [];
const notes = [];
const tokens = {};
let createdTestData = false;

function record(name, role, method, path, expected, actual, ok) {
    rows.push([name, role, method + " " + path, expected, actual, ok ? "Пройден" : "Ошибка"]);
    console.log(ok ? "OK" : "ОШИБКА", method, path, "→", actual, "·", name);
}

async function check(name, role, method, path, expected, options = {}) {
    const headers = {};
    if (role === "user" || role === "admin") headers.Authorization = "Bearer " + tokens[role];
    if (options.invalidToken) headers.Authorization = "Bearer invalid";
    let actual = "нет ответа";
    try {
        const body = options.raw ?? JSON.stringify(options.body);
        if (body !== undefined) headers["Content-Type"] = "application/json";
        const res = await fetch(base + path, { method, headers, body, signal: AbortSignal.timeout(10000) });
        actual = res.status;
        if (!res.headers.get("content-type")?.includes("application/json")) throw new Error("Ожидался JSON");
        const data = await res.json();
        if (actual !== expected) throw new Error("Не совпал HTTP-код");
        if (expected >= 400 && typeof data?.error !== "string") throw new Error("Нет сообщения error");
        if (options.verify && !options.verify(data)) throw new Error("Поля JSON отличаются от ожидаемых");
        record(name, role, method, path, expected, actual, true);
        return data;
    } catch (error) {
        record(name, role, method, path, expected, actual, false);
        throw new Error(name + " — " + error.message);
    }
}

function isolatedFailure() {
    return new Promise((resolve, reject) => {
        const child = fork(new URL("./check-500.js", import.meta.url), [], { silent: true, timeout: 22000 });
        let result;
        child.stdout.resume();
        child.stderr.resume();
        child.on("message", message => { result = message; });
        child.once("error", reject);
        child.once("close", code => {
            if (code === 0 && result) resolve(result);
            else reject(new Error("Проверь scripts/check-500.js и импорт приложения из src/app.js"));
        });
    });
}

try {
    await check("Сервер запущен", "гость", "GET", "/health", 200, { verify: x => x.status === "ok" });
    const cats = await check("Категории", "гость", "GET", "/categories", 200, { verify: Array.isArray });
    if (!cats.length) throw new Error("Каталог пуст. Выполни npx.cmd prisma db seed.");
    const account = { email, password, name: "Проверка API" };
    const profile = x => x.email === email && x.role === "user" && !("passwordHash" in x);
    createdTestData = true;
    await check("Регистрация", "гость", "POST", "/auth/register", 201, { body: account, verify: profile });
    await check("Повторный email", "гость", "POST", "/auth/register", 409, { body: account });
    await check("Роль из тела запрещена", "гость", "POST", "/auth/register", 400, { body: { ...account, role: "admin" } });
    await check("Неверный пароль", "гость", "POST", "/auth/login", 401, { body: { email, password: "wrong-password" } });
    const login = x => typeof x.token === "string" && x.token.length > 0;
    tokens.user = (await check("Вход пользователя", "гость", "POST", "/auth/login", 200, {
        body: { email, password }, verify: login
    })).token;
    await check("Свой профиль", "user", "GET", "/users/me", 200, { verify: profile });
    await check("Повреждённый токен", "гость", "GET", "/users/me", 401, { invalidToken: true });
    const product = {
        name: demoName, price: "100.50", stockQuantity: 3, categoryId: cats[0].id,
        attributes: [{ name: "Цвет", value: "Белый" }]
    };
    await check("Без JWT", "гость", "POST", "/products", 401, { body: product });
    await check("Нет права записи", "user", "POST", "/products", 403, { body: product });
    tokens.admin = (await check("Вход администратора", "гость", "POST", "/auth/login", 200, {
        body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }, verify: login
    })).token;
    await check("Неверный JSON", "admin", "POST", "/products", 400, { raw: '{"name":' });
    await check("Неверный тип остатка", "admin", "POST", "/products", 400, { body: { ...product, stockQuantity: "3" } });
    const created = await check("Создание товара", "admin", "POST", "/products", 201, { body: product });
    const testProductId = created.id;
    const path = "/products/" + testProductId;
    await check("Товар в списке", "гость", "GET", "/products", 200, {
        verify: list => list.some(x => x.id === testProductId && x.name === demoName)
    });
    await check("Категория и характеристика в карточке", "гость", "GET", path, 200, {
        verify: x => x.category?.id === product.categoryId && x.attributes?.[0]?.value === "Белый"
    });
    await check("Отрицательный остаток", "admin", "PATCH", path, 400, { body: { stockQuantity: -1 } });
    await check("Отклонённый PATCH сохранил остаток", "гость", "GET", path, 200, { verify: x => x.stockQuantity === 3 });
    await check("Пользователю запрещено изменение", "user", "PATCH", path, 403, { body: { stockQuantity: 0 } });
    await check("Нулевой остаток разрешён", "admin", "PATCH", path, 200, { body: { stockQuantity: 0 } });
    await check("Остаток сохранён, характеристика на месте", "гость", "GET", path, 200, {
        verify: x => x.stockQuantity === 0 && x.attributes?.[0]?.value === "Белый"
    });
    await check("Неверный ID", "гость", "GET", "/products/abc", 400);
    await check("Пользователю запрещено удаление", "user", "DELETE", path, 403);
    await check("Удаление товара", "admin", "DELETE", path, 200, { verify: x => x.id === testProductId });
    await check("Запрос удалённого товара", "гость", "GET", path, 404);
} catch (error) {
    notes.push(error.message);
} finally {
    try {
        // Маркер UUID принадлежит только этой проверке. Убираем и записи
        // неожиданно принятого некорректного запроса с тем же тестовым именем.
        if (createdTestData) {
            await prisma.product.deleteMany({ where: { name: demoName } });
            await prisma.user.deleteMany({ where: { email } });
        }
    } catch {
        notes.push("Проверь подключение к БД: очистка данных прогона " + runId + " не подтверждена.");
    } finally {
        await prisma.$disconnect();
    }
}

try {
    const result = await isolatedFailure();
    const ok = result.status === 500 && result.safe;
    record("Сбой БД в изолированном экземпляре", "гость", "GET", "/categories", 500, result.status, ok);
    if (!ok) notes.push("Проверь код и JSON общего обработчика ошибок.");
} catch (error) {
    record("Сбой БД в изолированном экземпляре", "гость", "GET", "/categories", 500, "нет ответа", false);
    notes.push(error.message);
}

const success = rows.filter(row => row.at(-1) === "Пройден").length;
const passed = !notes.length && success === rows.length;
const lines = [
    "# Протокол тестирования REST API каталога товаров", "",
    "Время запуска (UTC): " + startedAt, "",
    "API: " + base, "",
    "Итог: " + (passed ? "все сценарии пройдены" : "проверка не завершена успешно") + ".",
    "Пройдено из выполненных: " + success + " из " + rows.length + ".", "",
    "| Сценарий | Доступ | Запрос (после /api) | Ожидаемый код | Фактический код | Результат |",
    "|---|---|---|---:|---:|---|",
    ...rows.map(row => "| " + row.join(" | ") + " |"), "",
    ...notes.map(note => "- " + note)
];
await mkdir("reports", { recursive: true });
const file = "reports/api-tests-" + new Date().toISOString().replace(/[:.]/g, "-") + ".md";
await writeFile(file, lines.join("\n") + "\n", "utf8");
console.log("Протокол:", file);
for (const note of notes) console.error(note);
if (!passed) process.exitCode = 1;
