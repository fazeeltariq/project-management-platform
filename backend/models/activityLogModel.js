import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
        },

        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            default: null,
        },

        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            default: null,
        },

        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        action: {
            type: String,
            required: true,
            enum: [
                "PROJECT_CREATED",
                "PROJECT_UPDATED",
                "MILESTONE_CREATED",
                "MILESTONE_UPDATED",
                "MILESTONE_STATUS_CHANGED",
                "MILESTONE_ARCHIVED",
                "TASK_CREATED",
                "TASK_UPDATED",
                "TASK_ASSIGNED",
                "TASK_STATUS_CHANGED",
                "TASK_MILESTONE_CHANGED",
                "TASK_DEPENDENCIES_UPDATED",
                "COMMENT_CREATED",
                "MEMBER_ADDED",
                "MEMBER_REMOVED",
                "ROLE_UPDATED",
                "MEMBER_CAPACITY_UPDATED",
                "RESOURCE_CREATED",
                "RESOURCE_UPDATED",
                "RESOURCE_ARCHIVED",
                "RESOURCE_ALLOCATION_CREATED",
                "RESOURCE_ALLOCATION_UPDATED",
                "RESOURCE_ALLOCATION_ARCHIVED",
                "ONBOARDING_TEMPLATE_CREATED",
                "ONBOARDING_TEMPLATE_UPDATED",
                "ONBOARDING_TEMPLATE_ARCHIVED",
                "ONBOARDING_PROCESS_STARTED",
                "ONBOARDING_SUPERVISOR_UPDATED",
                "ONBOARDING_STEP_STATUS_CHANGED",
                "ONBOARDING_PROCESS_COMPLETED",
                "ONBOARDING_PROCESS_REOPENED",
            ],
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    {
        timestamps: true,
    }
);

activityLogSchema.index({
    workspace: 1,
    createdAt: -1,
});

activityLogSchema.index({
    project: 1,
    createdAt: -1,
});

activityLogSchema.index({
    task: 1,
    createdAt: -1,
});

export const ActivityLog = mongoose.model(
    "ActivityLog",
    activityLogSchema
);
