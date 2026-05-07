import authMiddleware from "../middleware/auth.middleware.js";

import {
    getMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    reactMessage
} from "../controllers/message.controller.js";

const messageRoutes = async (app) => {

    app.addHook("preHandler", authMiddleware);

    app.get(
        "/:chatId",
        getMessages
    );

    app.post(
        "/",
        sendMessage
    );

    app.patch(
        "/:id",
        editMessage
    );

    app.delete(
        "/:id",
        deleteMessage
    );

    app.post(
        "/:id/react",
        reactMessage
    );
};

export default messageRoutes;
