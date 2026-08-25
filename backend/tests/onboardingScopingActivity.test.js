import test from "node:test";
import assert from "node:assert/strict";

import { ActivityLog } from "../models/activityLogModel.js";
import {
    buildActiveOnboardingProcessScope,
    buildActiveOnboardingTemplateScope,
    buildWorkspaceActiveTemplateScope,
    buildWorkspaceMembershipScope,
    buildWorkspaceSupervisorScope,
} from "../services/onboardingService.js";


test("template, process, member, and supervisor scopes bind workspace identity", () => {
    assert.deepEqual(buildWorkspaceActiveTemplateScope("workspace-1"), {
        workspace: "workspace-1",
        isArchived: false,
    });
    assert.deepEqual(buildActiveOnboardingTemplateScope(
        "workspace-1",
        "template-1"
    ), {
        _id: "template-1",
        workspace: "workspace-1",
        isArchived: false,
    });
    assert.deepEqual(buildActiveOnboardingProcessScope(
        "workspace-1",
        "process-1"
    ), {
        _id: "process-1",
        workspace: "workspace-1",
        isArchived: false,
    });
    assert.deepEqual(buildWorkspaceMembershipScope(
        "workspace-1",
        "membership-1"
    ), {
        _id: "membership-1",
        workspace: "workspace-1",
    });
    assert.deepEqual(buildWorkspaceSupervisorScope(
        "workspace-1",
        "supervisor-1"
    ), {
        workspace: "workspace-1",
        user: "supervisor-1",
    });
});


test("all onboarding lifecycle activity actions are registered", () => {
    const actions = ActivityLog.schema.path("action").enumValues;

    for (const action of [
        "ONBOARDING_TEMPLATE_CREATED",
        "ONBOARDING_TEMPLATE_UPDATED",
        "ONBOARDING_TEMPLATE_ARCHIVED",
        "ONBOARDING_PROCESS_STARTED",
        "ONBOARDING_SUPERVISOR_UPDATED",
        "ONBOARDING_STEP_STATUS_CHANGED",
        "ONBOARDING_PROCESS_COMPLETED",
        "ONBOARDING_PROCESS_REOPENED",
    ]) {
        assert.equal(actions.includes(action), true);
    }
});
