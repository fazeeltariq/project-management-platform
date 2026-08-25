import test from "node:test";
import assert from "node:assert/strict";

import projectRouter, {
    PROJECT_WORKLOAD_READ_ROLES,
} from "../routes/projectRoutes.js";
import workspaceRouter, {
    CAPACITY_WRITE_ROLES,
    WORKSPACE_WORKLOAD_READ_ROLES,
} from "../routes/workSpaceRoutes.js";
import {
    buildWorkloadProjectScope,
    buildWorkspaceMemberScope,
} from "../services/workloadService.js";


test("capacity and workspace workload are restricted to owner and admin", () => {
    assert.deepEqual(CAPACITY_WRITE_ROLES, ["owner", "admin"]);
    assert.deepEqual(WORKSPACE_WORKLOAD_READ_ROLES, ["owner", "admin"]);
    assert.equal(CAPACITY_WRITE_ROLES.includes("member"), false);
    assert.equal(CAPACITY_WRITE_ROLES.includes("viewer"), false);
});


test("project workload uses existing project read roles", () => {
    assert.deepEqual(PROJECT_WORKLOAD_READ_ROLES, [
        "owner",
        "admin",
        "member",
        "viewer",
    ]);
});


test("capacity and workload routes are registered", () => {
    const capacityRoute = workspaceRouter.stack.find(
        (layer) => layer.route?.path === "/:workspaceId/members/:memberId/capacity"
    );
    const workspaceWorkloadRoute = workspaceRouter.stack.find(
        (layer) => layer.route?.path === "/:workspaceId/workload"
    );
    const projectWorkloadRoute = projectRouter.stack.find(
        (layer) => layer.route?.path === "/:workspaceId/:projectId/workload"
    );

    assert.equal(capacityRoute.route.methods.patch, true);
    assert.equal(workspaceWorkloadRoute.route.methods.get, true);
    assert.equal(projectWorkloadRoute.route.methods.get, true);
    assert.equal(projectWorkloadRoute.route.stack.length, 6);
});


test("capacity scope binds membership to its workspace", () => {
    assert.deepEqual(
        buildWorkspaceMemberScope("workspace-1", "membership-1"),
        {
            _id: "membership-1",
            workspace: "workspace-1",
        }
    );
});


test("project workload scope binds active project to its workspace", () => {
    assert.deepEqual(
        buildWorkloadProjectScope("workspace-1", "project-1"),
        {
            _id: "project-1",
            workspace: "workspace-1",
            isArchived: false,
        }
    );
});
