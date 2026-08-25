import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";

import {
    createComment,
    getComments,
    updateComment,
    deleteComment,
} from "../controllers/commentController.js";

const router = express.Router();


router.post(
    "/:workspaceId/:projectId/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    createComment
);


router.get(
    "/:workspaceId/:projectId/:taskId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    getComments
);


// Edit comment
router.patch(
    "/:workspaceId/:projectId/:taskId/:commentId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    validateObjectId("commentId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    updateComment
);


// Delete comment
router.delete(
    "/:workspaceId/:projectId/:taskId/:commentId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("taskId"),
    validateObjectId("commentId"),
    requireWorkspaceRole("owner", "admin", "member"),
    requireProjectMember,
    deleteComment
);


export default router;