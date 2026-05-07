const authMiddleware = async (
    req,
    reply
) => {

    try {

        await req.jwtVerify();

    } catch (error) {

        reply.code(401).send({
            message: "Unauthorized"
        });

    }
};

export default authMiddleware;