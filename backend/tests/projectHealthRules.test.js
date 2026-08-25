import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateActivityMetrics,
    calculateMilestoneHealthMetrics,
    calculateScheduleMetrics,
    calculateTaskHealthMetrics,
    calculateWorkloadHealthMetrics,
} from "../services/projectHealthMetrics.js";
import {
    deriveOverallProjectHealth,
    evaluateBlockedTaskRatioRule,
    evaluateMemberCapacityConflictRule,
    evaluateMemberOverloadRule,
    evaluateMilestoneRiskRule,
    evaluateOverdueTasksRule,
    evaluateProjectHealthRules,
    evaluateProjectStalledRule,
    evaluateUnestimatedWorkRule,
} from "../services/projectHealthRules.js";


const evaluatedAt = new Date("2026-08-23T12:00:00.000Z");

const task = ({
    id,
    status = "todo",
    priority = "low",
    estimatedHours = 1,
    dueDate = null,
    isBlocked = false,
    blockedBy = [],
    assignedTo = null,
    milestone = null,
}) => ({
    _id: id,
    title: id,
    status,
    priority,
    estimatedHours,
    dueDate,
    isBlocked,
    blockedBy,
    assignedTo,
    milestone,
});

const milestone = ({
    id = "milestone-1",
    dueDate,
    status = "planned",
    tasks = [],
    readyForCompletion = false,
}) => ({
    _id: id,
    title: id,
    dueDate,
    status,
    tasks,
    totalTasks: tasks.length,
    completedTasks: tasks.filter((item) => item.status === "completed").length,
    completionPercentage: tasks.length === 0 ? null : 0,
    readyForCompletion,
});

const makeContext = ({
    tasks = [],
    milestones = [],
    projectStatus = "active",
    inactiveDays = 0,
    projectWorkload = [],
    workspaceWorkload = [],
} = {}) => {
    const project = {
        _id: "project-1",
        name: "Project One",
        status: projectStatus,
        dueDate: null,
    };

    return {
        project,
        tasks,
        milestones,
        projectWorkload,
        workspaceWorkload,
        evaluatedAt,
        metrics: {
            tasks: calculateTaskHealthMetrics(tasks, evaluatedAt),
            milestones: calculateMilestoneHealthMetrics(milestones, evaluatedAt),
            workload: calculateWorkloadHealthMetrics({
                projectWorkload,
                workspaceWorkload,
            }),
            schedule: calculateScheduleMetrics(project, evaluatedAt),
            activity: calculateActivityMetrics({
                lastActivityAt: new Date(
                    evaluatedAt.getTime() - inactiveDays * 24 * 60 * 60 * 1000
                ),
                activitySource: "activity_log",
                evaluatedAt,
            }),
        },
    };
};


test("OVERDUE_TASKS is warning below all critical boundaries", () => {
    const tasks = [
        task({ id: "late", dueDate: "2026-08-22T12:00:00.000Z" }),
        ...[1, 2, 3, 4].map((id) => task({ id: `open-${id}` })),
    ];
    const [signal] = evaluateOverdueTasksRule(makeContext({ tasks }));

    assert.equal(signal.severity, "warning");
    assert.equal(signal.evidence.overdueTaskRatio, 20);
    assert.equal(signal.evidence.tasks[0].daysOverdue, 1);
});


test("OVERDUE_TASKS is critical at 25 percent, for urgent work, or at seven days", () => {
    const ratioContext = makeContext({
        tasks: [
            task({ id: "late", dueDate: "2026-08-22T12:00:00.000Z" }),
            task({ id: "a" }), task({ id: "b" }), task({ id: "c" }),
        ],
    });
    const urgentContext = makeContext({
        tasks: [
            task({
                id: "urgent-late",
                dueDate: "2026-08-22T12:00:00.000Z",
                priority: "urgent",
            }),
            ...[1, 2, 3, 4].map((id) => task({ id: `open-${id}` })),
        ],
    });
    const oldContext = makeContext({
        tasks: [
            task({ id: "old-late", dueDate: "2026-08-16T12:00:00.000Z" }),
            ...[1, 2, 3, 4].map((id) => task({ id: `open-${id}` })),
        ],
    });

    assert.equal(evaluateOverdueTasksRule(ratioContext)[0].severity, "critical");
    assert.deepEqual(
        evaluateOverdueTasksRule(ratioContext)[0].condition.actual.criticalReasons,
        ["overdue_ratio"]
    );
    assert.equal(evaluateOverdueTasksRule(urgentContext)[0].severity, "critical");
    assert.equal(evaluateOverdueTasksRule(oldContext)[0].severity, "critical");
});


