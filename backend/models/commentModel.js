import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
    {
        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            required: true,
        },

        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        content: {
            type: String,
            required: [true, "Comment content is required"],
            trim: true,
            maxlength: 2000,
        },

        replyTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Comment",
            default: null,
        },

        isEdited: {
            type: Boolean,
            default: false,
        },

        isDeleted: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);


commentSchema.index({
    task: 1,
    createdAt: 1,
});

commentSchema.index({
    replyTo: 1,
});


export const Comment = mongoose.model("Comment", commentSchema);