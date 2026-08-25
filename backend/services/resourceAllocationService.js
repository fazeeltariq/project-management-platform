import { Project } from "../models/projectModel.js";
import { ResourceAllocation } from "../models/resourceAllocationModel.js";
import { SharedResource } from "../models/sharedResourceModel.js";
import { Task } from "../models/taskModel.js";
import ApiError from "../errors/ApiError.js";
import {
    allocationWithConflictState,
    calculateResourceConflict,
} from "./resourceConflictService.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


export const buildActiveResourceScope = (workspaceId, resourceId) => ({
    _id: resourceId,
    workspace: workspaceId,
    isArchived: false,
});


export const buildResourceAllocationProjectScope = (workspaceId, projectId) => ({
    _id: projectId,
    workspace: workspaceId,
    isArchived: false,
});


export const buildActiveAllocationScope = (
    workspaceId,
    projectId,
    allocationId
) => ({
    _id: allocationId,
    workspace: workspaceId,
    project: projectId,
    isArchived: false,
});


export const buildOverlappingAllocationScope = ({
    workspaceId,
    resourceId,
    startAt,
    endAt,
}) => ({
    workspace: workspaceId,
    resource: resourceId,
    isArchived: false,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
});


export const buildCurrentOrFutureAllocationScope = ({
    workspaceId,
    resourceId,
    evaluatedAt,
}) => ({
    workspace: workspaceId,
    resource: resourceId,
    isArchived: false,
    endAt: { $gt: evaluatedAt },
});


export const assertResourceCanBeArchived = (currentOrFutureAllocation) => {
    if (!currentOrFutureAllocation) {
        return;
    }

    throw new ApiError(
        409,
        "Cancel current and future allocations before archiving this resource."
    );
};


export const validateAllocationRelationships = ({
    workspaceId,
    projectId,
    resource,
    task = null,
}) => {
    if (!resource || resource.isArchived ||
        idOf(resource.workspace) !== idOf(workspaceId)) {
        throw new ApiError(
            400,
            "Resource must be active and belong to this workspace."
        );
    }

    if (task && (
        task.isArchived || idOf(task.project) !== idOf(projectId)
    )) {
        throw new ApiError(
            400,
            "Task must be active and belong to this project."
        );
    }
};


export const assertValidAllocationWindow = (startAt, endAt) => {
    if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
        throw new ApiError(
            400,
            "Allocation end time must be after its start time."
        );
    }
};


const findActiveProject = async (workspaceId, projectId) => {
    const project = await Project.findOne(
        buildResourceAllocationProjectScope(workspaceId, projectId)
    );

    if (!project) {
        throw new ApiError(404, "Project not found in this workspace.");
    }

    return project;
};


const findActiveResource = async (workspaceId, resourceId) => {
    const resource = await SharedResource.findOne(
        buildActiveResourceScope(workspaceId, resourceId)
    );

    if (!resource) {
        throw new ApiError(404, "Resource not found in this workspace.");
    }

    return resource;
};


const findOptionalTask = async (projectId, taskId) => {
    if (taskId === undefined || taskId === null) {
        return null;
    }

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    });

    if (!task) {
        throw new ApiError(400, "Task must be active and belong to this project.");
    }

    return task;
};


