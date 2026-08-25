import express from "express";

import { getOperationsDashboard } from
    "../controllers/operationsController.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";


const router = express.Router();

export const OPERATIONS_DASHBOARD_ROLES = ["owner", "admin"];


router.get(
    "/:workspaceId/dashboard",
    protect,
    validateObjectId("workspaceId"),
    requireWorkspaceRole(...OPERATIONS_DASHBOARD_ROLES),
    getOperationsDashboard
);


export default router;
