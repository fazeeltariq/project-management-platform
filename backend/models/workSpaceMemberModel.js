import mongoose from "mongoose";



const workspaceMemberSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        role: {
            type: String,
            enum: ["owner", "admin", "member", "viewer"],
            default: "member",
            required: true,
        },

        weeklyCapacityHours: {
            type: Number,
            min: 0,
            max: 168,
            default: null,
        },

        joinedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);


/*
One user can only have ONE membership
inside the same workspace.
*/

workspaceMemberSchema.index(
    {
        workspace: 1,
        user: 1,
    },
    {
        unique: true,
    }
);

export const WorkspaceMember = mongoose.model("WorkspaceMember", workspaceMemberSchema );
