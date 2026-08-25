import test from "node:test";
import assert from "node:assert/strict";

import {
    aggregateWorkspaceOperations,
    buildTopIssues,
    WORKSPACE_OPERATIONS_RULE_VERSION,
} from "../services/workspaceOperationsAggregation.js";


const evaluatedAt = new Date("2026-08-23T10:00:00.000Z");


const taskMetrics = (overrides = {}) => ({
    totalTasks: 0,
    openTasks: 0,
    completedTasks: 0,
    completionPercentage: null,
    overdueTasks: 0,
    overdueTaskRatio: 0,
    blockedTasks: 0,
    blockedTaskRatio: 0,
    unestimatedTasks: 0,
    unestimatedTaskRatio: 0,
    urgentOpenTasks: 0,
    ...overrides,
});


const milestoneMetrics = (overrides = {}) => ({
    totalMilestones: 0,
    openMilestones: 0,
    completedMilestones: 0,
    completionPercentage: null,
    overdueMilestones: 0,
    dueWithinSevenDays: 0,
    atRiskMilestones: 0,
    ...overrides,
});


const health = ({ overallStatus = "healthy", signals = [], tasks, milestones } = {}) => ({
    evaluatedAt,
    ruleVersion: "project-health-v1",
    overallStatus,
    signalSummary: {
        total: signals.length,
        warning: signals.filter((signal) => signal.severity === "warning").length,
        critical: signals.filter((signal) => signal.severity === "critical").length,
    },
    metrics: {
        tasks: taskMetrics(tasks),
        milestones: milestoneMetrics(milestones),
        workload: {},
        schedule: {},
        activity: {
            lastActivityAt: new Date("2026-08-22T10:00:00.000Z"),
            inactiveDays: 1,
        },
    },
    signals,
});


const milestoneRiskSignal = {
    ruleId: "MILESTONE_AT_RISK",
    severity: "critical",
    message: "Milestone \"Release\" is overdue and incomplete.",
    evidence: {
        milestoneId: "milestone-risk",
        title: "Release",
        dueDate: new Date("2026-08-20T10:00:00.000Z"),
        completionPercentage: 50,
        openTaskCount: 1,
        blockedTasks: [{ taskId: "blocked-task" }],
        overdueTasks: [{ taskId: "blocked-task" }],
        readyForCompletion: false,
    },
};


const overloadedProjectSignal = {
    ruleId: "MEMBER_OVERLOADED",
    severity: "critical",
    message: "Alex is overloaded.",
    evidence: {
        workspaceMemberId: "membership-overloaded",
    },
};


const resourceConflictReport = {
    evaluatedAt,
    window: {
        startAt: evaluatedAt,
        endAt: new Date("2026-09-06T10:00:00.000Z"),
    },
    totalResourcesEvaluated: 1,
    conflictingResourceCount: 1,
    conflicts: [{
        resource: {
            _id: "resource-1",
            name: "Build server",
            type: "server",
            capacity: 2,
            availabilityStatus: "available",
        },
        conflict: {
            hasConflict: true,
            conflictReasons: ["CAPACITY_EXCEEDED"],
            peakAllocatedQuantity: 3,
            capacity: 2,
            maximumExcessQuantity: 1,
            conflictWindows: [{
                startAt: new Date("2026-08-25T10:00:00.000Z"),
                endAt: new Date("2026-08-25T12:00:00.000Z"),
                allocatedQuantity: 3,
                capacity: 2,
                excessQuantity: 1,
                allocationIds: ["allocation-1", "allocation-2"],
                reasons: ["CAPACITY_EXCEEDED"],
            }],
        },
        affectedAllocations: [
            { _id: "allocation-1" },
            { _id: "allocation-2" },
        ],
    }],
};


