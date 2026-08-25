import mongoose from "mongoose";


const onboardingProcessStepSchema = new mongoose.Schema({
    templateStepId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },

    position: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "Step position must be a whole number.",
        },
    },

    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150,
    },

    description: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: "",
    },

    dueAfterDays: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "Relative deadline must be a whole number of days.",
        },
    },

    dueAt: {
        type: Date,
        required: true,
    },

    responsibleParty: {
        type: String,
        enum: ["member", "supervisor"],
        required: true,
    },

    completedAt: {
        type: Date,
        default: null,
    },

    completedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
});


const onboardingProcessSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        membership: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WorkspaceMember",
            required: true,
        },

        member: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        template: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OnboardingTemplate",
            required: true,
        },

        templateVersion: {
            type: Number,
            required: true,
            min: 1,
        },

        templateName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },

        supervisor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        startedAt: {
            type: Date,
            required: true,
        },

        completedAt: {
            type: Date,
            default: null,
        },

        steps: {
            type: [onboardingProcessStepSchema],
            required: true,
            validate: {
                validator: (steps) => steps.length > 0,
                message: "An onboarding process must contain at least one step.",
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


onboardingProcessSchema.index({ membership: 1 }, { unique: true });
onboardingProcessSchema.index({ workspace: 1, member: 1, isArchived: 1 });
onboardingProcessSchema.index({ workspace: 1, supervisor: 1, isArchived: 1 });
onboardingProcessSchema.index({ workspace: 1, completedAt: 1, isArchived: 1 });
onboardingProcessSchema.index({ workspace: 1, "steps.dueAt": 1 });


export const OnboardingProcess = mongoose.model(
    "OnboardingProcess",
    onboardingProcessSchema
);
