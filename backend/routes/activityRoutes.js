import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";

import {
    getWorkspaceActivity,
    getProjectActivity,
    getTaskActivity,
} from "../controllers/activityController.js";

const router = express.Router();


// Workspace activity
router.get(
    "/workspace/:workspaceId",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    getWorkspaceActivity
);


// Project activity
router.get(
    "/workspace/:workspaceId/project/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getProjectActivity
);


// Task activity
router.get(
    "/workspace/:workspaceId/project/:projectId/task/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getTaskActivity
);


export default router;