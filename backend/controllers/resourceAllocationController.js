import { asyncHandler } from "../utils/asyncHandler.js";
import logActivity from "../utils/logActivity.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import {
    archiveResourceAllocation as archiveAllocation,
    createResourceAllocation as createAllocation,
    getResourceAllocationById as findAllocationById,
    listResourceAllocations as findAllocations,
    updateResourceAllocation as updateAllocation,
} from "../services/resourceAllocationService.js";
import {
    createResourceAllocationSchema,
    resourceAllocationListQuerySchema,
    updateResourceAllocationSchema,
    workspaceProjectAllocationParamsSchema,
    workspaceProjectParamsSchema,
} from "../validations/resourceValidation.js";


const parseOrThrow = (schema, value) => {
    const result = schema.safeParse(value);

    if (!result.success) {
        throwValidationError(result);
    }

    return result.data;
};


export const createResourceAllocation = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = parseOrThrow(
        workspaceProjectParamsSchema,
        req.params
    );
    const input = parseOrThrow(createResourceAllocationSchema, req.body);
    const result = await createAllocation({
        workspaceId,
        projectId,
        input,
        userId: req.user._id,
        evaluatedAt: new Date(),
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: result.allocation.task,
        actor: req.user._id,
        action: "RESOURCE_ALLOCATION_CREATED",
        metadata: {
            allocationId: result.allocation._id,
            resourceId: result.allocation.resource,
            quantity: result.allocation.quantity,
            startAt: result.allocation.startAt,
            endAt: result.allocation.endAt,
            hasConflict: result.conflict.hasConflict,
            conflictReasons: result.conflict.conflictReasons,
        },
    });

    res.status(201).json({
        success: true,
        message: "Resource allocation created successfully.",
        ...result,
    });
});


export const getResourceAllocations = asyncHandler(async (req, res) => {
    const { workspaceId, projectId } = parseOrThrow(
        workspaceProjectParamsSchema,
        req.params
    );
    const query = parseOrThrow(resourceAllocationListQuerySchema, req.query);
    const allocations = await findAllocations({
        workspaceId,
        projectId,
        filters: {
            ...query,
            conflictsOnly: query.conflictsOnly === "true",
        },
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        allocations,
    });
});


export const getResourceAllocationById = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, allocationId } = parseOrThrow(
        workspaceProjectAllocationParamsSchema,
        req.params
    );
    const result = await findAllocationById({
        workspaceId,
        projectId,
        allocationId,
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        ...result,
    });
});


export const updateResourceAllocation = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, allocationId } = parseOrThrow(
        workspaceProjectAllocationParamsSchema,
        req.params
    );
    const input = parseOrThrow(updateResourceAllocationSchema, req.body);
    const result = await updateAllocation({
        workspaceId,
        projectId,
        allocationId,
        input,
        evaluatedAt: new Date(),
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: result.allocation.task,
        actor: req.user._id,
        action: "RESOURCE_ALLOCATION_UPDATED",
        metadata: {
            allocationId: result.allocation._id,
            resourceId: result.allocation.resource,
            updatedFields: Object.keys(input),
            hasConflict: result.conflict.hasConflict,
            conflictReasons: result.conflict.conflictReasons,
        },
    });

    res.status(200).json({
        success: true,
        message: "Resource allocation updated successfully.",
        ...result,
    });
});


export const archiveResourceAllocation = asyncHandler(async (req, res) => {
    const { workspaceId, projectId, allocationId } = parseOrThrow(
        workspaceProjectAllocationParamsSchema,
        req.params
    );
    const allocation = await archiveAllocation({
        workspaceId,
        projectId,
        allocationId,
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: allocation.task,
        actor: req.user._id,
        action: "RESOURCE_ALLOCATION_ARCHIVED",
        metadata: {
            allocationId: allocation._id,
            resourceId: allocation.resource,
        },
    });

    res.status(200).json({
        success: true,
        message: "Resource allocation archived successfully.",
    });
});
