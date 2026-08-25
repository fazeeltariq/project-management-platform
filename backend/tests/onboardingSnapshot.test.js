import test from "node:test";
import assert from "node:assert/strict";

import {
    buildOnboardingProcessSnapshot,
    ONBOARDING_DAY_IN_MILLISECONDS,
} from "../services/onboardingProgressService.js";
import { nextOnboardingTemplateVersion } from
    "../services/onboardingService.js";


const template = () => ({
    _id: "64b000000000000000000001",
    workspace: "64b000000000000000000002",
    name: "Standard onboarding",
    version: 3,
    steps: [
        {
            _id: "64b000000000000000000003",
            title: "Read workspace guide",
            description: "Review the working agreement.",
            dueAfterDays: 1,
            responsibleParty: "member",
        },
        {
            _id: "64b000000000000000000004",
            title: "Supervisor orientation",
            description: "Meet the workspace supervisor.",
            dueAfterDays: 3,
            responsibleParty: "supervisor",
        },
    ],
});


const membership = {
    _id: "64b000000000000000000005",
    workspace: "64b000000000000000000002",
    user: "64b000000000000000000006",
};


test("process snapshot preserves template version, order, content, and ownership", () => {
    const snapshot = buildOnboardingProcessSnapshot({
        template: template(),
        membership,
        memberId: membership.user,
        supervisorId: "64b000000000000000000007",
        startedAt: new Date("2026-09-01T10:00:00.000Z"),
        createdBy: membership.user,
    });

    assert.equal(snapshot.templateVersion, 3);
    assert.equal(snapshot.templateName, "Standard onboarding");
    assert.equal(snapshot.steps[0].position, 1);
    assert.equal(snapshot.steps[1].position, 2);
    assert.equal(snapshot.steps[1].responsibleParty, "supervisor");
    assert.equal(
        snapshot.steps[0].templateStepId,
        "64b000000000000000000003"
    );
});


test("relative deadlines become exact stored dates from process start", () => {
    const startedAt = new Date("2026-09-01T10:00:00.000Z");
    const snapshot = buildOnboardingProcessSnapshot({
        template: template(),
        membership,
        memberId: membership.user,
        startedAt,
        createdBy: membership.user,
    });

    assert.equal(
        snapshot.steps[0].dueAt.getTime(),
        startedAt.getTime() + ONBOARDING_DAY_IN_MILLISECONDS
    );
    assert.equal(
        snapshot.steps[1].dueAt.toISOString(),
        "2026-09-04T10:00:00.000Z"
    );
});


test("later template edits cannot mutate an existing snapshot", () => {
    const sourceTemplate = template();
    const snapshot = buildOnboardingProcessSnapshot({
        template: sourceTemplate,
        membership,
        memberId: membership.user,
        startedAt: new Date("2026-09-01T10:00:00.000Z"),
        createdBy: membership.user,
    });

    sourceTemplate.name = "Changed template";
    sourceTemplate.version = 4;
    sourceTemplate.steps[0].title = "Changed step";
    sourceTemplate.steps[0].dueAfterDays = 10;

    assert.equal(snapshot.templateName, "Standard onboarding");
    assert.equal(snapshot.templateVersion, 3);
    assert.equal(snapshot.steps[0].title, "Read workspace guide");
    assert.equal(snapshot.steps[0].dueAfterDays, 1);
});


test("template versions increment deterministically", () => {
    assert.equal(nextOnboardingTemplateVersion(1), 2);
    assert.equal(nextOnboardingTemplateVersion(7), 8);
});
