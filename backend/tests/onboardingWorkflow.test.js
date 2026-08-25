import test from "node:test";
import assert from "node:assert/strict";

import {
    transitionOnboardingStepStatus,
} from "../services/onboardingProgressService.js";


const process = () => ({
    _id: "process-1",
    completedAt: null,
    steps: [
        { _id: "step-1", completedAt: null, completedBy: null },
        { _id: "step-2", completedAt: null, completedBy: null },
    ],
});


test("completing a step records actor and timestamp without completing process early", () => {
    const changedAt = new Date("2026-09-01T10:00:00.000Z");
    const result = transitionOnboardingStepStatus({
        process: process(),
        stepId: "step-1",
        status: "completed",
        actorId: "member-1",
        changedAt,
    });

    assert.equal(result.changed, true);
    assert.equal(result.process.steps[0].completedAt, changedAt);
    assert.equal(result.process.steps[0].completedBy, "member-1");
    assert.equal(result.process.completedAt, null);
    assert.equal(result.processCompleted, false);
});


test("completing the final step automatically completes the process", () => {
    const data = process();
    data.steps[0].completedAt = new Date("2026-09-01T09:00:00.000Z");
    data.steps[0].completedBy = "member-1";
    const changedAt = new Date("2026-09-01T10:00:00.000Z");
    const result = transitionOnboardingStepStatus({
        process: data,
        stepId: "step-2",
        status: "completed",
        actorId: "supervisor-1",
        changedAt,
    });

    assert.equal(result.process.completedAt, changedAt);
    assert.equal(result.processCompleted, true);
    assert.equal(result.processReopened, false);
});


test("reopening any completed step clears process completion", () => {
    const completedAt = new Date("2026-09-01T10:00:00.000Z");
    const data = process();
    data.completedAt = completedAt;
    data.steps.forEach((step) => {
        step.completedAt = completedAt;
        step.completedBy = "admin-1";
    });
    const result = transitionOnboardingStepStatus({
        process: data,
        stepId: "step-1",
        status: "pending",
        actorId: "admin-1",
        changedAt: new Date("2026-09-02T10:00:00.000Z"),
    });

    assert.equal(result.process.steps[0].completedAt, null);
    assert.equal(result.process.steps[0].completedBy, null);
    assert.equal(result.process.completedAt, null);
    assert.equal(result.processReopened, true);
});


test("step transitions are idempotent", () => {
    const pending = transitionOnboardingStepStatus({
        process: process(),
        stepId: "step-1",
        status: "pending",
        actorId: "member-1",
    });
    const data = process();
    data.steps[0].completedAt = new Date();
    const completed = transitionOnboardingStepStatus({
        process: data,
        stepId: "step-1",
        status: "completed",
        actorId: "member-1",
    });

    assert.equal(pending.changed, false);
    assert.equal(completed.changed, false);
});


test("unknown process step is rejected", () => {
    assert.throws(() => transitionOnboardingStepStatus({
        process: process(),
        stepId: "missing-step",
        status: "completed",
        actorId: "member-1",
    }), (error) => error.statusCode === 404);
});
