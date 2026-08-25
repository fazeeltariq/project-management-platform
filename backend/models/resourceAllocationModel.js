import mongoose from "mongoose";


const resourceAllocationSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        resource: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SharedResource",
            required: true,
        },

        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
        },

        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            default: null,
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Allocation quantity must be a whole number.",
            },
        },

        startAt: {
            type: Date,
            required: true,
        },

        endAt: {
            type: Date,
            required: true,
            validate: {
                validator(value) {
                    return !this.startAt || value.getTime() > this.startAt.getTime();
                },
                message: "Allocation end time must be after its start time.",
            },
        },

        createdBy: {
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


resourceAllocationSchema.index({
    resource: 1,
    startAt: 1,
    endAt: 1,
    isArchived: 1,
});
resourceAllocationSchema.index({
    workspace: 1,
    project: 1,
    isArchived: 1,
});
resourceAllocationSchema.index({ task: 1, isArchived: 1 });


export const ResourceAllocation = mongoose.model(
    "ResourceAllocation",
    resourceAllocationSchema
);
