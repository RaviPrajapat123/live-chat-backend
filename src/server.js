import dotenv from "dotenv";
dotenv.config();

import { Server } from "socket.io";

import app from "./app.js";
import connectDB from "./config/db.js";
import "./config/cloudinary.js";

import authRoutes from "./routes/auth.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import messageRoutes from "./routes/message.routes.js";

import chatSocket from "./sockets/chat.socket.js";

await connectDB();

app.register(authRoutes, {
    prefix: "/api/auth"
});

app.register(chatRoutes, {
    prefix: "/api/chat"
});

app.register(messageRoutes, {
    prefix: "/api/message"
});

app.get("/", async () => ({
    status: "ok",
    service: "live-chat-backend"
}));

await app.ready();

const io = new Server(app.server, {
    cors: {
        origin: process.env.CLIENT_URL || "*",
        credentials: true
    }
});

global.io = io;

chatSocket(io);

const PORT = Number(process.env.PORT) || 5000;

try {

    await app.listen({
        port: PORT,
        host: "0.0.0.0"
    });

} catch (error) {

    app.log.error(error);
    process.exit(1);
}
