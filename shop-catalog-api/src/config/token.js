import "dotenv/config";
import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET;
if (!secret || !/^[0-9a-f]{64}$/i.test(secret)) {
    throw new Error("JWT_SECRET в .env должен содержать 64 шестнадцатеричных символа");
}
const key = Buffer.from(secret, "hex");
const issuer = "shop-catalog-api";

export function issueToken(id) {
    return jwt.sign({}, key, { subject: String(id), issuer, algorithm: "HS256", expiresIn: "1h" });
}

export function readToken(token) {
    return jwt.verify(token, key, { algorithms: ["HS256"], issuer });
}