test("HIGH_BLOCKED_TASK_RATIO respects 25 and 50 percent boundaries", () => {
    const dependency = task({ id: "dependency" });
    const twentyPercent = makeContext({
        tasks: [
            task({ id: "blocked", isBlocked: true, blockedBy: [dependency] }),
            ...[1, 2, 3, 4].map((id) => task({ id: `open-${id}` })),
        ],
    });
    const twentyFivePercent = makeContext({
        tasks: [
            task({ id: "blocked", isBlocked: true, blockedBy: [dependency] }),
            task({ id: "a" }), task({ id: "b" }), task({ id: "c" }),
        ],
    });
    const fiftyPercent = makeContext({
        tasks: [
            task({ id: "blocked-a", isBlocked: true, blockedBy: [dependency] }),
            task({ id: "blocked-b", isBlocked: true, blockedBy: [dependency] }),
            task({ id: "a" }), task({ id: "b" }),
        ],
    });

    assert.equal(evaluateBlockedTaskRatioRule(twentyPercent).length, 0);
    assert.equal(evaluateBlockedTaskRatioRule(twentyFivePercent)[0].severity, "warning");
    assert.equal(evaluateBlockedTaskRatioRule(fiftyPercent)[0].severity, "critical");
    assert.equal(
        evaluateBlockedTaskRatioRule(fiftyPercent)[0].evidence.tasks[0]
            .blockedBy[0].taskId,
        "dependency"
    );
});


test("MILESTONE_AT_RISK is warning at seven days, critical overdue or with blocked work", () => {
    const near = milestone({ dueDate: "2026-08-30T12:00:00.000Z" });
    const overdue = milestone({
        id: "overdue",
        dueDate: "2026-08-22T12:00:00.000Z",
    });
    const blockedTask = task({
        id: "blocked-task",
        isBlocked: true,
        blockedBy: [task({ id: "prerequisite" })],
    });
    const blocked = milestone({
        id: "blocked-milestone",
        dueDate: "2026-08-28T12:00:00.000Z",
        tasks: [blockedTask],
    });

    assert.equal(
        evaluateMilestoneRiskRule(makeContext({ milestones: [near] }))[0].severity,
        "warning"
    );
    assert.equal(
        evaluateMilestoneRiskRule(makeContext({ milestones: [overdue] }))[0].severity,
        "critical"
    );
    const blockedSignal = evaluateMilestoneRiskRule(
        makeContext({ milestones: [blocked] })
    )[0];
    assert.equal(blockedSignal.severity, "critical");
    assert.equal(blockedSignal.evidence.blockedTasks[0].taskId, "blocked-task");
});


test("MILESTONE_AT_RISK ignores distant and ready milestones", () => {
    const distant = milestone({ dueDate: "2026-08-31T12:00:00.000Z" });
    const ready = milestone({
        id: "ready",
        dueDate: "2026-08-28T12:00:00.000Z",
        tasks: [task({ id: "done", status: "completed" })],
        readyForCompletion: true,
    });

    assert.equal(evaluateMilestoneRiskRule(
        makeContext({ milestones: [distant, ready] })
    ).length, 0);
});


test("MEMBER_OVERLOADED uses workspace utilization and exact severity boundaries", () => {
    const user = { _id: "user-1", name: "Member One" };
    const projectWorkload = [{
        workspaceMemberId: "membership-1",
        user,
        activeTaskCount: 1,
        assignedEstimatedHours: 10,
        unestimatedTaskCount: 0,
        capacityStatus: "configured",
        weeklyCapacityHours: 40,
    }];
    const contextAt = (utilizationPercentage) => makeContext({
        tasks: [task({ id: "assigned", assignedTo: user })],
        projectWorkload,
        workspaceWorkload: [{
            ...projectWorkload[0],
            assignedEstimatedHours: utilizationPercentage,
            weeklyCapacityHours: 100,
            utilizationPercentage,
        }],
    });

    assert.equal(evaluateMemberOverloadRule(contextAt(100)).length, 0);
    assert.equal(evaluateMemberOverloadRule(contextAt(100.01))[0].severity, "warning");
    assert.equal(evaluateMemberOverloadRule(contextAt(125))[0].severity, "warning");
    assert.equal(evaluateMemberOverloadRule(contextAt(125.01))[0].severity, "critical");
    assert.equal(
        evaluateMemberOverloadRule(contextAt(125.01))[0]
            .evidence.projectTasks[0].taskId,
        "assigned"
    );
});


