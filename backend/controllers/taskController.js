import mongoose from "mongoose";

import { Project } from "../models/projectModel.js";
import { ProjectMember } from "../models/projectMemberModel.js";
import { Task } from "../models/taskModel.js";
import { Milestone } from "../models/milestoneModel.js";


import { asyncHandler } from "../utils/asyncHandler.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import logActivity from "../utils/logActivity.js";
import ApiError from "../errors/ApiError.js";

import {
    createTaskSchema,
    replaceTaskDependenciesSchema,
    updateTaskSchema,
} from "../validations/taskValidation.js";
import {
    assertCompletedTaskCanUseDependencies,
    assertTaskCanBeCompleted,
    assertTaskCanBeReopened,
    buildActiveProjectScope,
    decorateTasksWithDependencyState,
    getCompletedDependents,
    validateTaskDependencies,
} from "../services/taskDependencyService.js";


const findActiveProjectInWorkspace = async (workspaceId, projectId) => {
    const project = await Project.findOne(
        buildActiveProjectScope(workspaceId, projectId)
    );

    if (!project) {
        throw new ApiError(404, "Project not found in this workspace.");
    }

    return project;
};


const validateMilestoneForProject = async (projectId, milestoneId) => {
    if (milestoneId === undefined || milestoneId === null) {
        return null;
    }

    const milestone = await Milestone.findOne({
        _id: milestoneId,
        project: projectId,
        isArchived: false,
    });

    if (!milestone) {
        throw new ApiError(400, "Milestone does not belong to this project or is archived.");
    }

    if (milestone.status === "completed") {
        throw new ApiError(409, "Reopen the completed milestone before linking tasks to it.");
    }

    return milestone;
};


export const createTask = asyncHandler(async (req, res) => {
    const safeInput = createTaskSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const {
        title,
        description,
        priority,
        dueDate,
        milestone,
        dependsOn = [],
        estimatedHours,
    } = safeInput.data;

    const { workspaceId, projectId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);
    await validateMilestoneForProject(projectId, milestone);
    const dependencies = await validateTaskDependencies({
        projectId,
        dependencyIds: dependsOn,
    });
    const normalizedDependencies = dependencies.map(
        (dependency) => dependency._id.toString()
    );

    const task = await Task.create({
        project: projectId,
        title,
        description,
        priority,
        dueDate,
        milestone: milestone || null,
        dependsOn: normalizedDependencies,
        estimatedHours: estimatedHours ?? null,
        createdBy: req.user._id,
        status: "todo",
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: task._id,
        actor: req.user._id,
        action: "TASK_CREATED",
        metadata: {
            taskTitle: task.title,
            milestone: task.milestone,
            dependsOn: task.dependsOn,
            estimatedHours: task.estimatedHours,
        },
    });

    if (task.milestone) {
        await logActivity({
            workspace: workspaceId,
            project: projectId,
            task: task._id,
            actor: req.user._id,
            action: "TASK_MILESTONE_CHANGED",
            metadata: {
                previousMilestone: null,
                newMilestone: task.milestone,
            },
        });
    }

    if (task.dependsOn.length > 0) {
        await logActivity({
            workspace: workspaceId,
            project: projectId,
            task: task._id,
            actor: req.user._id,
            action: "TASK_DEPENDENCIES_UPDATED",
            metadata: {
                previousDependencies: [],
                newDependencies: task.dependsOn,
                addedDependencies: task.dependsOn,
                removedDependencies: [],
            },
        });
    }

    const [taskWithDependencyState] = await decorateTasksWithDependencyState(
        [task],
        projectId
    );

    res.status(201).json({
        success: true,
        message: "Task created successfully.",
        task: taskWithDependencyState,
    });
});


export const updateTask = asyncHandler(async (req, res) => {
    const safeInput = updateTaskSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, projectId, taskId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
    });

    if (!task) {
        throw new ApiError(404, "Task does not exist.");
    }

    const milestoneWasProvided = Object.prototype.hasOwnProperty.call(
        safeInput.data,
        "milestone"
    );
    const previousMilestone = task.milestone;
    const requestedMilestone = safeInput.data.milestone;
    const milestoneChanged = milestoneWasProvided &&
        (previousMilestone?.toString() || null) !== (requestedMilestone || null);

    if (milestoneChanged) {
        await validateMilestoneForProject(projectId, requestedMilestone);

        if (previousMilestone) {
            const currentMilestone = await Milestone.findOne({
                _id: previousMilestone,
                project: projectId,
                isArchived: false,
            });

            if (currentMilestone?.status === "completed") {
                throw new ApiError(
                    409,
                    "Reopen the completed milestone before moving or unlinking its tasks."
                );
            }
        }
    }

    Object.assign(task, safeInput.data);

    const updatedTask = await task.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
        actor: req.user._id,
        action: "TASK_UPDATED",
        metadata: {
            updatedFields: Object.keys(safeInput.data),
        },
    });

    if (milestoneChanged) {
        await logActivity({
            workspace: workspaceId,
            project: projectId,
            task: taskId,
            actor: req.user._id,
            action: "TASK_MILESTONE_CHANGED",
            metadata: {
                previousMilestone,
                newMilestone: task.milestone,
            },
        });
    }

    const [taskWithDependencyState] = await decorateTasksWithDependencyState(
        [updatedTask],
        projectId
    );

    res.status(200).json({
        success: true,
        message: "Task updated successfully.",
        task: taskWithDependencyState,
    });
});


