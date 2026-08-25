import { asyncHandler } from "../utils/asyncHandler.js";
import {
    getProjectWorkload as calculateProjectWorkload,
    getWorkspaceWorkload as calculateWorkspaceWorkload,
} from "../services/workloadService.js";


export const getWorkspaceWorkload = asyncHandler(async (req, res) => {
    const { workspaceId } = req.params;
    const workload = await calculateWorkspaceWorkload(workspaceId);

    res.status(200).json({
        success: true,
        workload,
    });
});


export const getProjectWorkload = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = req.params;
    const workload = await calculateProjectWorkload(workspaceId, projectId);

    res.status(200).json({
        success: true,
        workload,
    });
});
