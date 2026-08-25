import mongoose from "mongoose";

const workspaceInvitationSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },

        role: {
            type: String,
            enum: ["admin", "member", "viewer"],
            default: "member",
            required: true,
        },

        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        status: {
            type: String,
            enum: ["pending", "accepted", "rejected"],
            default: "pending",
        },

        expiresAt: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);


//prevent multiple invitation for  same email
// in  same workspace.
workspaceInvitationSchema.index(
    { workspace: 1, email: 1 },
    { unique: true }
);


export const WorkspaceInvitation = mongoose.model( "WorkspaceInvitation", workspaceInvitationSchema );