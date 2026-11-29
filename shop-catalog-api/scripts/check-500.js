// Отдельный процесс с собственным экземпляром приложения и тестовым адресом БД.
import { createServer } from "node:net";
import { createServer as httpServer } from "node:http";
import { once } from "node:events";

const refusedDb = createServer(socket => socket.destroy());
let api;
let prisma;

try {
    refusedDb.listen(0, "127.0.0.1");
    await once(refusedDb, "listening");
    process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:" +
        refusedDb.address().port + "/test";
    const { default: app } = await import("../src/app.js");
    ({ prisma } = await import("../src/config/db.js"));
    api = httpServer(app);
    api.listen(0, "127.0.0.1");
    await once(api, "listening");

    const response = await fetch("http://127.0.0.1:" + api.address().port + "/api/categories", {
        signal: AbortSignal.timeout(15000)
    });
    const jsonType = response.headers.get("content-type")?.includes("application/json");
    const data = await response.json().catch(() => null);
    const safe = jsonType && data?.error === "Внутренняя ошибка сервера" &&
        Object.keys(data).length === 1;
    process.send?.({ status: response.status, safe: Boolean(safe) });
} finally {
    api?.close();
    api?.closeAllConnections();
    refusedDb.close();
    await prisma?.$disconnect();
}
