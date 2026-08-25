import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateOnboardingProgress,
    onboardingProcessWithProgress,
} from "../services/onboardingProgressService.js";


const process = ({ completedAt = null, steps } = {}) => ({
    _id: "process-1",
    member: "member-1",
    supervisor: "supervisor-1",
    completedAt,
    steps: steps || [
        {
            _id: "step-1",
            title: "Member step",
            dueAt: new Date("2026-09-02T10:00:00.000Z"),
            responsibleParty: "member",
            completedAt: null,
        },
        {
            _id: "step-2",
            title: "Supervisor step",
            dueAt: new Date("2026-09-04T10:00:00.000Z"),
            responsibleParty: "supervisor",
            completedAt: null,
        },
    ],
});


test("progress counts completed, remaining, percentage, and next deadline", () => {
    const data = process();
    data.steps[0].completedAt = new Date("2026-09-02T09:00:00.000Z");
    const progress = calculateOnboardingProgress(
        data,
        new Date("2026-09-02T09:30:00.000Z")
    );

    assert.equal(progress.totalSteps, 2);
    assert.equal(progress.completedSteps, 1);
    assert.equal(progress.remainingSteps, 1);
    assert.equal(progress.completionPercentage, 50);
    assert.equal(progress.nextDueAt.toISOString(), "2026-09-04T10:00:00.000Z");
    assert.equal(progress.status, "in_progress");
});


test("step becomes overdue only after its exact due timestamp", () => {
    const dueAt = new Date("2026-09-02T10:00:00.000Z");
    const data = process({ steps: [{
        _id: "step-1",
        dueAt,
        responsibleParty: "member",
        completedAt: null,
    }] });

    assert.equal(calculateOnboardingProgress(data, new Date(
        dueAt.getTime() - 1
    )).overdueSteps, 0);
    assert.equal(calculateOnboardingProgress(data, dueAt).overdueSteps, 0);
    assert.equal(calculateOnboardingProgress(data, new Date(
        dueAt.getTime() + 1
    )).overdueSteps, 1);
});


test("completed steps never become overdue", () => {
    const data = process({ steps: [{
        _id: "step-1",
        dueAt: new Date("2026-09-01T10:00:00.000Z"),
        responsibleParty: "member",
        completedAt: new Date("2026-09-01T09:00:00.000Z"),
    }] });
    const progress = calculateOnboardingProgress(
        data,
        new Date("2026-09-10T10:00:00.000Z")
    );

    assert.equal(progress.overdueSteps, 0);
    assert.equal(progress.isOverdue, false);
    assert.equal(progress.status, "completed");
    assert.equal(progress.nextDueAt, null);
});


test("overdue process exposes count, state, and responsible users", () => {
    const evaluatedAt = new Date("2026-09-03T10:00:00.000Z");
    const decorated = onboardingProcessWithProgress(process(), evaluatedAt);

    assert.equal(decorated.overdueSteps, 1);
    assert.equal(decorated.isOverdue, true);
    assert.equal(decorated.status, "overdue");
    assert.equal(decorated.steps[0].responsibleUser, "member-1");
    assert.equal(decorated.steps[1].responsibleUser, "supervisor-1");
    assert.equal(decorated.evaluatedAt, evaluatedAt);
});
