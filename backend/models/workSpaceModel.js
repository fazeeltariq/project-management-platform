import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Workspace name is required"],
            trim: true,
            minlength: 2,
            maxlength: 80,
        },

        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: "",
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        isArchived: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);


workspaceSchema.index({ owner: 1 });
workspaceSchema.index({ createdBy: 1 });



export const Workspace = mongoose.model("Workspace", workspaceSchema );
