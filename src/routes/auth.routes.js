import authMiddleware from "../middleware/auth.middleware.js";

import {
    register,
    login,
    me,
    listUsers,
    updateProfile
} from "../controllers/auth.controller.js";

const authRoutes = async (app) => {

    app.post(
        "/register",
        register
    );

    app.post(
        "/login",
        login
    );

    app.get(
        "/me",
        {
            preHandler: authMiddleware
        },
        me
    );

    app.patch(
        "/me",
        {
            preHandler: authMiddleware
        },
        updateProfile
    );

    app.get(
        "/users",
        {
            preHandler: authMiddleware
        },
        listUsers
    );
};

export default authRoutes;
