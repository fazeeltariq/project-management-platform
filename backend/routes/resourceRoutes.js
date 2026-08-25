import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";
import {
    archiveSharedResource,
    createSharedResource,
    getSharedResourceById,
    getSharedResources,
    getWorkspaceResourceConflicts,
    updateSharedResource,
} from "../controllers/resourceController.js";


const router = express.Router();

export const RESOURCE_WRITE_ROLES = ["owner", "admin"];
export const RESOURCE_READ_ROLES = ["owner", "admin", "member", "viewer"];
export const RESOURCE_CONFLICT_REPORT_ROLES = ["owner", "admin"];


router.post(
    "/:workspaceId",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...RESOURCE_WRITE_ROLES),
    createSharedResource
);


router.get(
    "/:workspaceId",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...RESOURCE_READ_ROLES),
    getSharedResources
);


router.get(
    "/:workspaceId/conflicts",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...RESOURCE_CONFLICT_REPORT_ROLES),
    getWorkspaceResourceConflicts
);


router.get(
    "/:workspaceId/:resourceId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("resourceId"),
    requireWorkspaceRole(...RESOURCE_READ_ROLES),
    getSharedResourceById
);


router.patch(
    "/:workspaceId/:resourceId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("resourceId"),
    requireWorkspaceRole(...RESOURCE_WRITE_ROLES),
    updateSharedResource
);


router.delete(
    "/:workspaceId/:resourceId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("resourceId"),
    requireWorkspaceRole(...RESOURCE_WRITE_ROLES),
    archiveSharedResource
);


export default router;
