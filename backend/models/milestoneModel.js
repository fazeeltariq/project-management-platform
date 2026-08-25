import mongoose from "mongoose";


const milestoneSchema = new mongoose.Schema(
    {
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
        },

        title: {
            type: String,
            required: [true, "Milestone title is required"],
            trim: true,
            minlength: 2,
            maxlength: 150,
        },

        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: "",
        },

        dueDate: {
            type: Date,
            required: [true, "Milestone due date is required"],
        },

        status: {
            type: String,
            enum: ["planned", "in_progress", "completed"],
            default: "planned",
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        completedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        completedAt: {
            type: Date,
            default: null,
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


milestoneSchema.index({ project: 1, dueDate: 1 });
milestoneSchema.index({ project: 1, status: 1 });


export const Milestone = mongoose.model("Milestone", milestoneSchema);
