import { ActivityLog } from "../models/activityLogModel.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import ApiError from "../errors/ApiError.js";


export const getWorkspaceActivity = asyncHandler(async (req, res) => {
    const { workspaceId } = req.params;

    const activities = await ActivityLog.find({
        workspace: workspaceId,
    })
        .populate("actor", "name email")
        .populate("project", "name")
        .populate("task", "title")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        activities,
    });
});


export const getProjectActivity = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = req.params;

    const activities = await ActivityLog.find({
        workspace: workspaceId,
        project: projectId,
    })
        .populate("actor", "name email")
        .populate("project", "name")
        .populate("task", "title")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        activities,
    });
});


export const getTaskActivity = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, taskId } = req.params;

    const activities = await ActivityLog.find({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
    })
        .populate("actor", "name email")
        .populate("project", "name")
        .populate("task", "title")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        activities,
    });
});