import test from "node:test";
import assert from "node:assert/strict";

import { ProjectMember } from "../models/projectMemberModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import resourceAllocationRouter, {
    RESOURCE_ALLOCATION_READ_ROLES,
    RESOURCE_ALLOCATION_WRITE_ROLES,
} from "../routes/resourceAllocationRoutes.js";
import resourceRouter, {
    RESOURCE_CONFLICT_REPORT_ROLES,
    RESOURCE_READ_ROLES,
    RESOURCE_WRITE_ROLES,
} from "../routes/resourceRoutes.js";


const invokeMiddleware = (middleware, req) => new Promise((resolve, reject) => {
    let settled = false;
    const next = (error) => {
        if (settled) {
            return;
        }

        settled = true;
        error ? reject(error) : resolve(req);
    };

    middleware(req, {}, next);
    setTimeout(() => {
        if (!settled) {
            settled = true;
            reject(new Error("Middleware did not finish."));
        }
    }, 100);
});


test("resource roles separate management, reading, and leadership conflicts", () => {
    assert.deepEqual(RESOURCE_WRITE_ROLES, ["owner", "admin"]);
    assert.deepEqual(RESOURCE_READ_ROLES, [
        "owner", "admin", "member", "viewer",
    ]);
    assert.deepEqual(RESOURCE_CONFLICT_REPORT_ROLES, ["owner", "admin"]);
    assert.deepEqual(RESOURCE_ALLOCATION_WRITE_ROLES, [
        "owner", "admin", "member",
    ]);
    assert.deepEqual(RESOURCE_ALLOCATION_READ_ROLES, [
        "owner", "admin", "member", "viewer",
    ]);
});


test("all requested resource and allocation routes are registered", () => {
    const expectedResourceRoutes = [
        ["/:workspaceId", "post"],
        ["/:workspaceId", "get"],
        ["/:workspaceId/conflicts", "get"],
        ["/:workspaceId/:resourceId", "get"],
        ["/:workspaceId/:resourceId", "patch"],
        ["/:workspaceId/:resourceId", "delete"],
    ];
    const expectedAllocationRoutes = [
        ["/:workspaceId/:projectId", "post"],
        ["/:workspaceId/:projectId", "get"],
        ["/:workspaceId/:projectId/:allocationId", "get"],
        ["/:workspaceId/:projectId/:allocationId", "patch"],
        ["/:workspaceId/:projectId/:allocationId", "delete"],
    ];

    for (const [path, method] of expectedResourceRoutes) {
        assert.ok(resourceRouter.stack.some(
            (layer) => layer.route?.path === path && layer.route.methods[method]
        ));
    }

    for (const [path, method] of expectedAllocationRoutes) {
        assert.ok(resourceAllocationRouter.stack.some(
            (layer) => layer.route?.path === path && layer.route.methods[method]
        ));
    }
});


test("viewer can read resources but cannot create them or view workspace conflicts", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "viewer",
        workspace: "workspace-1",
    }));
    const req = {
        params: { workspaceId: "workspace-1" },
        user: { _id: "user-1" },
    };

    await assert.doesNotReject(invokeMiddleware(
        requireWorkspaceRole(...RESOURCE_READ_ROLES),
        req
    ));
    await assert.rejects(
        invokeMiddleware(requireWorkspaceRole(...RESOURCE_WRITE_ROLES), req),
        (error) => error.statusCode === 403
    );
    await assert.rejects(
        invokeMiddleware(
            requireWorkspaceRole(...RESOURCE_CONFLICT_REPORT_ROLES),
            req
        ),
        (error) => error.statusCode === 403
    );
});


test("member with project membership can create allocations", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "member",
        workspace: "workspace-1",
    }));
    context.mock.method(ProjectMember, "findOne", async () => ({
        project: "project-1",
        user: "user-1",
    }));
    const req = await invokeMiddleware(
        requireWorkspaceRole(...RESOURCE_ALLOCATION_WRITE_ROLES),
        {
            params: {
                workspaceId: "workspace-1",
                projectId: "project-1",
            },
            user: { _id: "user-1" },
        }
    );

    await assert.doesNotReject(invokeMiddleware(requireProjectMember, req));
});


test("workspace member without project membership cannot read allocations", async (context) => {
    context.mock.method(ProjectMember, "findOne", async () => null);

    await assert.rejects(
        invokeMiddleware(requireProjectMember, {
            params: { projectId: "project-1" },
            user: { _id: "user-1" },
            workspaceMembership: { role: "viewer" },
        }),
        (error) => error.statusCode === 403
    );
});


test("workspace owner can read leadership conflict report and bypass project membership", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "owner",
        workspace: "workspace-1",
    }));
    const req = await invokeMiddleware(
        requireWorkspaceRole(...RESOURCE_CONFLICT_REPORT_ROLES),
        {
            params: { workspaceId: "workspace-1" },
            user: { _id: "owner" },
        }
    );

    await assert.doesNotReject(invokeMiddleware(requireProjectMember, {
        ...req,
        params: { ...req.params, projectId: "project-1" },
    }));
});
