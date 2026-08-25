import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateActivityMetrics,
    calculateMilestoneHealthMetrics,
    calculateScheduleMetrics,
    calculateTaskHealthMetrics,
    calculateWorkloadHealthMetrics,
} from "../services/projectHealthMetrics.js";


const evaluatedAt = new Date("2026-08-23T12:00:00.000Z");


test("task metrics calculate completion, overdue, blocked, and unestimated work", () => {
    const metrics = calculateTaskHealthMetrics([
        {
            status: "todo",
            priority: "urgent",
            estimatedHours: null,
            dueDate: "2026-08-22T12:00:00.000Z",
            isBlocked: true,
        },
        {
            status: "in_progress",
            priority: "medium",
            estimatedHours: 4,
            dueDate: null,
            isBlocked: false,
        },
        {
            status: "completed",
            priority: "low",
            estimatedHours: null,
            dueDate: "2026-08-01T12:00:00.000Z",
            isBlocked: false,
        },
    ], evaluatedAt);

    assert.deepEqual(metrics, {
        totalTasks: 3,
        openTasks: 2,
        completedTasks: 1,
        completionPercentage: 33.33,
        overdueTasks: 1,
        overdueTaskRatio: 50,
        blockedTasks: 1,
        blockedTaskRatio: 50,
        unestimatedTasks: 1,
        unestimatedTaskRatio: 50,
        urgentOpenTasks: 1,
    });
});


test("empty task and milestone collections avoid misleading percentages", () => {
    assert.equal(
        calculateTaskHealthMetrics([], evaluatedAt).completionPercentage,
        null
    );
    assert.equal(
        calculateMilestoneHealthMetrics([], evaluatedAt).completionPercentage,
        null
    );
});


test("milestone metrics separate completed, overdue, and seven-day work", () => {
    const metrics = calculateMilestoneHealthMetrics([
        {
            status: "completed",
            dueDate: "2026-08-01T12:00:00.000Z",
        },
        {
            status: "planned",
            dueDate: "2026-08-22T12:00:00.000Z",
        },
        {
            status: "in_progress",
            dueDate: "2026-08-30T12:00:00.000Z",
        },
    ], evaluatedAt);

    assert.equal(metrics.openMilestones, 2);
    assert.equal(metrics.completedMilestones, 1);
    assert.equal(metrics.overdueMilestones, 1);
    assert.equal(metrics.dueWithinSevenDays, 1);
    assert.equal(metrics.completionPercentage, 33.33);
});


test("workload metrics combine project contribution with workspace utilization", () => {
    const user = { _id: "user-1", name: "Member One" };
    const metrics = calculateWorkloadHealthMetrics({
        projectWorkload: [{
            user,
            activeTaskCount: 2,
            assignedEstimatedHours: 25,
            unestimatedTaskCount: 1,
            capacityStatus: "configured",
        }],
        workspaceWorkload: [{
            user,
            activeTaskCount: 3,
            assignedEstimatedHours: 50,
            unestimatedTaskCount: 1,
            capacityStatus: "configured",
            utilizationPercentage: 125,
        }],
    });

    assert.equal(metrics.projectAssignedEstimatedHours, 25);
    assert.equal(metrics.projectUnestimatedAssignedTasks, 1);
    assert.equal(metrics.overloadedMemberCount, 1);
    assert.equal(metrics.maximumWorkspaceUtilizationPercentage, 125);
});


test("schedule and inactivity metrics are evaluated against the same timestamp", () => {
    const schedule = calculateScheduleMetrics({
        status: "active",
        dueDate: "2026-08-25T12:00:00.000Z",
    }, evaluatedAt);
    const activity = calculateActivityMetrics({
        lastActivityAt: "2026-08-13T12:00:00.000Z",
        activitySource: "activity_log",
        evaluatedAt,
    });

    assert.equal(schedule.projectIsOverdue, false);
    assert.equal(schedule.daysUntilProjectDue, 2);
    assert.equal(activity.inactiveDays, 10);
    assert.equal(activity.activitySource, "activity_log");
});
