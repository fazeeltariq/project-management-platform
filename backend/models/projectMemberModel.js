import mongoose from "mongoose";


const projectMemberSchema = new mongoose.Schema(
    {
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        addedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// Same user cannot be added twice to the same project
projectMemberSchema.index(
    { project: 1, user: 1 },
    { unique: true }
);


export const ProjectMember = mongoose.model("ProjectMember", projectMemberSchema );
