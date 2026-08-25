import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
    buildOperationsAllocationScope,
    buildOperationsProjectScope,
    buildOperationsWorkspaceScope,
} from "../services/workspaceOperationsService.js";


test("operations queries bind workspace and active records", () => {
    assert.deepEqual(buildOperationsWorkspaceScope("workspace-1"), {
        _id: "workspace-1",
        isArchived: false,
    });
    assert.deepEqual(buildOperationsProjectScope("workspace-1"), {
        workspace: "workspace-1",
        isArchived: false,
    });
});


test("allocation query is workspace-scoped and uses half-open overlap", () => {
    const startAt = new Date("2026-08-23T10:00:00.000Z");
    const endAt = new Date("2026-09-06T10:00:00.000Z");

    assert.deepEqual(buildOperationsAllocationScope({
        workspaceId: "workspace-1",
        startAt,
        endAt,
    }), {
        workspace: "workspace-1",
        isArchived: false,
        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
    });
});


test("dashboard implementation contains no write or activity-log operations", async () => {
    const files = await Promise.all([
        readFile(new URL(
            "../services/workspaceOperationsService.js",
            import.meta.url
        ), "utf8"),
        readFile(new URL(
            "../services/workspaceOperationsAggregation.js",
            import.meta.url
        ), "utf8"),
        readFile(new URL(
            "../controllers/operationsController.js",
            import.meta.url
        ), "utf8"),
    ]);
    const implementation = files.join("\n");

    assert.doesNotMatch(implementation, /logActivity/);
    assert.doesNotMatch(implementation, /\.create\s*\(/);
    assert.doesNotMatch(implementation, /\.save\s*\(/);
    assert.doesNotMatch(implementation, /findOneAndUpdate|updateOne|deleteOne/);
});