const workload = [{
    workspaceMemberId: "membership-overloaded",
    user: { _id: "user-overloaded", name: "Alex", email: "alex@example.com" },
    role: "member",
    weeklyCapacityHours: 20,
    activeTaskCount: 2,
    estimatedTaskCount: 2,
    unestimatedTaskCount: 0,
    assignedEstimatedHours: 30,
    hasUnestimatedWork: false,
    capacityStatus: "configured",
    utilizationPercentage: 150,
    hasAssignedWorkWithoutCapacity: false,
}, {
    workspaceMemberId: "membership-idle",
    user: { _id: "user-idle", name: "Sam", email: "sam@example.com" },
    role: "viewer",
    weeklyCapacityHours: null,
    activeTaskCount: 0,
    estimatedTaskCount: 0,
    unestimatedTaskCount: 0,
    assignedEstimatedHours: 0,
    hasUnestimatedWork: false,
    capacityStatus: "missing",
    utilizationPercentage: null,
    hasAssignedWorkWithoutCapacity: false,
}];


const onboardingProcesses = [{
    _id: "process-1",
    member: { _id: "new-user", name: "Taylor", email: "taylor@example.com" },
    supervisor: { _id: "supervisor", name: "Morgan" },
    status: "overdue",
    completionPercentage: 50,
    overdueSteps: 1,
    isOverdue: true,
    nextDueAt: new Date("2026-08-21T10:00:00.000Z"),
    steps: [{
        _id: "step-1",
        title: "Read handbook",
        dueAt: new Date("2026-08-21T10:00:00.000Z"),
        responsibleParty: "member",
        completedAt: null,
        isOverdue: true,
    }, {
        _id: "step-2",
        title: "Meet supervisor",
        dueAt: new Date("2026-08-25T10:00:00.000Z"),
        responsibleParty: "supervisor",
        completedAt: null,
        isOverdue: false,
    }],
}];


const projectContexts = [{
    project: {
        _id: "project-healthy",
        name: "Website refresh",
        status: "active",
    },
    tasks: [{
        _id: "healthy-task",
        title: "Publish site",
        status: "completed",
        priority: "medium",
        dueDate: null,
        isBlocked: false,
        blockedBy: [],
    }],
    milestones: [],
    health: health({
        tasks: {
            totalTasks: 1,
            completedTasks: 1,
            completionPercentage: 100,
        },
    }),
}, {
    project: {
        _id: "project-risk",
        name: "Mobile release",
        status: "active",
    },
    tasks: [{
        _id: "prerequisite-task",
        title: "Approve API contract",
        status: "in_progress",
        priority: "high",
        dueDate: new Date("2026-08-20T10:00:00.000Z"),
        isBlocked: false,
        blockedBy: [],
    }, {
        _id: "blocked-task",
        title: "Ship mobile build",
        status: "in_progress",
        priority: "urgent",
        dueDate: new Date("2026-08-22T10:00:00.000Z"),
        milestone: "milestone-risk",
        isBlocked: true,
        blockedBy: [{
            _id: "prerequisite-task",
            title: "Approve API contract",
            status: "in_progress",
        }],
    }],
    milestones: [{
        _id: "milestone-risk",
        title: "Release",
        status: "in_progress",
        dueDate: new Date("2026-08-20T10:00:00.000Z"),
        totalTasks: 1,
        completedTasks: 0,
        completionPercentage: 0,
        isOverdue: true,
        readyForCompletion: false,
    }],
    health: health({
        overallStatus: "at_risk",
        signals: [milestoneRiskSignal, overloadedProjectSignal],
        tasks: {
            totalTasks: 2,
            openTasks: 2,
            overdueTasks: 2,
            overdueTaskRatio: 100,
            blockedTasks: 1,
            blockedTaskRatio: 50,
        },
        milestones: {
            totalMilestones: 1,
            openMilestones: 1,
            overdueMilestones: 1,
            atRiskMilestones: 1,
        },
    }),
}];


