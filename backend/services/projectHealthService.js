import { ActivityLog } from "../models/activityLogModel.js";
import { Milestone } from "../models/milestoneModel.js";
import { Project } from "../models/projectModel.js";
import { Task } from "../models/taskModel.js";
import ApiError from "../errors/ApiError.js";
import { milestoneWithProgress } from "./milestoneProgress.js";
import { decorateTasksWithDependencyState } from "./taskDependencyService.js";
import {
    getProjectWorkload,
    getWorkspaceWorkload,
} from "./workloadService.js";
import {
    calculateActivityMetrics,
    calculateMilestoneHealthMetrics,
    calculateScheduleMetrics,
    calculateTaskHealthMetrics,
    calculateWorkloadHealthMetrics,
} from "./projectHealthMetrics.js";
import {
    PROJECT_HEALTH_RULE_VERSION,
    deriveOverallProjectHealth,
    evaluateProjectHealthRules,
} from "./projectHealthRules.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


export const buildProjectHealthScope = (workspaceId, projectId) => ({
    _id: projectId,
    workspace: workspaceId,
    isArchived: false,
});


const resolveLastActivity = ({ project, lastActivity }) => {
    if (lastActivity?.createdAt) {
        return {
            lastActivityAt: lastActivity.createdAt,
            activitySource: "activity_log",
        };
    }

    if (project.updatedAt) {
        return {
            lastActivityAt: project.updatedAt,
            activitySource: "project_updated_at",
        };
    }

    return {
        lastActivityAt: project.createdAt,
        activitySource: "project_created_at",
    };
};


export const buildProjectHealthEvaluation = ({
    project,
    tasks,
    milestones,
    projectWorkload,
    workspaceWorkload,
    lastActivity = null,
    evaluatedAt = new Date(),
}) => {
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

    const milestonesWithHealthData = milestones.map((milestone) => {
        const linkedTasks = tasksByMilestone.get(idOf(milestone)) || [];

        return {
            ...milestoneWithProgress(milestone, linkedTasks, evaluatedAt),
            tasks: linkedTasks,
        };
    });
    const lastActivityData = resolveLastActivity({ project, lastActivity });
    const metrics = {
        tasks: calculateTaskHealthMetrics(tasks, evaluatedAt),
        milestones: calculateMilestoneHealthMetrics(
            milestonesWithHealthData,
            evaluatedAt
        ),
        workload: calculateWorkloadHealthMetrics({
            projectWorkload,
            workspaceWorkload,
        }),
        schedule: calculateScheduleMetrics(project, evaluatedAt),
        activity: calculateActivityMetrics({
            ...lastActivityData,
            evaluatedAt,
        }),
    };
    const context = {
        project,
        tasks,
        milestones: milestonesWithHealthData,
        projectWorkload,
        workspaceWorkload,
        metrics,
        evaluatedAt,
    };
    const signals = evaluateProjectHealthRules(context);
    const atRiskMilestoneIds = new Set(
        signals
            .filter((signal) => signal.ruleId === "MILESTONE_AT_RISK")
            .map((signal) => signal.evidence.milestoneId)
    );

    metrics.milestones.atRiskMilestones = atRiskMilestoneIds.size;

    return {
        project: {
            _id: project._id,
            name: project.name,
            status: project.status,
        },
        evaluatedAt,
        ruleVersion: PROJECT_HEALTH_RULE_VERSION,
        overallStatus: deriveOverallProjectHealth(signals),
        signalSummary: {
            total: signals.length,
            warning: signals.filter((signal) => signal.severity === "warning").length,
            critical: signals.filter((signal) => signal.severity === "critical").length,
        },
        metrics,
        signals,
    };
};


export const getProjectHealth = async ({
    workspaceId,
    projectId,
    evaluatedAt = new Date(),
}) => {
    const project = await Project.findOne(
        buildProjectHealthScope(workspaceId, projectId)
    ).lean();

    if (!project) {
        throw new ApiError(404, "Project not found in this workspace.");
    }

    const [rawTasks, milestones, projectWorkload, workspaceWorkload, lastActivity] =
        await Promise.all([
            Task.find({
                project: projectId,
                isArchived: false,
            })
                .populate("assignedTo", "name email")
                .lean(),
            Milestone.find({
                project: projectId,
                isArchived: false,
            })
                .populate("owner", "name email")
                .lean(),
            getProjectWorkload(workspaceId, projectId),
            getWorkspaceWorkload(workspaceId),
            ActivityLog.findOne({
                workspace: workspaceId,
                project: projectId,
            })
                .sort({ createdAt: -1 })
                .select("action createdAt")
                .lean(),
        ]);
    const tasks = await decorateTasksWithDependencyState(rawTasks, projectId);

    return buildProjectHealthEvaluation({
        project,
        tasks,
        milestones,
        projectWorkload,
        workspaceWorkload,
        lastActivity,
        evaluatedAt,
    });
};
