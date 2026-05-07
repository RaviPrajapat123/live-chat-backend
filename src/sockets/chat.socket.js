import Message from "../models/Message.js";
import Chat from "../models/Chat.js";
import User from "../models/User.js";

const onlineUsers = new Map();

const emitOnlineUsers = (io) => {

    io.emit(
        "online_users",
        Array.from(onlineUsers.keys())
    );
};

const broadcastToMembers = (io, members, event, payload) => {

    members.forEach((memberId) => {

        io.to(memberId.toString()).emit(event, payload);
    });
};

const chatSocket = (io) => {

    io.on("connection", (socket) => {

        console.log("Socket connected:", socket.id);

        socket.on("join", async (userId) => {

            if (!userId) return;

            socket.data.userId = userId;
            socket.join(userId.toString());
            onlineUsers.set(userId, socket.id);

            try {
                await User.findByIdAndUpdate(userId, {
                    online: true
                });
            } catch (err) {
                console.error("online flag failed", err.message);
            }

            emitOnlineUsers(io);
        });

        socket.on("join_chat", (chatId) => {

            if (!chatId) return;
            socket.join(`chat:${chatId}`);
        });

        socket.on("leave_chat", (chatId) => {

            if (!chatId) return;
            socket.leave(`chat:${chatId}`);
        });

        socket.on(
            "send_message",
            async (data, ack) => {

                try {

                    const {
                        chatId,
                        sender,
                        text,
                        image,
                        replyTo
                    } = data || {};

                    if (!chatId || !sender) return;
                    if (!text && !image) return;

                    const chat = await Chat.findById(chatId);
                    if (!chat) return;

                    const created = await Message.create({
                        chatId,
                        sender,
                        text: text || "",
                        image: image || "",
                        replyTo: replyTo || null,
                        seenBy: [sender]
                    });

                    const message = await Message
                        .findById(created._id)
                        .populate("sender", "-password")
                        .populate({
                            path: "replyTo",
                            populate: {
                                path: "sender",
                                select: "-password"
                            }
                        })
                        .lean();

                    await Chat.findByIdAndUpdate(chatId, {
                        updatedAt: new Date()
                    });

                    broadcastToMembers(
                        io,
                        chat.members,
                        "receive_message",
                        message
                    );

                    if (typeof ack === "function") {
                        ack({ ok: true, message });
                    }

                } catch (error) {

                    console.error("send_message error:", error);
                    if (typeof ack === "function") {
                        ack({ ok: false, error: error.message });
                    }
                }
            }
        );

        socket.on(
            "typing",
            ({ chatId, user }) => {

                if (!chatId || !user) return;
                socket.to(`chat:${chatId}`).emit(
                    "typing",
                    { chatId, user }
                );
            }
        );

        socket.on(
            "stop_typing",
            ({ chatId, user }) => {

                if (!chatId) return;
                socket.to(`chat:${chatId}`).emit(
                    "stop_typing",
                    { chatId, user }
                );
            }
        );

        socket.on(
            "chat_seen",
            async ({ chatId, userId }) => {

                try {

                    if (!chatId || !userId) return;

                    await Message.updateMany(
                        {
                            chatId,
                            seenBy: { $ne: userId }
                        },
                        { $addToSet: { seenBy: userId } }
                    );

                    socket.to(`chat:${chatId}`).emit(
                        "chat_seen",
                        { chatId, userId }
                    );

                } catch (err) {

                    console.error("chat_seen error:", err);
                }
            }
        );

        socket.on("disconnect", async () => {

            const userId = socket.data?.userId;

            if (userId) {

                onlineUsers.delete(userId);

                try {
                    await User.findByIdAndUpdate(userId, {
                        online: false
                    });
                } catch (err) {
                    console.error("offline flag failed", err.message);
                }

                emitOnlineUsers(io);
            }

            console.log("Socket disconnected:", socket.id);
        });
    });
};

export default chatSocket;
