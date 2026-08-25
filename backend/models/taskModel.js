import mongoose from "mongoose";


const taskSchema = new mongoose.Schema(
    {
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
        },

        milestone: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Milestone",
            default: null,
        },

        dependsOn: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Task",
                },
            ],
            default: [],
        },

        title: {
            type: String,
            required: [true, "Task title is required"],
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

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        status: {
            type: String,
            enum: ["todo", "in_progress", "completed"],
            default: "todo",
        },

        priority: {
            type: String,
            enum: ["low", "medium", "high", "urgent"],
            default: "medium",
        },

        estimatedHours: {
            type: Number,
            min: 0,
            default: null,
        },

        dueDate: {
            type: Date,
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


taskSchema.index({ project: 1, status: 1, });

taskSchema.index({ project: 1, assignedTo: 1,  });

taskSchema.index({ assignedTo: 1, status: 1,  });

taskSchema.index({ milestone: 1, status: 1 });

taskSchema.index({ project: 1, dependsOn: 1 });



export const Task = mongoose.model("Task", taskSchema);
