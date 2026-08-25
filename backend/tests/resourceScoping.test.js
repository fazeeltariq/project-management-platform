import test from "node:test";
import assert from "node:assert/strict";

import {
    assertResourceCanBeArchived,
    assertValidAllocationWindow,
    buildActiveAllocationScope,
    buildActiveResourceScope,
    buildCurrentOrFutureAllocationScope,
    buildOverlappingAllocationScope,
    buildResourceAllocationProjectScope,
    validateAllocationRelationships,
} from "../services/resourceAllocationService.js";


test("resource, project, and allocation scopes bind every parent id", () => {
    assert.deepEqual(buildActiveResourceScope("workspace-1", "resource-1"), {
        _id: "resource-1",
        workspace: "workspace-1",
        isArchived: false,
    });
    assert.deepEqual(
        buildResourceAllocationProjectScope("workspace-1", "project-1"),
        {
            _id: "project-1",
            workspace: "workspace-1",
            isArchived: false,
        }
    );
    assert.deepEqual(buildActiveAllocationScope(
        "workspace-1",
        "project-1",
        "allocation-1"
    ), {
        _id: "allocation-1",
        workspace: "workspace-1",
        project: "project-1",
        isArchived: false,
    });
});


test("overlap database scope mirrors half-open interval rules", () => {
    const startAt = new Date("2026-09-01T09:00:00.000Z");
    const endAt = new Date("2026-09-01T10:00:00.000Z");

    assert.deepEqual(buildOverlappingAllocationScope({
        workspaceId: "workspace-1",
        resourceId: "resource-1",
        startAt,
        endAt,
    }), {
        workspace: "workspace-1",
        resource: "resource-1",
        isArchived: false,
        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
    });
});


test("cross-workspace resources and cross-project tasks are rejected", () => {
    assert.throws(() => validateAllocationRelationships({
        workspaceId: "workspace-1",
        projectId: "project-1",
        resource: {
            _id: "resource-1",
            workspace: "workspace-2",
            isArchived: false,
        },
    }), (error) => error.statusCode === 400);

    assert.throws(() => validateAllocationRelationships({
        workspaceId: "workspace-1",
        projectId: "project-1",
        resource: {
            _id: "resource-1",
            workspace: "workspace-1",
            isArchived: false,
        },
        task: {
            _id: "task-1",
            project: "project-2",
            isArchived: false,
        },
    }), (error) => error.statusCode === 400);
});


test("same-workspace resource and same-project task are accepted", () => {
    assert.doesNotThrow(() => validateAllocationRelationships({
        workspaceId: "workspace-1",
        projectId: "project-1",
        resource: {
            _id: "resource-1",
            workspace: "workspace-1",
            isArchived: false,
        },
        task: {
            _id: "task-1",
            project: "project-1",
            isArchived: false,
        },
    }));
});


test("merged allocation updates must retain a valid final time window", () => {
    assert.doesNotThrow(() => assertValidAllocationWindow(
        "2026-09-01T09:00:00.000Z",
        "2026-09-01T10:00:00.000Z"
    ));
    assert.throws(() => assertValidAllocationWindow(
        "2026-09-01T10:00:00.000Z",
        "2026-09-01T10:00:00.000Z"
    ), (error) => error.statusCode === 400);
});


test("resource archive guard includes active and future allocations", () => {
    const evaluatedAt = new Date("2026-09-01T09:00:00.000Z");

    assert.deepEqual(buildCurrentOrFutureAllocationScope({
        workspaceId: "workspace-1",
        resourceId: "resource-1",
        evaluatedAt,
    }), {
        workspace: "workspace-1",
        resource: "resource-1",
        isArchived: false,
        endAt: { $gt: evaluatedAt },
    });
    assert.doesNotThrow(() => assertResourceCanBeArchived(null));
    assert.throws(
        () => assertResourceCanBeArchived({ _id: "allocation-1" }),
        (error) => error.statusCode === 409
    );
});
