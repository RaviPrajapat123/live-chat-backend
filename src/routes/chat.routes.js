import authMiddleware from "../middleware/auth.middleware.js";

import {
    createChat,
    createGroup,
    listChats,
    getChat
} from "../controllers/chat.controller.js";

const chatRoutes = async (app) => {

    app.addHook("preHandler", authMiddleware);

    app.post(
        "/create",
        createChat
    );

    app.post(
        "/group",
        createGroup
    );

    app.get(
        "/",
        listChats
    );

    app.get(
        "/:id",
        getChat
    );
};

export default chatRoutes;
