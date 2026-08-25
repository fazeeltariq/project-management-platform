import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";

import {
    archiveMilestone,
    createMilestone,
    getMilestoneById,
    getMilestones,
    updateMilestone,
    updateMilestoneStatus,
} from "../controllers/milestoneController.js";


const router = express.Router();


router.post(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole("owner", "admin"),
    requireProjectMember,
    createMilestone
);


router.get(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getMilestones
);


router.get(
    "/:workspaceId/:projectId/:milestoneId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("milestoneId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    requireProjectMember,
    getMilestoneById
);


router.patch(
    "/:workspaceId/:projectId/:milestoneId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("milestoneId"),
    requireWorkspaceRole("owner", "admin"),
    requireProjectMember,
    updateMilestone
);


router.patch(
    "/:workspaceId/:projectId/:milestoneId/status",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("milestoneId"),
    requireWorkspaceRole("owner", "admin"),
    requireProjectMember,
    updateMilestoneStatus
);


router.delete(
    "/:workspaceId/:projectId/:milestoneId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("milestoneId"),
    requireWorkspaceRole("owner", "admin"),
    requireProjectMember,
    archiveMilestone
);


export default router;
