import dotenv from "dotenv";
dotenv.config();

import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";

const app = Fastify({
    logger: true,
    bodyLimit: 10 * 1024 * 1024
});

await app.register(cors, {
    origin: process.env.CLIENT_URL || true,
    credentials: true,
    /* Default is only GET,HEAD,POST — non-simple requests (PATCH/PUT/DELETE) must be listed */
    methods: [
        "GET",
        "HEAD",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],
    allowedHeaders: ["Content-Type", "Authorization"]
});

await app.register(jwt, {
    secret: process.env.JWT_SECRET
});

await app.register(multipart, {
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

export default app;