test("MEMBER_CAPACITY_CONFLICT distinguishes missing and zero capacity", () => {
    const row = (id, capacityStatus, weeklyCapacityHours) => ({
        workspaceMemberId: `membership-${id}`,
        user: { _id: id, name: id },
        activeTaskCount: 1,
        assignedEstimatedHours: 3,
        unestimatedTaskCount: 0,
        capacityStatus,
        weeklyCapacityHours,
    });
    const context = makeContext({
        tasks: [
            task({ id: "missing-task", assignedTo: "missing" }),
            task({ id: "zero-task", assignedTo: "zero" }),
        ],
        projectWorkload: [
            row("missing", "missing", null),
            row("zero", "unavailable", 0),
        ],
    });
    const signals = evaluateMemberCapacityConflictRule(context);

    assert.equal(signals[0].severity, "warning");
    assert.equal(signals[0].evidence.capacityStatus, "missing");
    assert.equal(signals[1].severity, "critical");
    assert.equal(signals[1].evidence.weeklyCapacityHours, 0);
});


test("UNESTIMATED_WORK triggers at 20 percent or for high-priority work", () => {
    const exactTwenty = makeContext({
        tasks: [
            task({ id: "unknown", estimatedHours: null }),
            ...[1, 2, 3, 4].map((id) => task({ id: `known-${id}` })),
        ],
    });
    const belowTwenty = makeContext({
        tasks: [
            task({ id: "unknown", estimatedHours: null }),
            ...[1, 2, 3, 4, 5].map((id) => task({ id: `known-${id}` })),
        ],
    });
    const priorityOverride = makeContext({
        tasks: [
            task({ id: "unknown", estimatedHours: null, priority: "high" }),
            ...[1, 2, 3, 4, 5].map((id) => task({ id: `known-${id}` })),
        ],
    });

    assert.equal(evaluateUnestimatedWorkRule(exactTwenty)[0].severity, "warning");
    assert.equal(evaluateUnestimatedWorkRule(belowTwenty).length, 0);
    assert.equal(
        evaluateUnestimatedWorkRule(priorityOverride)[0]
            .condition.highOrUrgentUnestimatedTaskExists,
        true
    );
});


test("PROJECT_STALLED respects project state and 7/14 day boundaries", () => {
    const activeTask = task({ id: "unfinished" });

    assert.equal(evaluateProjectStalledRule(makeContext({
        tasks: [activeTask], inactiveDays: 6.99,
    })).length, 0);
    assert.equal(evaluateProjectStalledRule(makeContext({
        tasks: [activeTask], inactiveDays: 7,
    }))[0].severity, "warning");
    assert.equal(evaluateProjectStalledRule(makeContext({
        tasks: [activeTask], inactiveDays: 14,
    }))[0].severity, "critical");
    assert.equal(evaluateProjectStalledRule(makeContext({
        tasks: [activeTask], inactiveDays: 20, projectStatus: "planning",
    })).length, 0);
    assert.equal(evaluateProjectStalledRule(makeContext({
        inactiveDays: 20,
    })).length, 0);
});


test("overall health is healthy, warning, or at_risk from signal severity", () => {
    assert.equal(deriveOverallProjectHealth([]), "healthy");
    assert.equal(deriveOverallProjectHealth([
        { severity: "warning" },
    ]), "warning");
    assert.equal(deriveOverallProjectHealth([
        { severity: "warning" },
        { severity: "critical" },
    ]), "at_risk");
});


test("the combined evaluator returns deterministic rule order and evidence", () => {
    const context = makeContext({
        projectStatus: "planning",
        tasks: [task({
            id: "late-unestimated",
            dueDate: "2026-08-22T12:00:00.000Z",
            estimatedHours: null,
        })],
    });
    const signals = evaluateProjectHealthRules(context);

    assert.deepEqual(
        signals.map((signal) => signal.ruleId),
        ["OVERDUE_TASKS", "UNESTIMATED_WORK"]
    );
    assert.equal(signals[0].evidence.tasks[0].taskId, "late-unestimated");
    assert.match(signals[0].message, /1 of 1 open tasks/);
});
