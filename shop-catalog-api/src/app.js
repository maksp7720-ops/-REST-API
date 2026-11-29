import express from "express";
import catalogRoutes from "./routes/catalogRoutes.js";
import accountRoutes from "./routes/accountRoutes.js";
import { apiErrorHandler } from "./middleware/access.js";

const app = express();

app.use(express.json());

app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "shop-catalog-api" });
});

app.use("/api", catalogRoutes);
app.use("/api", accountRoutes);
app.use(apiErrorHandler);

app.use((req, res) => {
    res.status(404).json({ error: "Маршрут не найден" });
});

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Некорректный JSON" });
    }

    console.error(error);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

export default app;