const decorateAllocations = async ({
    workspaceId,
    allocations,
    evaluatedAt,
}) => {
    if (allocations.length === 0) {
        return [];
    }

    const resourceIds = [
        ...new Set(allocations.map((allocation) => idOf(allocation.resource))),
    ];
    const targetWindowsByResource = new Map();

    for (const allocation of allocations) {
        const resourceId = idOf(allocation.resource);
        const currentWindow = targetWindowsByResource.get(resourceId);
        const allocationStart = new Date(allocation.startAt);
        const allocationEnd = new Date(allocation.endAt);

        targetWindowsByResource.set(resourceId, {
            startAt: !currentWindow || allocationStart < currentWindow.startAt
                ? allocationStart
                : currentWindow.startAt,
            endAt: !currentWindow || allocationEnd > currentWindow.endAt
                ? allocationEnd
                : currentWindow.endAt,
        });
    }

    const overlapScopes = resourceIds.map((resourceId) => {
        const window = targetWindowsByResource.get(resourceId);

        return {
            resource: resourceId,
            startAt: { $lt: window.endAt },
            endAt: { $gt: window.startAt },
        };
    });
    const [resources, allResourceAllocations] = await Promise.all([
        SharedResource.find({
            _id: { $in: resourceIds },
            workspace: workspaceId,
        }).lean(),
        ResourceAllocation.find({
            workspace: workspaceId,
            isArchived: false,
            $or: overlapScopes,
        }).lean(),
    ]);
    const resourcesById = new Map(
        resources.map((resource) => [idOf(resource), resource])
    );
    const allocationsByResource = new Map();

    for (const allocation of allResourceAllocations) {
        const resourceId = idOf(allocation.resource);
        const rows = allocationsByResource.get(resourceId) || [];
        rows.push(allocation);
        allocationsByResource.set(resourceId, rows);
    }

    return allocations.map((allocation) => {
        const resourceId = idOf(allocation.resource);
        const resource = resourcesById.get(resourceId);

        return allocationWithConflictState({
            resource,
            allocation,
            allocations: allocationsByResource.get(resourceId) || [],
            evaluatedAt,
        });
    });
};


export const createResourceAllocation = async ({
    workspaceId,
    projectId,
    input,
    userId,
    evaluatedAt = new Date(),
}) => {
    await findActiveProject(workspaceId, projectId);
    const [resource, task] = await Promise.all([
        findActiveResource(workspaceId, input.resourceId),
        findOptionalTask(projectId, input.taskId),
    ]);

    validateAllocationRelationships({
        workspaceId,
        projectId,
        resource,
        task,
    });
    assertValidAllocationWindow(input.startAt, input.endAt);

    const allocation = await ResourceAllocation.create({
        workspace: workspaceId,
        resource: resource._id,
        project: projectId,
        task: task?._id || null,
        quantity: input.quantity,
        startAt: input.startAt,
        endAt: input.endAt,
        createdBy: userId,
    });
    const [result] = await decorateAllocations({
        workspaceId,
        allocations: [allocation.toObject()],
        evaluatedAt,
    });

    return result;
};


export const listResourceAllocations = async ({
    workspaceId,
    projectId,
    filters = {},
    evaluatedAt = new Date(),
}) => {
    await findActiveProject(workspaceId, projectId);

    if (filters.resourceId) {
        await findActiveResource(workspaceId, filters.resourceId);
    }

    if (filters.taskId) {
        await findOptionalTask(projectId, filters.taskId);
    }

    const query = {
        workspace: workspaceId,
        project: projectId,
        isArchived: false,
    };

    if (filters.resourceId) {
        query.resource = filters.resourceId;
    }

    if (filters.taskId) {
        query.task = filters.taskId;
    }

    if (filters.startAt || filters.endAt) {
        if (filters.endAt) {
            query.startAt = { $lt: filters.endAt };
        }

        if (filters.startAt) {
            query.endAt = { $gt: filters.startAt };
        }
    }

    const allocations = await ResourceAllocation.find(query)
        .populate("resource", "name type capacity availabilityStatus isArchived")
        .populate("task", "title status isArchived")
        .populate("createdBy", "name email")
        .sort({ startAt: 1 })
        .lean();
    const results = await decorateAllocations({
        workspaceId,
        allocations,
        evaluatedAt,
    });

    return filters.conflictsOnly
        ? results.filter((result) => result.conflict.hasConflict)
        : results;
};


export const getResourceAllocationById = async ({
    workspaceId,
    projectId,
    allocationId,
    evaluatedAt = new Date(),
}) => {
    await findActiveProject(workspaceId, projectId);
    const allocation = await ResourceAllocation.findOne(
        buildActiveAllocationScope(workspaceId, projectId, allocationId)
    )
        .populate("resource", "name type capacity availabilityStatus isArchived")
        .populate("task", "title status isArchived")
        .populate("createdBy", "name email")
        .lean();

    if (!allocation) {
        throw new ApiError(404, "Allocation not found in this project.");
    }

    const [result] = await decorateAllocations({
        workspaceId,
        allocations: [allocation],
        evaluatedAt,
    });

    return result;
};


