import mongoose from "mongoose";


const sharedResourceSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        name: {
            type: String,
            required: [true, "Resource name is required"],
            trim: true,
            minlength: 2,
            maxlength: 100,
        },

        type: {
            type: String,
            required: true,
            enum: [
                "equipment",
                "software_license",
                "room",
                "server",
                "device",
                "other",
            ],
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        capacity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Resource capacity must be a whole number.",
            },
            default: 1,
        },

        availabilityStatus: {
            type: String,
            enum: ["available", "maintenance", "unavailable"],
            default: "available",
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


sharedResourceSchema.index({ workspace: 1, isArchived: 1, type: 1 });
sharedResourceSchema.index({ workspace: 1, availabilityStatus: 1 });


export const SharedResource = mongoose.model(
    "SharedResource",
    sharedResourceSchema
);
