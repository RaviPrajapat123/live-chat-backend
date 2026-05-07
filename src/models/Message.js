import mongoose from "mongoose";

const reactionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },
        emoji: String
    },
    { _id: false }
);

const messageSchema = new mongoose.Schema({

    chatId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Chat"
    },

    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    text: String,

    image: String,

    seenBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],

    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Message",
        default: null
    },

    edited: {
        type: Boolean,
        default: false
    },

    editedAt: {
        type: Date,
        default: null
    },

    deleted: {
        type: Boolean,
        default: false
    },

    reactions: {
        type: [reactionSchema],
        default: []
    }

}, {
    timestamps: true
});

export default mongoose.model(
    "Message",
    messageSchema
);
