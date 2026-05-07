import mongoose from "mongoose";

const chatSchema = new mongoose.Schema({

    members: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }],

    isGroup: {
        type: Boolean,
        default: false
    },

    groupName: String,

    groupImage: String,

    admin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }

}, {
    timestamps: true
});

export default mongoose.model(
    "Chat",
    chatSchema
);