export const updateResourceAllocation = async ({
    workspaceId,
    projectId,
    allocationId,
    input,
    evaluatedAt = new Date(),
}) => {
    await findActiveProject(workspaceId, projectId);
    const allocation = await ResourceAllocation.findOne(
        buildActiveAllocationScope(workspaceId, projectId, allocationId)
    );

    if (!allocation) {
        throw new ApiError(404, "Allocation not found in this project.");
    }

    const resource = await findActiveResource(workspaceId, allocation.resource);
    const taskWasProvided = Object.prototype.hasOwnProperty.call(input, "taskId");
    const task = taskWasProvided
        ? await findOptionalTask(projectId, input.taskId)
        : null;

    validateAllocationRelationships({
        workspaceId,
        projectId,
        resource,
        task,
    });

    const nextStartAt = input.startAt || allocation.startAt;
    const nextEndAt = input.endAt || allocation.endAt;
    assertValidAllocationWindow(nextStartAt, nextEndAt);

    if (taskWasProvided) {
        allocation.task = task?._id || null;
    }

    if (input.quantity !== undefined) {
        allocation.quantity = input.quantity;
    }

    if (input.startAt !== undefined) {
        allocation.startAt = input.startAt;
    }

    if (input.endAt !== undefined) {
        allocation.endAt = input.endAt;
    }

    await allocation.save();
    const [result] = await decorateAllocations({
        workspaceId,
        allocations: [allocation.toObject()],
        evaluatedAt,
    });

    return result;
};


export const archiveResourceAllocation = async ({
    workspaceId,
    projectId,
    allocationId,
}) => {
    await findActiveProject(workspaceId, projectId);
    const allocation = await ResourceAllocation.findOne(
        buildActiveAllocationScope(workspaceId, projectId, allocationId)
    );

    if (!allocation) {
        throw new ApiError(404, "Allocation not found in this project.");
    }

    allocation.isArchived = true;
    await allocation.save();

    return allocation;
};


export const getWorkspaceResourceConflicts = async ({
    workspaceId,
    startAt,
    endAt,
    evaluatedAt = new Date(),
}) => {
    const resources = await SharedResource.find({
        workspace: workspaceId,
        isArchived: false,
    }).lean();
    const resourceIds = resources.map((resource) => resource._id);
    const allocations = resourceIds.length === 0
        ? []
        : await ResourceAllocation.find({
            workspace: workspaceId,
            resource: { $in: resourceIds },
            isArchived: false,
            startAt: { $lt: endAt },
            endAt: { $gt: startAt },
        })
            .populate("project", "name status isArchived")
            .populate("task", "title status isArchived")
            .lean();
    const allocationsByResource = new Map();

    for (const allocation of allocations) {
        const resourceId = idOf(allocation.resource);
        const rows = allocationsByResource.get(resourceId) || [];
        rows.push(allocation);
        allocationsByResource.set(resourceId, rows);
    }

    const conflicts = resources.flatMap((resource) => {
        const resourceAllocations = allocationsByResource.get(idOf(resource)) || [];
        const conflict = calculateResourceConflict({
            resource,
            allocations: resourceAllocations,
            windowStart: startAt,
            windowEnd: endAt,
            evaluatedAt,
        });

        if (!conflict.hasConflict) {
            return [];
        }

        const affectedIds = new Set(
            conflict.conflictWindows.flatMap((window) => window.allocationIds)
        );

        return [{
            resource,
            conflict,
            affectedAllocations: resourceAllocations.filter(
                (allocation) => affectedIds.has(idOf(allocation))
            ),
        }];
    });

    return {
        evaluatedAt,
        window: { startAt, endAt },
        totalResourcesEvaluated: resources.length,
        conflictingResourceCount: conflicts.length,
        conflicts,
    };
};
