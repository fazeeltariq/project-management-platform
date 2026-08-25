import test from "node:test";
import assert from "node:assert/strict";

import {
    buildProjectHealthEvaluation,
    buildProjectHealthScope,
} from "../services/projectHealthService.js";


test("health scope enforces workspace, project, and active-project identity", () => {
    assert.deepEqual(
        buildProjectHealthScope("workspace-1", "project-1"),
        {
            _id: "project-1",
            workspace: "workspace-1",
            isArchived: false,
        }
    );
});


test("health evaluation includes version, metrics, evidence, and overall status", () => {
    const evaluatedAt = new Date("2026-08-23T12:00:00.000Z");
    const health = buildProjectHealthEvaluation({
        project: {
            _id: "project-1",
            name: "Project One",
            status: "planning",
            dueDate: "2026-09-30T12:00:00.000Z",
            createdAt: evaluatedAt,
            updatedAt: evaluatedAt,
        },
        tasks: [],
        milestones: [{
            _id: "milestone-1",
            title: "Near milestone",
            status: "planned",
            dueDate: "2026-08-28T12:00:00.000Z",
        }],
        projectWorkload: [],
        workspaceWorkload: [],
        evaluatedAt,
    });

    assert.equal(health.ruleVersion, "project-health-v1");
    assert.equal(health.evaluatedAt, evaluatedAt);
    assert.equal(health.overallStatus, "warning");
    assert.equal(health.signalSummary.warning, 1);
    assert.equal(health.metrics.milestones.atRiskMilestones, 1);
    assert.equal(health.signals[0].ruleId, "MILESTONE_AT_RISK");
    assert.equal(health.signals[0].evidence.milestoneId, "milestone-1");
    assert.equal(health.metrics.activity.activitySource, "project_updated_at");
});


test("health evaluation remains healthy for legacy unestimated-free empty projects", () => {
    const evaluatedAt = new Date("2026-08-23T12:00:00.000Z");
    const health = buildProjectHealthEvaluation({
        project: {
            _id: "project-legacy",
            name: "Legacy Project",
            status: "planning",
            dueDate: null,
            createdAt: evaluatedAt,
            updatedAt: evaluatedAt,
        },
        tasks: [],
        milestones: [],
        projectWorkload: [],
        workspaceWorkload: [],
        evaluatedAt,
    });

    assert.equal(health.overallStatus, "healthy");
    assert.equal(health.signals.length, 0);
    assert.equal(health.metrics.tasks.totalTasks, 0);
    assert.equal(health.metrics.workload.projectMemberCount, 0);
});
