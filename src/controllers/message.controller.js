import Message from "../models/Message.js";
import Chat from "../models/Chat.js";
import cloudinary from "../config/cloudinary.js";

const populateMessage = (query) =>
    query
        .populate("sender", "-password")
        .populate({
            path: "replyTo",
            populate: { path: "sender", select: "-password" }
        });

const ensureMember = async (chatId, userId) => {

    const chat = await Chat.findById(chatId);

    if (!chat) {

        return { ok: false, code: 404, message: "Chat not found" };
    }

    const isMember = chat.members.some(
        (memberId) => memberId.toString() === userId.toString()
    );

    if (!isMember) {

        return { ok: false, code: 403, message: "Forbidden" };
    }

    return { ok: true, chat };
};

const broadcast = (chat, event, payload) => {

    if (!global.io || !chat) return;

    chat.members.forEach((memberId) => {

        global.io
            .to(memberId.toString())
            .emit(event, payload);
    });
};

export const getMessages = async (
    req,
    reply
) => {

    try {

        const { chatId } = req.params;

        const guard = await ensureMember(
            chatId,
            req.user.id
        );

        if (!guard.ok) {

            return reply.code(guard.code).send({
                message: guard.message
            });
        }

        const messages =
            await populateMessage(
                Message.find({ chatId })
                    .sort({ createdAt: 1 })
            );

        return reply.send(messages);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const sendMessage = async (
    req,
    reply
) => {

    try {

        const {
            chatId,
            text,
            image,
            replyTo
        } = req.body || {};

        if (!chatId) {

            return reply.code(400).send({
                message: "chatId is required"
            });
        }

        if (!text && !image) {

            return reply.code(400).send({
                message: "Message text or image is required"
            });
        }

        const guard = await ensureMember(
            chatId,
            req.user.id
        );

        if (!guard.ok) {

            return reply.code(guard.code).send({
                message: guard.message
            });
        }

        let imageUrl = "";

        if (image) {

            const uploaded = await cloudinary.uploader.upload(
                image,
                { folder: "live-chat" }
            );
            imageUrl = uploaded.secure_url;
        }

        const created = await Message.create({
            chatId,
            sender: req.user.id,
            text: text || "",
            image: imageUrl,
            replyTo: replyTo || null,
            seenBy: [req.user.id]
        });

        const message = await populateMessage(
            Message.findById(created._id)
        );

        await Chat.findByIdAndUpdate(chatId, {
            updatedAt: new Date()
        });

        broadcast(guard.chat, "receive_message", message);

        return reply.code(201).send(message);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const editMessage = async (
    req,
    reply
) => {

    try {

        const { id } = req.params;
        const { text } = req.body || {};

        if (!text || !text.trim()) {

            return reply.code(400).send({
                message: "Text is required"
            });
        }

        const message = await Message.findById(id);

        if (!message) {

            return reply.code(404).send({
                message: "Message not found"
            });
        }

        if (message.sender.toString() !== req.user.id.toString()) {

            return reply.code(403).send({
                message: "You can only edit your own messages"
            });
        }

        if (message.deleted) {

            return reply.code(400).send({
                message: "Cannot edit a deleted message"
            });
        }

        if (message.image) {

            return reply.code(400).send({
                message: "Image messages cannot be edited"
            });
        }

        message.text = text.trim();
        message.edited = true;
        message.editedAt = new Date();
        await message.save();

        const updated = await populateMessage(
            Message.findById(message._id)
        );

        const chat = await Chat.findById(message.chatId);
        broadcast(chat, "message_updated", updated);

        return reply.send(updated);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const deleteMessage = async (
    req,
    reply
) => {

    try {

        const { id } = req.params;

        const message = await Message.findById(id);

        if (!message) {

            return reply.code(404).send({
                message: "Message not found"
            });
        }

        if (message.sender.toString() !== req.user.id.toString()) {

            return reply.code(403).send({
                message: "You can only delete your own messages"
            });
        }

        message.deleted = true;
        message.text = "";
        message.image = "";
        message.reactions = [];
        await message.save();

        const updated = await populateMessage(
            Message.findById(message._id)
        );

        const chat = await Chat.findById(message.chatId);
        broadcast(chat, "message_updated", updated);

        return reply.send(updated);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};

export const reactMessage = async (
    req,
    reply
) => {

    try {

        const { id } = req.params;
        const { emoji } = req.body || {};

        if (!emoji) {

            return reply.code(400).send({
                message: "Emoji is required"
            });
        }

        const message = await Message.findById(id);

        if (!message) {

            return reply.code(404).send({
                message: "Message not found"
            });
        }

        if (message.deleted) {

            return reply.code(400).send({
                message: "Cannot react to a deleted message"
            });
        }

        const guard = await ensureMember(
            message.chatId,
            req.user.id
        );

        if (!guard.ok) {

            return reply.code(guard.code).send({
                message: guard.message
            });
        }

        const userId = req.user.id.toString();
        const existingIndex = message.reactions.findIndex(
            (r) =>
                r.user.toString() === userId &&
                r.emoji === emoji
        );

        if (existingIndex >= 0) {

            message.reactions.splice(existingIndex, 1);

        } else {

            message.reactions = message.reactions.filter(
                (r) => r.user.toString() !== userId
            );
            message.reactions.push({
                user: req.user.id,
                emoji
            });
        }

        await message.save();

        const updated = await populateMessage(
            Message.findById(message._id)
        );

        broadcast(guard.chat, "message_updated", updated);

        return reply.send(updated);

    } catch (error) {

        req.log.error(error);
        return reply.code(500).send({
            message: "Something went wrong"
        });
    }
};
