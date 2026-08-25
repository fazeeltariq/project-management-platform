import test from "node:test";
import assert from "node:assert/strict";

import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import onboardingRouter, {
    ONBOARDING_PROCESS_ADMIN_ROLES,
    ONBOARDING_READ_ROLES,
    ONBOARDING_TEMPLATE_WRITE_ROLES,
} from "../routes/onboardingRoutes.js";
import {
    assertCanReadOnboardingProcess,
    assertCanUpdateOnboardingStep,
} from "../services/onboardingProgressService.js";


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


const process = {
    member: "member-1",
    supervisor: "supervisor-1",
};


test("onboarding route roles preserve administrative and self-service boundaries", () => {
    assert.deepEqual(ONBOARDING_TEMPLATE_WRITE_ROLES, ["owner", "admin"]);
    assert.deepEqual(ONBOARDING_PROCESS_ADMIN_ROLES, ["owner", "admin"]);
    assert.deepEqual(ONBOARDING_READ_ROLES, [
        "owner", "admin", "member", "viewer",
    ]);
});


test("all requested onboarding routes are registered", () => {
    const routes = [
        ["/:workspaceId/templates", "post"],
        ["/:workspaceId/templates/active", "get"],
        ["/:workspaceId/templates/:templateId", "patch"],
        ["/:workspaceId/templates/:templateId", "delete"],
        ["/:workspaceId/processes", "post"],
        ["/:workspaceId/processes", "get"],
        ["/:workspaceId/processes/me", "get"],
        ["/:workspaceId/processes/:processId", "get"],
        ["/:workspaceId/processes/:processId/supervisor", "patch"],
        ["/:workspaceId/processes/:processId/steps/:stepId/status", "patch"],
    ];

    for (const [path, method] of routes) {
        assert.ok(onboardingRouter.stack.some(
            (layer) => layer.route?.path === path && layer.route.methods[method]
        ));
    }
});


test("viewer may pass onboarding self-service middleware but not admin middleware", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "viewer",
        workspace: "workspace-1",
    }));
    const req = {
        params: { workspaceId: "workspace-1" },
        user: { _id: "viewer-1" },
    };

    await assert.doesNotReject(invokeMiddleware(
        requireWorkspaceRole(...ONBOARDING_READ_ROLES),
        req
    ));
    await assert.rejects(
        invokeMiddleware(
            requireWorkspaceRole(...ONBOARDING_PROCESS_ADMIN_ROLES),
            req
        ),
        (error) => error.statusCode === 403
    );
});


test("member and supervisor can read their process but unrelated users cannot", () => {
    assert.doesNotThrow(() => assertCanReadOnboardingProcess({
        process,
        actorId: "member-1",
        workspaceRole: "viewer",
    }));
    assert.doesNotThrow(() => assertCanReadOnboardingProcess({
        process,
        actorId: "supervisor-1",
        workspaceRole: "member",
    }));
    assert.throws(() => assertCanReadOnboardingProcess({
        process,
        actorId: "other-1",
        workspaceRole: "member",
    }), (error) => error.statusCode === 403);
});


test("step responsibility controls member and supervisor updates", () => {
    const memberStep = { responsibleParty: "member" };
    const supervisorStep = { responsibleParty: "supervisor" };

    assert.doesNotThrow(() => assertCanUpdateOnboardingStep({
        process,
        step: memberStep,
        actorId: "member-1",
        workspaceRole: "viewer",
    }));
    assert.throws(() => assertCanUpdateOnboardingStep({
        process,
        step: supervisorStep,
        actorId: "member-1",
        workspaceRole: "viewer",
    }), (error) => error.statusCode === 403);
    assert.doesNotThrow(() => assertCanUpdateOnboardingStep({
        process,
        step: supervisorStep,
        actorId: "supervisor-1",
        workspaceRole: "member",
    }));
    assert.throws(() => assertCanUpdateOnboardingStep({
        process,
        step: memberStep,
        actorId: "supervisor-1",
        workspaceRole: "member",
    }), (error) => error.statusCode === 403);
});


test("owner and admin can update any onboarding step", () => {
    for (const workspaceRole of ["owner", "admin"]) {
        assert.doesNotThrow(() => assertCanUpdateOnboardingStep({
            process,
            step: { responsibleParty: "member" },
            actorId: "administrator",
            workspaceRole,
        }));
    }
});
