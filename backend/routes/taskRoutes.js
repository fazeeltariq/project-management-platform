import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
    createTask,
    updateTask,
    deleteTask,
    getTaskById,
    getTasks,
    assignTask,
    updateStatus,
    replaceTaskDependencies,
} from "../controllers/taskController.js";

import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

export const TASK_DEPENDENCY_WRITE_ROLES = ["owner", "admin", "member"];


router.post(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    createTask
);


router.patch(
    "/:workspaceId/:projectId/:taskId/dependencies",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole(...TASK_DEPENDENCY_WRITE_ROLES),
    requireProjectMember,
    replaceTaskDependencies
);


router.patch(
    "/:workspaceId/:projectId/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    updateTask
);


router.delete(
    "/:workspaceId/:projectId/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin"),
    deleteTask
);


router.get(
    "/:workspaceId/:projectId/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getTaskById
);


router.get(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getTasks
);


router.patch(
    "/:workspaceId/:projectId/:taskId/assign",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    assignTask
);


router.patch (
    "/:workspaceId/:projectId/:taskId/status", 
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    updateStatus
);


export default router;
