import test from "node:test";
import assert from "node:assert/strict";

import { ResourceAllocation } from "../models/resourceAllocationModel.js";
import { SharedResource } from "../models/sharedResourceModel.js";
import { Task } from "../models/taskModel.js";
import {
    createResourceAllocationSchema,
    createSharedResourceSchema,
    resourceConflictReportQuerySchema,
    updateResourceAllocationSchema,
    updateSharedResourceSchema,
} from "../validations/resourceValidation.js";


const resourceId = "64b000000000000000000001";
const taskId = "64b000000000000000000002";


test("shared resource accepts minimal data and applies model defaults", () => {
    const parsed = createSharedResourceSchema.safeParse({
        name: "Test Phones",
        type: "device",
    });
    const model = new SharedResource({
        workspace: "64b000000000000000000003",
        name: "Test Phones",
        type: "device",
        createdBy: "64b000000000000000000004",
    });

    assert.equal(parsed.success, true);
    assert.equal(model.capacity, 1);
    assert.equal(model.availabilityStatus, "available");
    assert.equal(model.isArchived, false);
});


test("resource capacity must be a positive whole number", () => {
    for (const capacity of [0, -1, 1.5]) {
        assert.equal(createSharedResourceSchema.safeParse({
            name: "Invalid Resource",
            type: "equipment",
            capacity,
        }).success, false);
    }

    assert.equal(createSharedResourceSchema.safeParse({
        name: "Valid Resource",
        type: "equipment",
        capacity: 2,
    }).success, true);
});


test("resource type, availability, strict input, and nonempty updates are validated", () => {
    assert.equal(createSharedResourceSchema.safeParse({
        name: "Unknown",
        type: "laboratory_only_type",
    }).success, false);
    assert.equal(createSharedResourceSchema.safeParse({
        name: "Room A",
        type: "room",
        availabilityStatus: "maintenance",
        manualConflict: true,
    }).success, false);
    assert.equal(updateSharedResourceSchema.safeParse({}).success, false);
    assert.equal(updateSharedResourceSchema.safeParse({
        availabilityStatus: "unavailable",
    }).success, true);
});


test("allocation accepts project-level and task-level reservations", () => {
    const base = {
        resourceId,
        quantity: 2,
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    };

    assert.equal(createResourceAllocationSchema.safeParse(base).success, true);
    assert.equal(createResourceAllocationSchema.safeParse({
        ...base,
        taskId,
    }).success, true);
    assert.equal(createResourceAllocationSchema.safeParse({
        ...base,
        taskId: null,
    }).success, true);
});


test("allocation quantity and time-window validation rejects structural errors", () => {
    const base = {
        resourceId,
        quantity: 1,
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    };

    for (const quantity of [0, -1, 1.5]) {
        assert.equal(createResourceAllocationSchema.safeParse({
            ...base,
            quantity,
        }).success, false);
    }

    assert.equal(createResourceAllocationSchema.safeParse({
        ...base,
        endAt: base.startAt,
    }).success, false);
    assert.equal(createResourceAllocationSchema.safeParse({
        ...base,
        endAt: "2026-09-01T08:00:00.000Z",
    }).success, false);
    assert.equal(createResourceAllocationSchema.safeParse({
        ...base,
        hasConflict: false,
    }).success, false);
});


test("allocation update cannot change resource or project", () => {
    assert.equal(updateResourceAllocationSchema.safeParse({
        quantity: 2,
    }).success, true);
    assert.equal(updateResourceAllocationSchema.safeParse({}).success, false);
    assert.equal(updateResourceAllocationSchema.safeParse({
        resourceId,
    }).success, false);
    assert.equal(updateResourceAllocationSchema.safeParse({
        projectId: "64b000000000000000000005",
    }).success, false);
});


test("conflict report requires a valid explicit window", () => {
    assert.equal(resourceConflictReportQuerySchema.safeParse({
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    }).success, true);
    assert.equal(resourceConflictReportQuerySchema.safeParse({
        startAt: "2026-09-01T09:00:00.000Z",
    }).success, false);
    assert.equal(resourceConflictReportQuerySchema.safeParse({
        startAt: "2026-09-01T10:00:00.000Z",
        endAt: "2026-09-01T09:00:00.000Z",
    }).success, false);
});


test("resource models remain optional to legacy tasks", async () => {
    const legacyTask = new Task({
        project: "64b000000000000000000006",
        title: "Legacy task",
        createdBy: "64b000000000000000000004",
    });
    const projectAllocation = new ResourceAllocation({
        workspace: "64b000000000000000000003",
        resource: resourceId,
        project: "64b000000000000000000006",
        quantity: 1,
        startAt: new Date("2026-09-01T09:00:00.000Z"),
        endAt: new Date("2026-09-01T10:00:00.000Z"),
        createdBy: "64b000000000000000000004",
    });

    await assert.doesNotReject(legacyTask.validate());
    assert.equal(legacyTask.toObject().resource, undefined);
    assert.equal(projectAllocation.task, null);
    assert.equal(projectAllocation.isArchived, false);
});


test("allocation model independently enforces end after start", async () => {
    const invalid = new ResourceAllocation({
        workspace: "64b000000000000000000003",
        resource: resourceId,
        project: "64b000000000000000000006",
        quantity: 1,
        startAt: new Date("2026-09-01T10:00:00.000Z"),
        endAt: new Date("2026-09-01T09:00:00.000Z"),
        createdBy: "64b000000000000000000004",
    });

    await assert.rejects(
        invalid.validate(),
        (error) => Boolean(error.errors.endAt)
    );
});
