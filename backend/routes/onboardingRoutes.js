import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";
import {
    archiveOnboardingTemplate,
    createOnboardingTemplate,
    getActiveOnboardingTemplate,
    updateOnboardingTemplate,
} from "../controllers/onboardingTemplateController.js";
import {
    createOnboardingProcess,
    getMyOnboardingProcess,
    getOnboardingProcessById,
    getOnboardingProcesses,
    updateOnboardingStepStatus,
    updateOnboardingSupervisor,
} from "../controllers/onboardingProcessController.js";


const router = express.Router();

export const ONBOARDING_TEMPLATE_WRITE_ROLES = ["owner", "admin"];
export const ONBOARDING_READ_ROLES = ["owner", "admin", "member", "viewer"];
export const ONBOARDING_PROCESS_ADMIN_ROLES = ["owner", "admin"];


router.post(
    "/:workspaceId/templates",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...ONBOARDING_TEMPLATE_WRITE_ROLES),
    createOnboardingTemplate
);


router.get(
    "/:workspaceId/templates/active",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...ONBOARDING_READ_ROLES),
    getActiveOnboardingTemplate
);


router.patch(
    "/:workspaceId/templates/:templateId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("templateId"),
    requireWorkspaceRole(...ONBOARDING_TEMPLATE_WRITE_ROLES),
    updateOnboardingTemplate
);


router.delete(
    "/:workspaceId/templates/:templateId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("templateId"),
    requireWorkspaceRole(...ONBOARDING_TEMPLATE_WRITE_ROLES),
    archiveOnboardingTemplate
);


router.post(
    "/:workspaceId/processes",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...ONBOARDING_PROCESS_ADMIN_ROLES),
    createOnboardingProcess
);


router.get(
    "/:workspaceId/processes",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...ONBOARDING_PROCESS_ADMIN_ROLES),
    getOnboardingProcesses
);


router.get(
    "/:workspaceId/processes/me",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...ONBOARDING_READ_ROLES),
    getMyOnboardingProcess
);


router.get(
    "/:workspaceId/processes/:processId",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("processId"),
    requireWorkspaceRole(...ONBOARDING_READ_ROLES),
    getOnboardingProcessById
);


router.patch(
    "/:workspaceId/processes/:processId/supervisor",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("processId"),
    requireWorkspaceRole(...ONBOARDING_PROCESS_ADMIN_ROLES),
    updateOnboardingSupervisor
);


router.patch(
    "/:workspaceId/processes/:processId/steps/:stepId/status",
    protect,
    validateObjectId("workspaceId"),
    validateObjectId("processId"),
    validateObjectId("stepId"),
    requireWorkspaceRole(...ONBOARDING_READ_ROLES),
    updateOnboardingStepStatus
);


export default router;
