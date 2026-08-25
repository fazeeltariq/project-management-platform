import { asyncHandler } from "../utils/asyncHandler.js";
import { getProjectHealth as calculateProjectHealth } from
    "../services/projectHealthService.js";


export const getProjectHealth = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = req.params;
    const health = await calculateProjectHealth({
        workspaceId,
        projectId,
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        health,
    });
});
