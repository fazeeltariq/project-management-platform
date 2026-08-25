import { ActivityLog } from "../models/activityLogModel.js";
import { Milestone } from "../models/milestoneModel.js";
import { OnboardingTemplate } from "../models/onboardingTemplateModel.js";
import { Project } from "../models/projectModel.js";
import { ResourceAllocation } from "../models/resourceAllocationModel.js";
import { SharedResource } from "../models/sharedResourceModel.js";
import { Task } from "../models/taskModel.js";
import { Workspace } from "../models/workSpaceModel.js";
import ApiError from "../errors/ApiError.js";
import { milestoneWithProgress } from "./milestoneProgress.js";
import {
    buildWorkspaceActiveTemplateScope,
    listWorkspaceOnboardingProcesses,
} from "./onboardingService.js";
import { buildProjectHealthEvaluation } from "./projectHealthService.js";
import { DAY_IN_MILLISECONDS } from "./projectHealthMetrics.js";
import { getWorkspaceResourceConflicts } from "./resourceAllocationService.js";
import { decorateTasksWithDependencyState } from "./taskDependencyService.js";
import {
    getProjectWorkload,
    getWorkspaceWorkload,
} from "./workloadService.js";
import {
    aggregateWorkspaceOperations,
    RESOURCE_CONFLICT_HORIZON_DAYS,
} from "./workspaceOperationsAggregation.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


export const buildOperationsWorkspaceScope = (workspaceId) => ({
    _id: workspaceId,
    isArchived: false,
});


export const buildOperationsProjectScope = (workspaceId) => ({
    workspace: workspaceId,
    isArchived: false,
});


export const buildOperationsAllocationScope = ({
    workspaceId,
    startAt,
    endAt,
}) => ({
    workspace: workspaceId,
    isArchived: false,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
});


const buildProjectOperationsContext = async ({
    workspaceId,
    project,
    workspaceWorkload,
    evaluatedAt,
}) => {
    const [rawTasks, milestones, projectWorkload, lastActivity] =
        await Promise.all([
            Task.find({
                project: project._id,
                isArchived: false,
            })
                .populate("assignedTo", "name email")
                .lean(),
            Milestone.find({
                project: project._id,
                isArchived: false,
            })
                .select("title dueDate status owner completedAt")
                .lean(),
            getProjectWorkload(workspaceId, project._id),
            ActivityLog.findOne({
                workspace: workspaceId,
                project: project._id,
            })
                .sort({ createdAt: -1 })
                .select("action createdAt")
                .lean(),
        ]);
    const tasks = await decorateTasksWithDependencyState(
        rawTasks,
        project._id
    );
    const tasksByMilestone = new Map();

    for (const task of tasks) {
        const milestoneId = idOf(task.milestone);

        if (!milestoneId) {
            continue;
        }

        const linkedTasks = tasksByMilestone.get(milestoneId) || [];
        linkedTasks.push(task);
        tasksByMilestone.set(milestoneId, linkedTasks);
    }

    const milestonesWithProgress = milestones.map((milestone) => {
        const linkedTasks = tasksByMilestone.get(idOf(milestone)) || [];

        return {
            ...milestoneWithProgress(milestone, linkedTasks, evaluatedAt),
            tasks: linkedTasks,
        };
    });
    const health = buildProjectHealthEvaluation({
        project,
        tasks,
        milestones,
        projectWorkload,
        workspaceWorkload,
        lastActivity,
        evaluatedAt,
    });

    return {
        project,
        tasks,
        milestones: milestonesWithProgress,
        health,
    };
};


export const getWorkspaceOperationsDashboard = async ({
    workspaceId,
    issueLimit = 10,
    evaluatedAt = new Date(),
}) => {
    const resourceWindowEnd = new Date(
        evaluatedAt.getTime() +
            RESOURCE_CONFLICT_HORIZON_DAYS * DAY_IN_MILLISECONDS
    );
    const workspace = await Workspace.findOne(
        buildOperationsWorkspaceScope(workspaceId)
    )
        .select("name")
        .lean();

    if (!workspace) {
        throw new ApiError(404, "Workspace not found.");
    }

    const [
        projects,
        workspaceWorkload,
        resources,
        allocationsInWindow,
        resourceConflictReport,
        activeOnboardingTemplate,
        onboardingProcesses,
    ] = await Promise.all([
        Project.find(buildOperationsProjectScope(workspaceId))
            .sort({ createdAt: 1 })
            .lean(),
        getWorkspaceWorkload(workspaceId),
        SharedResource.find({
            workspace: workspaceId,
            isArchived: false,
        })
            .select("name type capacity availabilityStatus")
            .sort({ name: 1 })
            .lean(),
        ResourceAllocation.countDocuments(buildOperationsAllocationScope({
            workspaceId,
            startAt: evaluatedAt,
            endAt: resourceWindowEnd,
        })),
        getWorkspaceResourceConflicts({
            workspaceId,
            startAt: evaluatedAt,
            endAt: resourceWindowEnd,
            evaluatedAt,
        }),
        OnboardingTemplate.findOne(
            buildWorkspaceActiveTemplateScope(workspaceId)
        )
            .select("name version")
            .lean(),
        listWorkspaceOnboardingProcesses({
            workspaceId,
            evaluatedAt,
        }),
    ]);
    const projectContexts = await Promise.all(projects.map((project) =>
        buildProjectOperationsContext({
            workspaceId,
            project,
            workspaceWorkload,
            evaluatedAt,
        })
    ));

    return aggregateWorkspaceOperations({
        workspace,
        projectContexts,
        workspaceWorkload,
        resources,
        allocationsInWindow,
        resourceConflictReport,
        activeOnboardingTemplate,
        onboardingProcesses,
        evaluatedAt,
        issueLimit,
    });
};
