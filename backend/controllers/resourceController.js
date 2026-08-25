import { ResourceAllocation } from "../models/resourceAllocationModel.js";
import { SharedResource } from "../models/sharedResourceModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import logActivity from "../utils/logActivity.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import {
    assertResourceCanBeArchived,
    buildActiveResourceScope,
    buildCurrentOrFutureAllocationScope,
    getWorkspaceResourceConflicts as calculateWorkspaceResourceConflicts,
} from "../services/resourceAllocationService.js";
import {
    createSharedResourceSchema,
    resourceConflictReportQuerySchema,
    updateSharedResourceSchema,
    workspaceParamsSchema,
    workspaceResourceParamsSchema,
} from "../validations/resourceValidation.js";


const parseOrThrow = (schema, value) => {
    const result = schema.safeParse(value);

    if (!result.success) {
        throwValidationError(result);
    }

    return result.data;
};


export const createSharedResource = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(workspaceParamsSchema, req.params);
    const input = parseOrThrow(createSharedResourceSchema, req.body);
    const resource = await SharedResource.create({
        workspace: workspaceId,
        name: input.name,
        type: input.type,
        description: input.description,
        capacity: input.capacity ?? 1,
        availabilityStatus: input.availabilityStatus || "available",
        createdBy: req.user._id,
    });

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "RESOURCE_CREATED",
        metadata: {
            resourceId: resource._id,
            resourceName: resource.name,
            type: resource.type,
            capacity: resource.capacity,
        },
    });

    res.status(201).json({
        success: true,
        message: "Shared resource created successfully.",
        resource,
    });
});


export const getSharedResources = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(workspaceParamsSchema, req.params);
    const resources = await SharedResource.find({
        workspace: workspaceId,
        isArchived: false,
    })
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        resources,
    });
});


export const getSharedResourceById = asyncHandler(async (req, res) => {
    const { workspaceId, resourceId } = parseOrThrow(
        workspaceResourceParamsSchema,
        req.params
    );
    const resource = await SharedResource.findOne(
        buildActiveResourceScope(workspaceId, resourceId)
    ).populate("createdBy", "name email");

    if (!resource) {
        throw new ApiError(404, "Resource not found in this workspace.");
    }

    res.status(200).json({
        success: true,
        resource,
    });
});


export const updateSharedResource = asyncHandler(async (req, res) => {
    const { workspaceId, resourceId } = parseOrThrow(
        workspaceResourceParamsSchema,
        req.params
    );
    const input = parseOrThrow(updateSharedResourceSchema, req.body);
    const resource = await SharedResource.findOne(
        buildActiveResourceScope(workspaceId, resourceId)
    );

    if (!resource) {
        throw new ApiError(404, "Resource not found in this workspace.");
    }

    Object.assign(resource, input);
    await resource.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "RESOURCE_UPDATED",
        metadata: {
            resourceId: resource._id,
            updatedFields: Object.keys(input),
        },
    });

    res.status(200).json({
        success: true,
        message: "Shared resource updated successfully.",
        resource,
    });
});


export const archiveSharedResource = asyncHandler(async (req, res) => {
    const { workspaceId, resourceId } = parseOrThrow(
        workspaceResourceParamsSchema,
        req.params
    );
    const resource = await SharedResource.findOne(
        buildActiveResourceScope(workspaceId, resourceId)
    );

    if (!resource) {
        throw new ApiError(404, "Resource not found in this workspace.");
    }

    const currentOrFutureAllocation = await ResourceAllocation.exists(
        buildCurrentOrFutureAllocationScope({
            workspaceId,
            resourceId,
            evaluatedAt: new Date(),
        })
    );

    assertResourceCanBeArchived(currentOrFutureAllocation);

    resource.isArchived = true;
    await resource.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "RESOURCE_ARCHIVED",
        metadata: {
            resourceId: resource._id,
            resourceName: resource.name,
        },
    });

    res.status(200).json({
        success: true,
        message: "Shared resource archived successfully.",
    });
});


export const getWorkspaceResourceConflicts = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(workspaceParamsSchema, req.params);
    const { startAt, endAt } = parseOrThrow(
        resourceConflictReportQuerySchema,
        req.query
    );
    const report = await calculateWorkspaceResourceConflicts({
        workspaceId,
        startAt,
        endAt,
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        report,
    });
});
