import test from "node:test";
import assert from "node:assert/strict";

import {
    allocationWithConflictState,
    calculateResourceConflict,
    deriveAllocationState,
    evaluateAllocationConflict,
    intervalsOverlap,
} from "../services/resourceConflictService.js";


const resource = ({
    capacity = 2,
    availabilityStatus = "available",
} = {}) => ({
    _id: "resource-1",
    name: "Shared Device",
    capacity,
    availabilityStatus,
});


const allocation = ({
    id,
    startAt,
    endAt,
    quantity = 1,
    isArchived = false,
} = {}) => ({
    _id: id,
    resource: "resource-1",
    project: "project-1",
    task: null,
    quantity,
    startAt,
    endAt,
    isArchived,
});


const evaluatedAt = new Date("2026-09-01T08:00:00.000Z");


test("half-open intervals treat adjacent allocations as non-overlapping", () => {
    assert.equal(intervalsOverlap(
        "2026-09-01T09:00:00.000Z",
        "2026-09-01T10:00:00.000Z",
        "2026-09-01T10:00:00.000Z",
        "2026-09-01T11:00:00.000Z"
    ), false);
    assert.equal(intervalsOverlap(
        "2026-09-01T09:00:00.000Z",
        "2026-09-01T10:00:00.000Z",
        "2026-09-01T09:59:59.999Z",
        "2026-09-01T11:00:00.000Z"
    ), true);
});


test("usage equal to capacity is not a conflict", () => {
    const allocations = [
        allocation({
            id: "allocation-a",
            startAt: "2026-09-01T09:00:00.000Z",
            endAt: "2026-09-01T11:00:00.000Z",
        }),
        allocation({
            id: "allocation-b",
            startAt: "2026-09-01T10:00:00.000Z",
            endAt: "2026-09-01T12:00:00.000Z",
        }),
    ];
    const result = calculateResourceConflict({
        resource: resource(),
        allocations,
        windowStart: "2026-09-01T09:00:00.000Z",
        windowEnd: "2026-09-01T12:00:00.000Z",
        evaluatedAt,
    });

    assert.equal(result.hasConflict, false);
    assert.equal(result.peakAllocatedQuantity, 2);
    assert.equal(result.maximumExcessQuantity, 0);
    assert.deepEqual(result.conflictWindows, []);
});


test("third simultaneous allocation produces an exact capacity conflict window", () => {
    const allocations = [
        allocation({
            id: "allocation-a",
            startAt: "2026-09-01T09:00:00.000Z",
            endAt: "2026-09-01T11:00:00.000Z",
        }),
        allocation({
            id: "allocation-b",
            startAt: "2026-09-01T10:00:00.000Z",
            endAt: "2026-09-01T12:00:00.000Z",
        }),
        allocation({
            id: "allocation-c",
            startAt: "2026-09-01T10:30:00.000Z",
            endAt: "2026-09-01T11:30:00.000Z",
        }),
    ];
    const result = calculateResourceConflict({
        resource: resource(),
        allocations,
        windowStart: "2026-09-01T09:00:00.000Z",
        windowEnd: "2026-09-01T12:00:00.000Z",
        evaluatedAt,
    });

    assert.equal(result.hasConflict, true);
    assert.deepEqual(result.conflictReasons, ["CAPACITY_EXCEEDED"]);
    assert.equal(result.peakAllocatedQuantity, 3);
    assert.equal(result.capacity, 2);
    assert.equal(result.maximumExcessQuantity, 1);
    assert.equal(result.conflictWindows.length, 1);
    assert.equal(
        result.conflictWindows[0].startAt.toISOString(),
        "2026-09-01T10:30:00.000Z"
    );
    assert.equal(
        result.conflictWindows[0].endAt.toISOString(),
        "2026-09-01T11:00:00.000Z"
    );
    assert.deepEqual(result.conflictWindows[0].allocationIds, [
        "allocation-a",
        "allocation-b",
        "allocation-c",
    ]);
});


