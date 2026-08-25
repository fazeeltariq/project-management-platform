import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";
import {
    archiveResourceAllocation,
    createResourceAllocation,
    getResourceAllocationById,
    getResourceAllocations,
    updateResourceAllocation,
} from "../controllers/resourceAllocationController.js";


const router = express.Router();

export const RESOURCE_ALLOCATION_WRITE_ROLES = ["owner", "admin", "member"];
export const RESOURCE_ALLOCATION_READ_ROLES = [
    "owner",
    "admin",
    "member",
    "viewer",
];


router.post(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole(...RESOURCE_ALLOCATION_WRITE_ROLES),
    requireProjectMember,
    createResourceAllocation
);


router.get(
    "/:workspaceId/:projectId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole(...RESOURCE_ALLOCATION_READ_ROLES),
    requireProjectMember,
    getResourceAllocations
);


router.get(
    "/:workspaceId/:projectId/:allocationId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("allocationId"),
    requireWorkspaceRole(...RESOURCE_ALLOCATION_READ_ROLES),
    requireProjectMember,
    getResourceAllocationById
);


router.patch(
    "/:workspaceId/:projectId/:allocationId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("allocationId"),
    requireWorkspaceRole(...RESOURCE_ALLOCATION_WRITE_ROLES),
    requireProjectMember,
    updateResourceAllocation
);


router.delete(
    "/:workspaceId/:projectId/:allocationId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("allocationId"),
    requireWorkspaceRole(...RESOURCE_ALLOCATION_WRITE_ROLES),
    requireProjectMember,
    archiveResourceAllocation
);


export default router;
