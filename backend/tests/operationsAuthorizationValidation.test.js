import test from "node:test";
import assert from "node:assert/strict";

import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import operationsRouter, {
    OPERATIONS_DASHBOARD_ROLES,
} from "../routes/operationsRoutes.js";
import {
    operationsDashboardQuerySchema,
} from "../validations/operationsValidation.js";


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


test("operations dashboard exposes one GET route for owners and admins", () => {
    const routes = operationsRouter.stack.filter(
        (layer) => layer.route?.path === "/:workspaceId/dashboard"
    );

    assert.equal(routes.length, 1);
    assert.equal(routes[0].route.methods.get, true);
    assert.deepEqual(OPERATIONS_DASHBOARD_ROLES, ["owner", "admin"]);
});


for (const role of ["owner", "admin"]) {
    test(`${role} may read the operations dashboard`, async (context) => {
        context.mock.method(WorkspaceMember, "findOne", async () => ({
            role,
            workspace: "workspace-1",
        }));

        await assert.doesNotReject(invokeMiddleware(
            requireWorkspaceRole(...OPERATIONS_DASHBOARD_ROLES),
            {
                params: { workspaceId: "workspace-1" },
                user: { _id: "user-1" },
            }
        ));
    });
}


for (const role of ["member", "viewer"]) {
    test(`${role} cannot read the operations dashboard`, async (context) => {
        context.mock.method(WorkspaceMember, "findOne", async () => ({
            role,
            workspace: "workspace-1",
        }));

        await assert.rejects(
            invokeMiddleware(
                requireWorkspaceRole(...OPERATIONS_DASHBOARD_ROLES),
                {
                    params: { workspaceId: "workspace-1" },
                    user: { _id: "user-1" },
                }
            ),
            (error) => error.statusCode === 403
        );
    });
}


test("workspace outsider cannot read the operations dashboard", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => null);

    await assert.rejects(
        invokeMiddleware(
            requireWorkspaceRole(...OPERATIONS_DASHBOARD_ROLES),
            {
                params: { workspaceId: "workspace-1" },
                user: { _id: "outsider" },
            }
        ),
        (error) => error.statusCode === 403
    );
});


test("issueLimit defaults to 10 and accepts the inclusive 1-25 range", () => {
    assert.equal(operationsDashboardQuerySchema.parse({}).issueLimit, 10);
    assert.equal(operationsDashboardQuerySchema.parse({ issueLimit: "1" })
        .issueLimit, 1);
    assert.equal(operationsDashboardQuerySchema.parse({ issueLimit: "25" })
        .issueLimit, 25);
});


test("issueLimit rejects out-of-range, fractional, and unknown values", () => {
    for (const issueLimit of ["0", "26", "1.5", "not-a-number"]) {
        assert.equal(operationsDashboardQuerySchema.safeParse({ issueLimit })
            .success, false);
    }

    assert.equal(operationsDashboardQuerySchema.safeParse({ extra: "yes" })
        .success, false);
});