test("allocations that overlap the window at different times are not over-summed", () => {
    const target = allocation({
        id: "target",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T12:00:00.000Z",
    });
    const result = evaluateAllocationConflict({
        resource: resource(),
        allocation: target,
        allocations: [
            target,
            allocation({
                id: "early",
                startAt: "2026-09-01T08:00:00.000Z",
                endAt: "2026-09-01T10:00:00.000Z",
            }),
            allocation({
                id: "late",
                startAt: "2026-09-01T11:00:00.000Z",
                endAt: "2026-09-01T13:00:00.000Z",
            }),
        ],
        evaluatedAt,
    });

    assert.equal(result.hasConflict, false);
    assert.equal(result.peakAllocatedQuantity, 2);
});


test("one allocation may exceed capacity and is reported rather than rejected", () => {
    const oversized = allocation({
        id: "oversized",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
        quantity: 3,
    });
    const result = evaluateAllocationConflict({
        resource: resource(),
        allocation: oversized,
        allocations: [oversized],
        evaluatedAt,
    });

    assert.equal(result.hasConflict, true);
    assert.equal(result.peakAllocatedQuantity, 3);
    assert.equal(result.maximumExcessQuantity, 1);
});


test("maintenance and unavailable resources produce deterministic reasons", () => {
    const future = allocation({
        id: "future",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    });
    const maintenance = evaluateAllocationConflict({
        resource: resource({ availabilityStatus: "maintenance" }),
        allocation: future,
        allocations: [future],
        evaluatedAt,
    });
    const unavailable = evaluateAllocationConflict({
        resource: resource({ availabilityStatus: "unavailable" }),
        allocation: future,
        allocations: [future],
        evaluatedAt,
    });

    assert.deepEqual(maintenance.conflictReasons, [
        "RESOURCE_IN_MAINTENANCE",
    ]);
    assert.equal(maintenance.maximumExcessQuantity, 0);
    assert.deepEqual(unavailable.conflictReasons, ["RESOURCE_UNAVAILABLE"]);
});


test("current availability does not retroactively affect ended allocations", () => {
    const ended = allocation({
        id: "ended",
        startAt: "2026-08-31T09:00:00.000Z",
        endAt: "2026-08-31T10:00:00.000Z",
    });
    const result = evaluateAllocationConflict({
        resource: resource({ availabilityStatus: "unavailable" }),
        allocation: ended,
        allocations: [ended],
        evaluatedAt,
    });

    assert.equal(result.hasConflict, false);
    assert.equal(deriveAllocationState(ended, evaluatedAt), "ended");
});


test("archived allocations do not contribute to capacity", () => {
    const active = allocation({
        id: "active",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
        quantity: 2,
    });
    const archived = allocation({
        id: "archived",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
        quantity: 2,
        isArchived: true,
    });
    const result = evaluateAllocationConflict({
        resource: resource(),
        allocation: active,
        allocations: [active, archived],
        evaluatedAt,
    });

    assert.equal(result.hasConflict, false);
    assert.equal(result.peakAllocatedQuantity, 2);
});


test("capacity and availability changes recalculate without stored conflict state", () => {
    const first = allocation({
        id: "first",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    });
    const second = allocation({
        id: "second",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
    });
    const allocations = [first, second];

    assert.equal(evaluateAllocationConflict({
        resource: resource({ capacity: 2 }),
        allocation: first,
        allocations,
        evaluatedAt,
    }).hasConflict, false);
    assert.deepEqual(evaluateAllocationConflict({
        resource: resource({ capacity: 1 }),
        allocation: first,
        allocations,
        evaluatedAt,
    }).conflictReasons, ["CAPACITY_EXCEEDED"]);
    assert.deepEqual(evaluateAllocationConflict({
        resource: resource({ capacity: 2, availabilityStatus: "maintenance" }),
        allocation: first,
        allocations,
        evaluatedAt,
    }).conflictReasons, ["RESOURCE_IN_MAINTENANCE"]);
});


test("decorated allocation includes lifecycle and conflict without persisting either", () => {
    const future = allocation({
        id: "future",
        startAt: "2026-09-01T09:00:00.000Z",
        endAt: "2026-09-01T10:00:00.000Z",
        quantity: 3,
    });
    const result = allocationWithConflictState({
        resource: resource(),
        allocation: future,
        allocations: [future],
        evaluatedAt,
    });

    assert.equal(result.allocation.allocationState, "upcoming");
    assert.equal(result.allocation.hasConflict, undefined);
    assert.equal(result.conflict.hasConflict, true);
});
