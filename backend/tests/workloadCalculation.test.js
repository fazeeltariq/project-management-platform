import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateMemberWorkload,
    calculateWorkloadRows,
} from "../services/workloadService.js";


const membership = ({
    _id,
    userId,
    weeklyCapacityHours = null,
    role = "member",
}) => ({
    _id,
    user: {
        _id: userId,
        name: userId,
        email: `${userId}@example.com`,
    },
    role,
    weeklyCapacityHours,
});


const task = ({
    _id,
    project = "project-active",
    assignedTo,
    estimatedHours = null,
    status = "todo",
    isArchived = false,
    isBlocked = false,
    milestone = null,
}) => ({
    _id,
    project,
    assignedTo,
    estimatedHours,
    status,
    isArchived,
    isBlocked,
    milestone,
});


test("workload includes active estimated, unestimated, blocked, and milestone tasks", () => {
    const rows = calculateWorkloadRows({
        memberships: [membership({
            _id: "membership-normal",
            userId: "user-normal",
            weeklyCapacityHours: 40,
        })],
        activeProjectIds: ["project-active"],
        tasks: [
            task({
                _id: "estimated",
                assignedTo: "user-normal",
                estimatedHours: 20,
            }),
            task({
                _id: "blocked",
                assignedTo: "user-normal",
                estimatedHours: 10,
                status: "in_progress",
                isBlocked: true,
            }),
            task({
                _id: "unestimated",
                assignedTo: "user-normal",
                estimatedHours: null,
            }),
            task({
                _id: "milestone-task",
                assignedTo: "user-normal",
                estimatedHours: 5,
                milestone: "milestone-1",
            }),
        ],
    });

    assert.equal(rows.length, 1);
    assert.equal(rows[0].activeTaskCount, 4);
    assert.equal(rows[0].estimatedTaskCount, 3);
    assert.equal(rows[0].unestimatedTaskCount, 1);
    assert.equal(rows[0].assignedEstimatedHours, 35);
    assert.equal(rows[0].hasUnestimatedWork, true);
    assert.equal(rows[0].capacityStatus, "configured");
    assert.equal(rows[0].utilizationPercentage, 87.5);
});


test("completed, archived, unassigned, and inactive-project tasks do not count", () => {
    const rows = calculateWorkloadRows({
        memberships: [membership({
            _id: "membership-1",
            userId: "user-1",
            weeklyCapacityHours: 40,
        })],
        activeProjectIds: ["project-active"],
        tasks: [
            task({
                _id: "completed",
                assignedTo: "user-1",
                estimatedHours: 30,
                status: "completed",
            }),
            task({
                _id: "archived",
                assignedTo: "user-1",
                estimatedHours: 30,
                isArchived: true,
            }),
            task({
                _id: "unassigned",
                assignedTo: null,
                estimatedHours: 30,
            }),
            task({
                _id: "archived-project",
                project: "project-archived",
                assignedTo: "user-1",
                estimatedHours: 30,
            }),
        ],
    });

    assert.equal(rows[0].activeTaskCount, 0);
    assert.equal(rows[0].assignedEstimatedHours, 0);
    assert.equal(rows[0].utilizationPercentage, 0);
});


test("members with zero assigned tasks still appear", () => {
    const rows = calculateWorkloadRows({
        memberships: [
            membership({
                _id: "membership-with-work",
                userId: "user-with-work",
                weeklyCapacityHours: 40,
            }),
            membership({
                _id: "membership-without-work",
                userId: "user-without-work",
                weeklyCapacityHours: 30,
            }),
        ],
        activeProjectIds: ["project-active"],
        tasks: [task({
            _id: "only-task",
            assignedTo: "user-with-work",
            estimatedHours: 10,
        })],
    });

    assert.equal(rows.length, 2);
    assert.equal(rows[1].activeTaskCount, 0);
    assert.equal(rows[1].assignedEstimatedHours, 0);
    assert.equal(rows[1].utilizationPercentage, 0);
});


test("configured utilization may exceed one hundred percent", () => {
    const row = calculateMemberWorkload({
        membership: membership({
            _id: "membership-overloaded",
            userId: "user-overloaded",
            weeklyCapacityHours: 20,
        }),
        tasks: [task({
            _id: "large-task",
            assignedTo: "user-overloaded",
            estimatedHours: 30,
        })],
    });

    assert.equal(row.assignedEstimatedHours, 30);
    assert.equal(row.utilizationPercentage, 150);
});


test("missing capacity returns null utilization", () => {
    const row = calculateMemberWorkload({
        membership: membership({
            _id: "membership-missing",
            userId: "user-missing",
            weeklyCapacityHours: null,
        }),
        tasks: [task({
            _id: "task-1",
            assignedTo: "user-missing",
            estimatedHours: 5,
        })],
    });

    assert.equal(row.capacityStatus, "missing");
    assert.equal(row.utilizationPercentage, null);
    assert.equal(row.hasAssignedWorkWithoutCapacity, false);
});


test("zero capacity is unavailable and avoids division by zero", () => {
    const row = calculateMemberWorkload({
        membership: membership({
            _id: "membership-zero",
            userId: "user-zero",
            weeklyCapacityHours: 0,
        }),
        tasks: [task({
            _id: "task-1",
            assignedTo: "user-zero",
            estimatedHours: 5,
        })],
    });

    assert.equal(row.capacityStatus, "unavailable");
    assert.equal(row.utilizationPercentage, null);
    assert.equal(row.hasAssignedWorkWithoutCapacity, true);
});
