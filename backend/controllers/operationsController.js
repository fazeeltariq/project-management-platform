import { asyncHandler } from "../utils/asyncHandler.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import { getWorkspaceOperationsDashboard } from
    "../services/workspaceOperationsService.js";
import {
    operationsDashboardParamsSchema,
    operationsDashboardQuerySchema,
} from "../validations/operationsValidation.js";


const parseOrThrow = (schema, value) => {
    const result = schema.safeParse(value);

    if (!result.success) {
        throwValidationError(result);
    }

    return result.data;
};


export const getOperationsDashboard = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        operationsDashboardParamsSchema,
        req.params
    );
    const { issueLimit } = parseOrThrow(
        operationsDashboardQuerySchema,
        req.query
    );
    const dashboard = await getWorkspaceOperationsDashboard({
        workspaceId,
        issueLimit,
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        dashboard,
    });
});
