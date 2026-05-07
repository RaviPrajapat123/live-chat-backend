import Chat from "../models/Chat.js";
import Message from "../models/Message.js";

const populateChat = (query) =>
    query
        .populate("members", "-password")
        .populate("admin", "-password");

const attachLastMessage = async (chats) => {

    return Promise.all(
        chats.map(async (chat) => {

            const lastMessage = await Message
                .findOne({ chatId: chat._id })
                .sort({ createdAt: -1 })
                .populate("sender", "-password")
                .lean();

            return {
                ...chat,
                lastMessage
            };
        })
    );
};

export const createChat = async (
    req,
    reply
) => {

    try {

        const {
            receiverId
        } = req.body || {};

        if (!receiverId) {

            return reply.code(400).send({
                message: "receiverId is required"
            });
        }

        if (receiverId === req.user.id) {

            return reply.code(400).send({
                message: "Cannot create chat with yourself"
            });
        }

        const existing = await populateChat(
            Chat.findOne({
                isGroup: false,
                members: {
                    $all: [req.user.id, receiverId],
                    $size: 2
                }
            })
        );

        if (existing) {

            return reply.send(existing);
        }

        const created = await Chat.create({
            members: [
                req.user.id,
                receiverId
            ]
        });

        const chat = await populateChat(Chat.findById(created._id));

        if (global.io) {

            [req.user.id, receiverId].forEach((memberId) => {

                global.io
                    .to(memberId.toString())
                    .emit("chat_created", chat);
            });
        }

        return reply.code(201).send(chat);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const createGroup = async (
    req,
    reply
) => {

    try {

        const {
            name,
            members,
            groupImage
        } = req.body || {};

        if (!name || !Array.isArray(members) || members.length < 2) {

            return reply.code(400).send({
                message: "Group name and at least 2 other members are required"
            });
        }

        const uniqueMembers = Array.from(
            new Set([req.user.id, ...members.filter(Boolean)])
        );

        const created = await Chat.create({
            members: uniqueMembers,
            isGroup: true,
            groupName: name.trim(),
            groupImage: groupImage || "",
            admin: req.user.id
        });

        const chat = await populateChat(Chat.findById(created._id));

        if (global.io) {

            uniqueMembers.forEach((memberId) => {

                global.io
                    .to(memberId.toString())
                    .emit("chat_created", chat);
            });
        }

        return reply.code(201).send(chat);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const listChats = async (
    req,
    reply
) => {

    try {

        const chats = await populateChat(
            Chat.find({ members: req.user.id })
                .sort({ updatedAt: -1 })
        ).lean();

        const enriched = await attachLastMessage(chats);

        return reply.send(enriched);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const getChat = async (
    req,
    reply
) => {

    try {

        const { id } = req.params;

        const chat = await populateChat(Chat.findById(id));

        if (!chat) {

            return reply.code(404).send({
                message: "Chat not found"
            });
        }

        const isMember = chat.members.some(
            (m) => m._id.toString() === req.user.id.toString()
        );

        if (!isMember) {

            return reply.code(403).send({
                message: "Forbidden"
            });
        }

        return reply.send(chat);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};
