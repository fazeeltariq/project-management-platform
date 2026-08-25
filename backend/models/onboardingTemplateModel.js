import mongoose from "mongoose";


const onboardingTemplateStepSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, "Onboarding step title is required"],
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

    dueAfterDays: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "Relative deadline must be a whole number of days.",
        },
    },

    responsibleParty: {
        type: String,
        enum: ["member", "supervisor"],
        default: "member",
    },
});


const onboardingTemplateSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        name: {
            type: String,
            required: [true, "Onboarding template name is required"],
            trim: true,
            minlength: 2,
            maxlength: 100,
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        steps: {
            type: [onboardingTemplateStepSchema],
            required: true,
            validate: {
                validator: (steps) => steps.length > 0 && steps.length <= 50,
                message: "An onboarding template must contain 1 to 50 steps.",
            },
        },

        version: {
            type: Number,
            min: 1,
            default: 1,
            validate: {
                validator: Number.isInteger,
                message: "Template version must be a whole number.",
            },
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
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


onboardingTemplateSchema.index(
    { workspace: 1 },
    {
        unique: true,
        partialFilterExpression: { isArchived: false },
    }
);


export const OnboardingTemplate = mongoose.model(
    "OnboardingTemplate",
    onboardingTemplateSchema
);
