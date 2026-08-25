import express from "express";
import { protect } from "../middleware/authMiddleware.js";


import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";
import { getProjectWorkload } from "../controllers/workloadController.js";
import { getProjectHealth } from "../controllers/projectHealthController.js";

import { createProject, getProjects, getProjectById, 
    updateProject, deleteProject, addMemberToProject,
    removeMemberFromProject } from "../controllers/projectController.js";

const router = express.Router ();

export const PROJECT_WORKLOAD_READ_ROLES = [
    "owner",
    "admin",
    "member",
    "viewer",
];

export const PROJECT_HEALTH_READ_ROLES = [
    "owner",
    "admin",
    "member",
    "viewer",
];


// create project
// delete project
// updated project
// getAllProjects
// getProjectById


router.post(
    "/:workspaceId",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole("owner", "admin"),
    createProject
);

router.get( "/:workspaceId", protect, validateObjectId("workspaceId"), 
    requireWorkspaceRole("owner", "admin", "member", "viewer"), getProjects );


router.get(
    "/:workspaceId/:projectId/workload",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole(...PROJECT_WORKLOAD_READ_ROLES),
    requireProjectMember,
    getProjectWorkload
);


router.get(
    "/:workspaceId/:projectId/health",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    requireWorkspaceRole(...PROJECT_HEALTH_READ_ROLES),
    requireProjectMember,
    getProjectHealth
);


router.get( "/:workspaceId/:projectId", protect, validateObjectId("workspaceId"), 
    validateObjectId("projectId"), requireWorkspaceRole("owner", "admin", "member", "viewer"), getProjectById );


router.patch( "/:workspaceId/:projectId", protect, 
    validateObjectId("workspaceId"), validateObjectId("projectId"), 
        requireWorkspaceRole("owner", "admin"), updateProject);


router.delete( "/:workspaceId/:projectId", protect, validateObjectId("workspaceId"), 
    validateObjectId("projectId"), requireWorkspaceRole("owner", "admin"), deleteProject );



router.post(
    "/:workspaceId/:projectId/members/:memberId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("memberId"),
    requireWorkspaceRole("owner", "admin"),
    addMemberToProject
);


router.delete(
    "/:workspaceId/:projectId/members/:memberId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("projectId"),
    validateObjectId("memberId"),
    requireWorkspaceRole("owner", "admin"),
    removeMemberFromProject
);


export default router;

