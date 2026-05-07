const generateToken = (app, userId) => {

    return app.jwt.sign({
        id: userId
    });

};

export default generateToken;