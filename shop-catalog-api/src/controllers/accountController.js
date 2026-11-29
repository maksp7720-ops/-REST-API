import { login, register } from "../services/accountService.js";

export async function registerUser(req, res) {
    res.status(201).json(await register(req.body));
}

export async function loginUser(req, res) {
    res.json(await login(req.body));
}

export function showProfile(req, res) {
    res.json(req.user);
}
