import { Milestone } from "../models/milestoneModel.js";
import { Project } from "../models/projectModel.js";
import { ProjectMember } from "../models/projectMemberModel.js";
import { Task } from "../models/taskModel.js";

import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import logActivity from "../utils/logActivity.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import { milestoneWithProgress } from "../services/milestoneProgress.js";
import { validateMilestoneStatusTransition } from "../services/milestoneWorkflow.js";
import { decorateTasksWithDependencyState } from "../services/taskDependencyService.js";

import {
    createMilestoneSchema,
    updateMilestoneSchema,
    updateMilestoneStatusSchema,
    workspaceProjectParamsSchema,
    workspaceProjectMilestoneParamsSchema,
} from "../validations/milestoneValidation.js";


const findActiveProjectInWorkspace = async (workspaceId, projectId) => {
    const project = await Project.findOne({
        _id: projectId,
        workspace: workspaceId,
        isArchived: false,
    });

    if (!project) {
        throw new ApiError(404, "Project not found in this workspace.");
    }

    return project;
};


const findActiveMilestoneInProject = async (projectId, milestoneId) => {
    const milestone = await Milestone.findOne({
        _id: milestoneId,
        project: projectId,
        isArchived: false,
    });

    if (!milestone) {
        throw new ApiError(404, "Milestone not found in this project.");
    }

    return milestone;
};


const validateMilestoneOwner = async (projectId, owner) => {
    if (owner === undefined || owner === null) {
        return;
    }

    const projectMember = await ProjectMember.findOne({
        project: projectId,
        user: owner,
    });

    if (!projectMember) {
        throw new ApiError(400, "Milestone owner must be a member of this project.");
    }
};


const getActiveMilestoneTasks = (milestoneId) => Task.find({
    milestone: milestoneId,
    isArchived: false,
});


export const createMilestone = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const safeInput = createMilestoneSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, projectId } = safeParams.data;
    const { title, description, dueDate, owner } = safeInput.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);
    await validateMilestoneOwner(projectId, owner);

    const milestone = await Milestone.create({
        project: projectId,
        title,
        description,
        dueDate,
        owner: owner || null,
        createdBy: req.user._id,
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MILESTONE_CREATED",
        metadata: {
            milestoneId: milestone._id,
            milestoneTitle: milestone.title,
        },
    });

    res.status(201).json({
        success: true,
        message: "Milestone created successfully.",
        milestone: milestoneWithProgress(milestone),
    });
});


export const getMilestones = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId } = safeParams.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const milestones = await Milestone.find({
        project: projectId,
        isArchived: false,
    })
        .populate("owner", "name email")
        .populate("createdBy", "name email")
        .populate("completedBy", "name email")
        .sort({ dueDate: 1, createdAt: 1 });

    const milestoneIds = milestones.map((milestone) => milestone._id);
    const tasks = milestoneIds.length === 0
        ? []
        : await Task.find({
            milestone: { $in: milestoneIds },
            isArchived: false,
        }).select("milestone status");

    const tasksByMilestone = new Map();

    for (const task of tasks) {
        const milestoneId = task.milestone.toString();
        const milestoneTasks = tasksByMilestone.get(milestoneId) || [];

        milestoneTasks.push(task);
        tasksByMilestone.set(milestoneId, milestoneTasks);
    }

    const milestonesWithProgress = milestones.map((milestone) =>
        milestoneWithProgress(
            milestone,
            tasksByMilestone.get(milestone._id.toString()) || []
        )
    );

    res.status(200).json({
        success: true,
        milestones: milestonesWithProgress,
    });
});


export const getMilestoneById = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectMilestoneParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId, milestoneId } = safeParams.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const milestone = await findActiveMilestoneInProject(projectId, milestoneId);

    await milestone.populate([
        { path: "owner", select: "name email" },
        { path: "createdBy", select: "name email" },
        { path: "completedBy", select: "name email" },
    ]);

    const tasks = await getActiveMilestoneTasks(milestoneId)
        .populate("createdBy", "name email")
        .populate("assignedTo", "name email")
        .sort({ createdAt: 1 });

    const tasksWithDependencyState = await decorateTasksWithDependencyState(
        tasks,
        projectId
    );

    res.status(200).json({
        success: true,
        milestone: {
            ...milestoneWithProgress(milestone, tasks),
            tasks: tasksWithDependencyState,
        },
    });
});


export const updateMilestone = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectMilestoneParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const safeInput = updateMilestoneSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, projectId, milestoneId } = safeParams.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);
    await validateMilestoneOwner(projectId, safeInput.data.owner);

    const milestone = await findActiveMilestoneInProject(projectId, milestoneId);

    Object.assign(milestone, safeInput.data);
    await milestone.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MILESTONE_UPDATED",
        metadata: {
            milestoneId: milestone._id,
            updatedFields: Object.keys(safeInput.data),
        },
    });

    const tasks = await getActiveMilestoneTasks(milestoneId).select("status");

    res.status(200).json({
        success: true,
        message: "Milestone updated successfully.",
        milestone: milestoneWithProgress(milestone, tasks),
    });
});


export const updateMilestoneStatus = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectMilestoneParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const safeInput = updateMilestoneStatusSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, projectId, milestoneId } = safeParams.data;
    const { status } = safeInput.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const milestone = await findActiveMilestoneInProject(projectId, milestoneId);
    const tasks = await getActiveMilestoneTasks(milestoneId);

    const transition = validateMilestoneStatusTransition({
        currentStatus: milestone.status,
        nextStatus: status,
        tasks,
    });

    if (!transition.changed) {
        return res.status(200).json({
            success: true,
            message: "Milestone status is already up to date.",
            milestone: milestoneWithProgress(milestone, tasks),
        });
    }

    if (status === "completed") {
        milestone.completedAt = new Date();
        milestone.completedBy = req.user._id;
    } else if (transition.reopening) {
        milestone.completedAt = null;
        milestone.completedBy = null;
    }

    const previousStatus = milestone.status;

    milestone.status = status;
    await milestone.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MILESTONE_STATUS_CHANGED",
        metadata: {
            milestoneId: milestone._id,
            previousStatus,
            newStatus: status,
        },
    });

    res.status(200).json({
        success: true,
        message: status === "in_progress" && previousStatus === "completed"
            ? "Milestone reopened successfully."
            : "Milestone status updated successfully.",
        milestone: milestoneWithProgress(milestone, tasks),
    });
});


export const archiveMilestone = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectMilestoneParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId, milestoneId } = safeParams.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const milestone = await findActiveMilestoneInProject(projectId, milestoneId);

    milestone.isArchived = true;
    await milestone.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MILESTONE_ARCHIVED",
        metadata: {
            milestoneId: milestone._id,
            milestoneTitle: milestone.title,
        },
    });

    res.status(200).json({
        success: true,
        message: "Milestone archived successfully.",
    });
});