test("dashboard aggregation combines every existing operations subsystem", () => {
    const dashboard = aggregateWorkspaceOperations({
        workspace: { _id: "workspace-1", name: "Product team" },
        projectContexts,
        workspaceWorkload: workload,
        resources: [resourceConflictReport.conflicts[0].resource],
        allocationsInWindow: 2,
        resourceConflictReport,
        activeOnboardingTemplate: {
            _id: "template-1",
            name: "New member setup",
            version: 3,
        },
        onboardingProcesses,
        evaluatedAt,
        issueLimit: 25,
    });

    assert.equal(dashboard.evaluatedAt, evaluatedAt);
    assert.equal(
        dashboard.operationsRuleVersion,
        WORKSPACE_OPERATIONS_RULE_VERSION
    );
    assert.equal(dashboard.projectHealthRuleVersion, "project-health-v1");
    assert.deepEqual(dashboard.summary.projects, {
        total: 2,
        planning: 0,
        active: 2,
        completed: 0,
        healthy: 1,
        warning: 0,
        atRisk: 1,
    });
    assert.equal(dashboard.summary.tasks.blocked, 1);
    assert.equal(dashboard.milestoneRisk.atRisk, 1);
    assert.equal(dashboard.blockedWork.uniqueDirectBlockers, 1);
    assert.equal(dashboard.workload.overloadedMembers, 1);
    assert.equal(dashboard.resourceConflicts.conflictingResources, 1);
    assert.equal(dashboard.onboarding.overdue, 1);
    assert.equal(dashboard.issueSummary.critical, 3);
    assert.equal(dashboard.issueSummary.warning, 1);
});


test("top issues are severity-first, deadline-second, deterministic, and limited", () => {
    const { topIssues, issueSummary } = buildTopIssues({
        projectContexts,
        workspaceWorkload: workload,
        resourceConflictReport,
        onboardingProcesses,
        issueLimit: 3,
    });

    assert.deepEqual(topIssues.map((issue) => issue.code), [
        "MILESTONE_AT_RISK",
        "CAPACITY_EXCEEDED",
        "MEMBER_OVERLOADED",
    ]);
    assert.equal(issueSummary.total, 4);
    assert.equal(issueSummary.returned, 3);
    assert.deepEqual(issueSummary.byCode, {
        MILESTONE_AT_RISK: 1,
        MEMBER_OVERLOADED: 1,
        CAPACITY_EXCEEDED: 1,
        ONBOARDING_OVERDUE: 1,
    });
});


test("project-level member signals collapse into one workspace member issue", () => {
    const duplicateContext = {
        ...projectContexts[0],
        project: {
            _id: "project-second",
            name: "Second project",
            status: "active",
        },
        health: health({
            overallStatus: "at_risk",
            signals: [overloadedProjectSignal, overloadedProjectSignal],
        }),
    };
    const { topIssues } = buildTopIssues({
        projectContexts: [...projectContexts, duplicateContext],
        workspaceWorkload: workload,
        resourceConflictReport: {
            ...resourceConflictReport,
            conflictingResourceCount: 0,
            conflicts: [],
        },
        onboardingProcesses: [],
        issueLimit: 25,
    });

    assert.equal(topIssues.filter(
        (issue) => issue.code === "MEMBER_OVERLOADED"
    ).length, 1);
    assert.equal(topIssues.find(
        (issue) => issue.code === "MEMBER_OVERLOADED"
    ).entity.id, "membership-overloaded");
});


test("blocked bottlenecks count only unfinished direct prerequisites", () => {
    const dashboard = aggregateWorkspaceOperations({
        workspace: { _id: "workspace-1", name: "Product team" },
        projectContexts,
        workspaceWorkload: workload,
        resources: [],
        allocationsInWindow: 0,
        resourceConflictReport: {
            ...resourceConflictReport,
            totalResourcesEvaluated: 0,
            conflictingResourceCount: 0,
            conflicts: [],
        },
        activeOnboardingTemplate: null,
        onboardingProcesses: [],
        evaluatedAt,
        issueLimit: 10,
    });

    assert.equal(dashboard.blockedWork.blockedTasks, 1);
    assert.equal(dashboard.blockedWork.blockedTaskRatio, 50);
    assert.equal(
        dashboard.blockedWork.topDirectBlockers[0].directDependentCount,
        1
    );
    assert.equal(
        dashboard.blockedWork.topDirectBlockers[0].taskId,
        "prerequisite-task"
    );
});
