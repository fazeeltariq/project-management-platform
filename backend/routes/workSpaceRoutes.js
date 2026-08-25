import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
    createWorkSpace,
    getMyWorkSpaces,
    inviteToWorkspace,
    getMyWorkSpace,
    removeFromWorkSpace,
    updateRole,
    acceptInvitation,
    rejectInvitation,
    getMyInvitations,
    getWorkspaceMembers,
    updateMemberCapacity,
} from "../controllers/workSpaceController.js";
import { getWorkspaceWorkload } from "../controllers/workloadController.js";


import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";


const router = express.Router ();

export const CAPACITY_WRITE_ROLES = ["owner", "admin"];
export const WORKSPACE_WORKLOAD_READ_ROLES = ["owner", "admin"];


router.post("/", protect, createWorkSpace);
router.get("/", protect, getMyWorkSpaces);

router.get("/invitations", protect, getMyInvitations);


router.get(
    "/:workspaceId/workload",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...WORKSPACE_WORKLOAD_READ_ROLES),
    getWorkspaceWorkload
);


router.post(
    "/invitations/:invitationId/accept",
    protect,
    validateObjectId("invitationId"),
    acceptInvitation
);

router.post(
    "/invitations/:invitationId/reject",
    protect,
    validateObjectId("invitationId"),
    rejectInvitation
);

router.get(
    "/:workspaceId/members",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    getWorkspaceMembers
);

router.post(
    "/:workspaceId/invite",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole("owner", "admin"),
    inviteToWorkspace
);

router.patch(
    "/:workspaceId/members/:memberId/role",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("memberId"),
    requireWorkspaceRole("owner", "admin"),
    updateRole
);

router.patch(
    "/:workspaceId/members/:memberId/capacity",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("memberId"),
    requireWorkspaceRole(...CAPACITY_WRITE_ROLES),
    updateMemberCapacity
);

router.delete(
    "/:workspaceId/members/:memberId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("memberId"),
    requireWorkspaceRole("owner", "admin"),
    removeFromWorkSpace
);

router.get(
    "/:workspaceId",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole("owner", "admin", "member", "viewer"),
    getMyWorkSpace
);


export default router;

