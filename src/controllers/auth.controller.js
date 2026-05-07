import bcrypt from "bcryptjs";

import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";

import generateToken from "../utils/generateToken.js";

const sanitizeUser = (user) => {

    const obj = user.toObject ? user.toObject() : user;
    delete obj.password;
    return obj;
};

export const register = async (
    req,
    reply
) => {

    try {

        const {
            name,
            email,
            password
        } = req.body || {};

        if (!name || !email || !password) {

            return reply.code(400).send({
                message: "Name, email and password are required"
            });
        }

        const existingUser =
            await User.findOne({ email });

        if (existingUser) {

            return reply.code(409).send({
                message: "Email already exists"
            });
        }

        const hashedPassword =
            await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        const token = generateToken(
            req.server,
            user._id
        );

        const safeUser = sanitizeUser(user);

        if (global.io) {

            global.io.emit("user_registered", safeUser);
        }

        return reply.code(201).send({
            user: safeUser,
            token
        });

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const login = async (
    req,
    reply
) => {

    try {

        const {
            email,
            password
        } = req.body || {};

        if (!email || !password) {

            return reply.code(400).send({
                message: "Email and password are required"
            });
        }

        const user =
            await User.findOne({ email });

        if (!user) {

            return reply.code(401).send({
                message: "Invalid credentials"
            });
        }

        const isMatch =
            await bcrypt.compare(
                password,
                user.password
            );

        if (!isMatch) {

            return reply.code(401).send({
                message: "Invalid credentials"
            });
        }

        const token = generateToken(
            req.server,
            user._id
        );

        return reply.send({
            user: sanitizeUser(user),
            token
        });

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const me = async (
    req,
    reply
) => {

    try {

        const user = await User.findById(
            req.user.id
        ).select("-password");

        if (!user) {

            return reply.code(404).send({
                message: "User not found"
            });
        }

        return reply.send({ user });

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const listUsers = async (
    req,
    reply
) => {

    try {

        const { search } = req.query || {};

        const filter = {
            _id: { $ne: req.user.id }
        };

        if (search) {

            const regex = new RegExp(search, "i");
            filter.$or = [
                { name: regex },
                { email: regex }
            ];
        }

        const users = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 });

        return reply.send(users);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const updateProfile = async (
    req,
    reply
) => {

    try {

        const {
            name,
            avatar,
            currentPassword,
            newPassword
        } = req.body || {};

        const user = await User.findById(req.user.id);

        if (!user) {

            return reply.code(404).send({
                message: "User not found"
            });
        }

        if (typeof name === "string" && name.trim()) {
            user.name = name.trim();
        }

        if (typeof avatar === "string" && avatar.length > 0) {

            if (avatar.startsWith("data:image/")) {

                const uploaded = await cloudinary.uploader.upload(
                    avatar,
                    {
                        folder: "live-chat/avatars",
                        transformation: [
                            { width: 256, height: 256, crop: "fill" }
                        ]
                    }
                );
                user.avatar = uploaded.secure_url;

            } else {

                user.avatar = avatar;
            }
        }

        if (newPassword) {

            if (!currentPassword) {

                return reply.code(400).send({
                    message: "Current password is required"
                });
            }

            const isMatch = await bcrypt.compare(
                currentPassword,
                user.password
            );

            if (!isMatch) {

                return reply.code(401).send({
                    message: "Current password is incorrect"
                });
            }

            if (newPassword.length < 6) {

                return reply.code(400).send({
                    message: "New password must be at least 6 characters"
                });
            }

            user.password = await bcrypt.hash(newPassword, 10);
        }

        await user.save();

        const safeUser = sanitizeUser(user);

        if (global.io) {

            global.io.emit("user_updated", safeUser);
        }

        return reply.send({ user: safeUser });

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};