export const replaceTaskDependencies = asyncHandler(async (req, res) => {
    const safeInput = replaceTaskDependenciesSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, projectId, taskId } = req.params;
    const { dependsOn } = safeInput.data;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    });

    if (!task) {
        throw new ApiError(404, "Task does not exist in this project.");
    }

    const dependencies = await validateTaskDependencies({
        projectId,
        taskId,
        dependencyIds: dependsOn,
    });

    assertCompletedTaskCanUseDependencies(task.status, dependencies);

    const normalizedDependencies = dependencies.map(
        (dependency) => dependency._id.toString()
    );

    const previousDependencies = (task.dependsOn || []).map(
        (dependencyId) => dependencyId.toString()
    );
    const previousDependencySet = new Set(previousDependencies);
    const nextDependencySet = new Set(normalizedDependencies);
    const addedDependencies = normalizedDependencies.filter(
        (dependencyId) => !previousDependencySet.has(dependencyId)
    );
    const removedDependencies = previousDependencies.filter(
        (dependencyId) => !nextDependencySet.has(dependencyId)
    );

    task.dependsOn = normalizedDependencies;
    await task.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
        actor: req.user._id,
        action: "TASK_DEPENDENCIES_UPDATED",
        metadata: {
            previousDependencies,
            newDependencies: normalizedDependencies,
            addedDependencies,
            removedDependencies,
        },
    });

    const [taskWithDependencyState] = await decorateTasksWithDependencyState(
        [task],
        projectId
    );

    res.status(200).json({
        success: true,
        message: "Task dependencies updated successfully.",
        task: taskWithDependencyState,
    });
});


export const deleteTask = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, taskId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
    });

    if (!task) {
        throw new ApiError(404, "Task does not exist.");
    }

    task.isArchived = true;

    await task.save();

    res.status(200).json({
        success: true,
        message: "Task deleted successfully.",
    });
});


export const getTaskById = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, taskId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    })
        .populate("createdBy", "name email")
        .populate("assignedTo", "name email")
        .populate("milestone", "title dueDate status isArchived");

    if (!task) {
        throw new ApiError(404, "Task not found.");
    }

    const [taskWithDependencyState] = await decorateTasksWithDependencyState(
        [task],
        projectId
    );

    res.status(200).json({
        success: true,
        task: taskWithDependencyState,
    });
});


export const getTasks = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const tasks = await Task.find({
        project: projectId,
        isArchived: false,
    })
        .populate("createdBy", "name email")
        .populate("assignedTo", "name email")
        .populate("milestone", "title dueDate status isArchived")
        .sort({ createdAt: -1 });

    const tasksWithDependencyState = await decorateTasksWithDependencyState(
        tasks,
        projectId
    );

    res.status(200).json({
        success: true,
        tasks: tasksWithDependencyState,
    });
});


export const assignTask = asyncHandler(async (req, res) => {
    const { projectMemberId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(projectMemberId)) {
        throw new ApiError(400, "Invalid project member ID.");
    }

    const { workspaceId, projectId, taskId } = req.params;

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const projectMember = await ProjectMember.findOne({
        _id: projectMemberId,
        project: projectId,
    });

    if (!projectMember) {
        throw new ApiError( 404, "User does not belong to this project." );
    }

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    });

    if (!task) {
        throw new ApiError(404, "Task does not exist.");
    }

    // Normal member can only assign the task to themselves
    if (req.workspaceMembership.role === "member") {

        if (projectMember.user.toString() !== req.user._id.toString() ) {

            throw new ApiError( 403, "Members can only assign tasks to themselves." );
        }

        task.assignedTo = req.user._id;
    } 
    else {
        task.assignedTo = projectMember.user;
    }

    await task.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
        actor: req.user._id,
        action: "TASK_ASSIGNED",
        metadata: {
            assignedTo: task.assignedTo,
            projectMemberId,
        },
    });

    res.status(200).json({
        success: true,
        message: "Task assigned successfully.",
        task,
    });
});


export const updateStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;
    const { workspaceId, projectId, taskId } = req.params;

    const allowedStatuses = [ "todo", "in_progress", "completed" ];

    if (!allowedStatuses.includes(status)) {
        throw new ApiError(400, "Invalid task status.");
    }

    await findActiveProjectInWorkspace(workspaceId, projectId);

    const task = await Task.findOne({
        _id: taskId, project: projectId, isArchived: false,
    });

    if (!task) {
        throw new ApiError( 404, "Task does not exist in this project." );
    }

    if (req.workspaceMembership.role === "member") {
        if (!task.assignedTo) {
            throw new ApiError( 403, "This task is not assigned to you." );
        }

        if ( task.assignedTo.toString() !== req.user._id.toString() ) {
            throw new ApiError( 403, "Members can only change the status of their own assigned tasks." );
        }
    }

    if (task.milestone && task.status === "completed" && status !== "completed") {
        const milestone = await Milestone.findOne({
            _id: task.milestone,
            project: projectId,
            isArchived: false,
        });

        if (milestone?.status === "completed") {
            throw new ApiError(
                409,
                "Reopen the milestone before reopening one of its completed tasks."
            );
        }
    }

    if (status === "completed") {
        const [dependencyState] = await decorateTasksWithDependencyState(
            [task],
            projectId
        );

        assertTaskCanBeCompleted(dependencyState);
    }

    if (task.status === "completed" && status !== "completed") {
        const completedDependents = await getCompletedDependents(projectId, taskId);

        assertTaskCanBeReopened(completedDependents);
    }

    const previousStatus = task.status;

    task.status = status;

    if (status === "completed") {
        task.completedAt = new Date();
    } else {
        task.completedAt = null;
    }

    await task.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
        actor: req.user._id,
        action: "TASK_STATUS_CHANGED",
        metadata: {
            previousStatus,
            newStatus: status,
        },
    });

    const [taskWithDependencyState] = await decorateTasksWithDependencyState(
        [task],
        projectId
    );

    res.status(200).json({
        success: true,
        message: "Task status updated successfully.",
        task: taskWithDependencyState,
    });
});
