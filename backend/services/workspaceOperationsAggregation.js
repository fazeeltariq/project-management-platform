import { DAY_IN_MILLISECONDS } from "./projectHealthMetrics.js";
import { PROJECT_HEALTH_RULE_VERSION } from "./projectHealthRules.js";


export const WORKSPACE_OPERATIONS_RULE_VERSION = "workspace-operations-v1";
export const RESOURCE_CONFLICT_HORIZON_DAYS = 14;


const PROJECT_HEALTH_ORDER = Object.freeze({
    at_risk: 0,
    warning: 1,
    healthy: 2,
});


const SEVERITY_ORDER = Object.freeze({
    critical: 0,
    warning: 1,
});


const PRIORITY_ORDER = Object.freeze({
    urgent: 0,
    high: 1,
    medium: 2,
    low: 3,
});


const PROJECT_MEMBER_SIGNAL_CODES = new Set([
    "MEMBER_OVERLOADED",
    "MEMBER_CAPACITY_CONFLICT",
]);


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const roundToTwoDecimals = (value) => Number(value.toFixed(2));


const percentage = (numerator, denominator) => denominator === 0
    ? 0
    : roundToTwoDecimals((numerator / denominator) * 100);


const earliestDate = (values) => {
    const timestamps = values
        .filter(Boolean)
        .map((value) => new Date(value).getTime())
        .filter(Number.isFinite);

    return timestamps.length === 0 ? null : new Date(Math.min(...timestamps));
};


const dateTimestampOrInfinity = (value) => {
    if (!value) {
        return Infinity;
    }

    const timestamp = new Date(value).getTime();

    return Number.isFinite(timestamp) ? timestamp : Infinity;
};


const severityRank = (severity) => SEVERITY_ORDER[severity] ?? 99;


const compareIssues = (left, right) => {
    const severityDifference = severityRank(left.severity) -
        severityRank(right.severity);

    if (severityDifference !== 0) {
        return severityDifference;
    }

    const leftDueAt = dateTimestampOrInfinity(left.dueAt);
    const rightDueAt = dateTimestampOrInfinity(right.dueAt);

    if (leftDueAt !== rightDueAt) {
        return leftDueAt - rightDueAt;
    }

    const codeDifference = left.code.localeCompare(right.code);

    if (codeDifference !== 0) {
        return codeDifference;
    }

    const entityDifference = left.entity.id.localeCompare(right.entity.id);

    return entityDifference !== 0
        ? entityDifference
        : left.id.localeCompare(right.id);
};


const compactUser = (user) => user ? {
    _id: user._id || user,
    name: user.name,
    email: user.email,
} : null;


const projectIssueTitle = (project, signal) => {
    const titles = {
        OVERDUE_TASKS: `${project.name}: overdue tasks`,
        HIGH_BLOCKED_TASK_RATIO: `${project.name}: blocked work`,
        UNESTIMATED_WORK: `${project.name}: unestimated work`,
        PROJECT_STALLED: `${project.name}: stalled project`,
    };

    if (signal.ruleId === "MILESTONE_AT_RISK") {
        return `Milestone at risk: ${signal.evidence.title}`;
    }

    return titles[signal.ruleId] || `${project.name}: operational issue`;
};


const projectSignalDueAt = (signal) => {
    if (signal.ruleId === "MILESTONE_AT_RISK") {
        return signal.evidence.dueDate || null;
    }

    return earliestDate((signal.evidence.tasks || []).map(
        (task) => task.dueDate
    ));
};


const normalizeProjectIssues = (projectContexts) => projectContexts.flatMap(
    ({ project, health }) => health.signals.flatMap((signal) => {
        if (PROJECT_MEMBER_SIGNAL_CODES.has(signal.ruleId)) {
            return [];
        }

        const isMilestone = signal.ruleId === "MILESTONE_AT_RISK";
        const entityId = isMilestone
            ? signal.evidence.milestoneId
            : idOf(project);
        const entityName = isMilestone
            ? signal.evidence.title
            : project.name;

        return [{
            id: `project:${idOf(project)}:${signal.ruleId}:${entityId}`,
            category: isMilestone ? "milestone" : "project",
            code: signal.ruleId,
            severity: signal.severity,
            title: projectIssueTitle(project, signal),
            message: signal.message,
            entity: {
                type: isMilestone ? "milestone" : "project",
                id: entityId,
                name: entityName,
            },
            project: {
                _id: project._id,
                name: project.name,
            },
            dueAt: projectSignalDueAt(signal),
            evidence: signal.evidence,
            sourceRuleVersion: health.ruleVersion,
        }];
    })
);


const workloadAttentionState = (row) => {
    if (row.activeTaskCount === 0) {
        return null;
    }

    if (row.capacityStatus === "unavailable") {
        return {
            code: "MEMBER_CAPACITY_CONFLICT",
            severity: "critical",
            reason: "zero_capacity_with_work",
        };
    }

    if (row.capacityStatus === "missing") {
        return {
            code: "MEMBER_CAPACITY_CONFLICT",
            severity: "warning",
            reason: "missing_capacity_with_work",
        };
    }

    if (row.utilizationPercentage > 125) {
        return {
            code: "MEMBER_OVERLOADED",
            severity: "critical",
            reason: "utilization_above_125_percent",
        };
    }

    if (row.utilizationPercentage > 100) {
        return {
            code: "MEMBER_OVERLOADED",
            severity: "warning",
            reason: "utilization_above_100_percent",
        };
    }

    return null;
};


const normalizeWorkloadIssues = (workspaceWorkload) => workspaceWorkload
    .flatMap((row) => {
        const attention = workloadAttentionState(row);

        if (!attention) {
            return [];
        }

        const memberId = idOf(row.workspaceMemberId);
        const memberName = row.user?.name || "Workspace member";
        const message = attention.code === "MEMBER_OVERLOADED"
            ? `${memberName} has ${row.assignedEstimatedHours} known assigned hours against ${row.weeklyCapacityHours} weekly hours (${row.utilizationPercentage}%).`
            : row.capacityStatus === "unavailable"
                ? `${memberName} has active assigned work but zero weekly capacity.`
                : `${memberName} has active assigned work but no configured weekly capacity.`;

        return [{
            id: `member:${memberId}:${attention.code}`,
            category: "workload",
            code: attention.code,
            severity: attention.severity,
            title: attention.code === "MEMBER_OVERLOADED"
                ? `Member overloaded: ${memberName}`
                : `Member capacity conflict: ${memberName}`,
            message,
            entity: {
                type: "workspace_member",
                id: memberId,
                name: memberName,
            },
            project: null,
            dueAt: null,
            evidence: {
                reason: attention.reason,
                user: compactUser(row.user),
                weeklyCapacityHours: row.weeklyCapacityHours,
                activeTaskCount: row.activeTaskCount,
                assignedEstimatedHours: row.assignedEstimatedHours,
                unestimatedTaskCount: row.unestimatedTaskCount,
                capacityStatus: row.capacityStatus,
                utilizationPercentage: row.utilizationPercentage,
            },
            sourceRuleVersion: WORKSPACE_OPERATIONS_RULE_VERSION,
        }];
    });


const normalizeResourceIssues = (resourceConflictReport) =>
    resourceConflictReport.conflicts.map(({ resource, conflict }) => {
        const reasons = new Set(conflict.conflictReasons);
        const code = reasons.has("RESOURCE_UNAVAILABLE")
            ? "RESOURCE_UNAVAILABLE"
            : reasons.has("CAPACITY_EXCEEDED")
                ? "CAPACITY_EXCEEDED"
                : "RESOURCE_IN_MAINTENANCE";
        const severity = reasons.has("RESOURCE_UNAVAILABLE") ||
            reasons.has("CAPACITY_EXCEEDED")
            ? "critical"
            : "warning";
        const resourceId = idOf(resource);

        return {
            id: `resource:${resourceId}:${code}`,
            category: "resource",
            code,
            severity,
            title: `Resource conflict: ${resource.name}`,
            message: `${resource.name} has conflict reason(s): ${[
                ...reasons,
            ].join(", ")}.`,
            entity: {
                type: "resource",
                id: resourceId,
                name: resource.name,
            },
            project: null,
            dueAt: earliestDate(conflict.conflictWindows.map(
                (window) => window.startAt
            )),
            evidence: {
                conflictReasons: conflict.conflictReasons,
                peakAllocatedQuantity: conflict.peakAllocatedQuantity,
                capacity: conflict.capacity,
                maximumExcessQuantity: conflict.maximumExcessQuantity,
                conflictWindows: conflict.conflictWindows,
            },
            sourceRuleVersion: WORKSPACE_OPERATIONS_RULE_VERSION,
        };
    });


const hasMissingSupervisor = (process) => process.status !== "completed" &&
    !process.supervisor && process.steps.some(
        (step) => !step.completedAt && step.responsibleParty === "supervisor"
    );


const normalizeOnboardingIssues = (onboardingProcesses) =>
    onboardingProcesses.flatMap((process) => {
        const issues = [];
        const processId = idOf(process);
        const memberName = process.member?.name || "Workspace member";

        if (process.isOverdue) {
            const overdueDueAt = earliestDate(process.steps
                .filter((step) => step.isOverdue)
                .map((step) => step.dueAt));

            issues.push({
                id: `onboarding:${processId}:ONBOARDING_OVERDUE`,
                category: "onboarding",
                code: "ONBOARDING_OVERDUE",
                severity: "warning",
                title: `Onboarding overdue: ${memberName}`,
                message: `${memberName} has ${process.overdueSteps} overdue onboarding step(s).`,
                entity: {
                    type: "onboarding_process",
                    id: processId,
                    name: memberName,
                },
                project: null,
                dueAt: overdueDueAt,
                evidence: {
                    member: compactUser(process.member),
                    overdueSteps: process.overdueSteps,
                    completionPercentage: process.completionPercentage,
                    nextDueAt: process.nextDueAt,
                },
                sourceRuleVersion: WORKSPACE_OPERATIONS_RULE_VERSION,
            });
        }

        if (hasMissingSupervisor(process)) {
            issues.push({
                id: `onboarding:${processId}:ONBOARDING_SUPERVISOR_MISSING`,
                category: "onboarding",
                code: "ONBOARDING_SUPERVISOR_MISSING",
                severity: "warning",
                title: `Onboarding supervisor missing: ${memberName}`,
                message: `${memberName} has incomplete supervisor-owned onboarding steps but no supervisor assigned.`,
                entity: {
                    type: "onboarding_process",
                    id: processId,
                    name: memberName,
                },
                project: null,
                dueAt: earliestDate(process.steps
                    .filter((step) => !step.completedAt &&
                        step.responsibleParty === "supervisor")
                    .map((step) => step.dueAt)),
                evidence: {
                    member: compactUser(process.member),
                    incompleteSupervisorSteps: process.steps.filter(
                        (step) => !step.completedAt &&
                            step.responsibleParty === "supervisor"
                    ).length,
                    completionPercentage: process.completionPercentage,
                },
                sourceRuleVersion: WORKSPACE_OPERATIONS_RULE_VERSION,
            });
        }

        return issues;
    });


const collapseIssues = (issues) => {
    const issuesById = new Map();

    for (const issue of issues) {
        const current = issuesById.get(issue.id);

        if (!current || compareIssues(issue, current) < 0) {
            issuesById.set(issue.id, issue);
        }
    }

    return [...issuesById.values()].sort(compareIssues);
};


export const buildProjectHealthSummary = (projectContexts) => {
    const bySignal = {};
    let warningSignals = 0;
    let criticalSignals = 0;

    for (const { health } of projectContexts) {
        warningSignals += health.signalSummary.warning;
        criticalSignals += health.signalSummary.critical;

        for (const signal of health.signals) {
            bySignal[signal.ruleId] = (bySignal[signal.ruleId] || 0) + 1;
        }
    }

    const projects = projectContexts.map(({ project, health }) => ({
        projectId: project._id,
        name: project.name,
        status: project.status,
        overallStatus: health.overallStatus,
        completionPercentage: health.metrics.tasks.completionPercentage,
        openTasks: health.metrics.tasks.openTasks,
        overdueTasks: health.metrics.tasks.overdueTasks,
        blockedTasks: health.metrics.tasks.blockedTasks,
        atRiskMilestones: health.metrics.milestones.atRiskMilestones,
        lastActivityAt: health.metrics.activity.lastActivityAt,
        warningSignals: health.signalSummary.warning,
        criticalSignals: health.signalSummary.critical,
    })).sort((left, right) =>
        PROJECT_HEALTH_ORDER[left.overallStatus] -
            PROJECT_HEALTH_ORDER[right.overallStatus] ||
        left.name.localeCompare(right.name)
    );

    return {
        projectsEvaluated: projectContexts.length,
        healthy: projects.filter((project) =>
            project.overallStatus === "healthy").length,
        warning: projects.filter((project) =>
            project.overallStatus === "warning").length,
        atRisk: projects.filter((project) =>
            project.overallStatus === "at_risk").length,
        signalCounts: {
            total: warningSignals + criticalSignals,
            warning: warningSignals,
            critical: criticalSignals,
            byRule: bySignal,
        },
        projects,
    };
};


export const buildMilestoneRiskSummary = (projectContexts, evaluatedAt) => {
    const milestones = projectContexts.flatMap(({ project, milestones: rows }) =>
        rows.map((milestone) => ({ project, milestone }))
    );
    const riskSignals = projectContexts.flatMap(({ project, health }) =>
        health.signals
            .filter((signal) => signal.ruleId === "MILESTONE_AT_RISK")
            .map((signal) => ({ project, signal }))
    );
    const riskByMilestone = new Map(riskSignals.map(({ project, signal }) => [
        signal.evidence.milestoneId,
        { project, signal },
    ]));
    const openMilestones = milestones.filter(
        ({ milestone }) => milestone.status !== "completed"
    );
    const items = [...riskByMilestone.values()].map(({ project, signal }) => ({
        milestoneId: signal.evidence.milestoneId,
        title: signal.evidence.title,
        project: { _id: project._id, name: project.name },
        severity: signal.severity,
        dueDate: signal.evidence.dueDate,
        completionPercentage: signal.evidence.completionPercentage,
        openTaskCount: signal.evidence.openTaskCount,
        blockedTaskCount: signal.evidence.blockedTasks.length,
        overdueTaskCount: signal.evidence.overdueTasks.length,
        readyForCompletion: signal.evidence.readyForCompletion,
        message: signal.message,
    })).sort((left, right) =>
        severityRank(left.severity) - severityRank(right.severity) ||
        new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime() ||
        left.milestoneId.localeCompare(right.milestoneId)
    );
    const affectedProjects = new Set(items.map(
        (item) => idOf(item.project)
    ));

    return {
        total: milestones.length,
        open: openMilestones.length,
        completed: milestones.length - openMilestones.length,
        overdue: openMilestones.filter(({ milestone }) =>
            new Date(milestone.dueDate).getTime() < evaluatedAt.getTime()
        ).length,
        dueWithinSevenDays: openMilestones.filter(({ milestone }) => {
            const remaining = new Date(milestone.dueDate).getTime() -
                evaluatedAt.getTime();

            return remaining >= 0 && remaining <= 7 * DAY_IN_MILLISECONDS;
        }).length,
        atRisk: items.length,
        readyForCompletion: openMilestones.filter(
            ({ milestone }) => milestone.readyForCompletion
        ).length,
        affectedProjects: affectedProjects.size,
        items,
    };
};


export const buildBlockedWorkSummary = (projectContexts) => {
    const openTasks = projectContexts.flatMap(({ project, tasks }) =>
        tasks
            .filter((task) => task.status !== "completed")
            .map((task) => ({ project, task }))
    );
    const blockedTasks = openTasks.filter(({ task }) => task.isBlocked);
    const blockersById = new Map();

    for (const { project, task } of blockedTasks) {
        for (const blocker of task.blockedBy || []) {
            const blockerId = idOf(blocker);
            const current = blockersById.get(blockerId) || {
                taskId: blocker._id || blocker,
                title: blocker.title,
                status: blocker.status,
                project: { _id: project._id, name: project.name },
                directDependentCount: 0,
                dependentTaskIds: [],
            };

            current.directDependentCount += 1;
            current.dependentTaskIds.push(task._id);
            blockersById.set(blockerId, current);
        }
    }

    const topDirectBlockers = [...blockersById.values()]
        .sort((left, right) =>
            right.directDependentCount - left.directDependentCount ||
            left.title.localeCompare(right.title) ||
            idOf(left.taskId).localeCompare(idOf(right.taskId))
        )
        .slice(0, 10);
    const blockedWork = blockedTasks.map(({ project, task }) => ({
        taskId: task._id,
        title: task.title,
        project: { _id: project._id, name: project.name },
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate || null,
        milestoneId: task.milestone?._id || task.milestone || null,
        blockedBy: (task.blockedBy || []).map((blocker) => ({
            taskId: blocker._id || blocker,
            title: blocker.title,
            status: blocker.status,
        })),
    })).sort((left, right) =>
        (PRIORITY_ORDER[left.priority] ?? 99) -
            (PRIORITY_ORDER[right.priority] ?? 99) ||
        right.blockedBy.length - left.blockedBy.length ||
        left.title.localeCompare(right.title)
    ).slice(0, 10);

    return {
        openTasks: openTasks.length,
        blockedTasks: blockedTasks.length,
        blockedTaskRatio: percentage(blockedTasks.length, openTasks.length),
        projectsWithBlockedTasks: new Set(blockedTasks.map(
            ({ project }) => idOf(project)
        )).size,
        highOrUrgentBlockedTasks: blockedTasks.filter(({ task }) =>
            task.priority === "high" || task.priority === "urgent"
        ).length,
        uniqueDirectBlockers: blockersById.size,
        blockedWork,
        topDirectBlockers,
    };
};


export const buildWorkloadSummary = (workspaceWorkload) => {
    const attentionMembers = workspaceWorkload.flatMap((row) => {
        const attention = workloadAttentionState(row);

        if (!attention) {
            return [];
        }

        return [{
            workspaceMemberId: row.workspaceMemberId,
            user: compactUser(row.user),
            role: row.role,
            severity: attention.severity,
            attentionReason: attention.reason,
            weeklyCapacityHours: row.weeklyCapacityHours,
            activeTaskCount: row.activeTaskCount,
            assignedEstimatedHours: row.assignedEstimatedHours,
            unestimatedTaskCount: row.unestimatedTaskCount,
            capacityStatus: row.capacityStatus,
            utilizationPercentage: row.utilizationPercentage,
        }];
    }).sort((left, right) =>
        severityRank(left.severity) - severityRank(right.severity) ||
        (right.utilizationPercentage ?? -1) -
            (left.utilizationPercentage ?? -1) ||
        (left.user?.name || "").localeCompare(right.user?.name || "")
    );
    const configuredUtilizations = workspaceWorkload
        .map((row) => row.utilizationPercentage)
        .filter((value) => value !== null);

    return {
        totalMembers: workspaceWorkload.length,
        membersWithActiveWork: workspaceWorkload.filter(
            (row) => row.activeTaskCount > 0
        ).length,
        configuredCapacityMembers: workspaceWorkload.filter(
            (row) => row.capacityStatus === "configured"
        ).length,
        overloadedMembers: workspaceWorkload.filter((row) =>
            row.capacityStatus === "configured" &&
            row.utilizationPercentage > 100
        ).length,
        criticalOverloadMembers: workspaceWorkload.filter((row) =>
            row.capacityStatus === "configured" &&
            row.utilizationPercentage > 125
        ).length,
        missingCapacityMembersWithWork: workspaceWorkload.filter((row) =>
            row.activeTaskCount > 0 && row.capacityStatus === "missing"
        ).length,
        zeroCapacityMembersWithWork: workspaceWorkload.filter((row) =>
            row.activeTaskCount > 0 && row.capacityStatus === "unavailable"
        ).length,
        membersWithUnestimatedWork: workspaceWorkload.filter(
            (row) => row.hasUnestimatedWork
        ).length,
        totalAssignedEstimatedHours: roundToTwoDecimals(
            workspaceWorkload.reduce(
                (total, row) => total + row.assignedEstimatedHours,
                0
            )
        ),
        maximumUtilizationPercentage: configuredUtilizations.length === 0
            ? null
            : Math.max(...configuredUtilizations),
        attentionMembers,
    };
};


export const buildResourceConflictSummary = ({
    resources,
    allocationsInWindow,
    resourceConflictReport,
}) => {
    const conflictingAllocationIds = new Set();

    for (const entry of resourceConflictReport.conflicts) {
        for (const allocation of entry.affectedAllocations || []) {
            conflictingAllocationIds.add(idOf(allocation));
        }
    }

    const items = resourceConflictReport.conflicts.map(({
        resource,
        conflict,
        affectedAllocations,
    }) => ({
        resourceId: resource._id,
        name: resource.name,
        type: resource.type,
        availabilityStatus: resource.availabilityStatus,
        conflictReasons: conflict.conflictReasons,
        peakAllocatedQuantity: conflict.peakAllocatedQuantity,
        capacity: conflict.capacity,
        maximumExcessQuantity: conflict.maximumExcessQuantity,
        conflictWindowCount: conflict.conflictWindows.length,
        affectedAllocationCount: (affectedAllocations || []).length,
    })).sort((left, right) =>
        right.maximumExcessQuantity - left.maximumExcessQuantity ||
        left.name.localeCompare(right.name)
    );

    return {
        window: resourceConflictReport.window,
        totalResources: resources.length,
        available: resources.filter(
            (resource) => resource.availabilityStatus === "available"
        ).length,
        inMaintenance: resources.filter(
            (resource) => resource.availabilityStatus === "maintenance"
        ).length,
        unavailable: resources.filter(
            (resource) => resource.availabilityStatus === "unavailable"
        ).length,
        allocationsInWindow,
        conflictingResources: resourceConflictReport.conflictingResourceCount,
        conflictingAllocations: conflictingAllocationIds.size,
        conflictWindows: resourceConflictReport.conflicts.reduce(
            (total, entry) => total + entry.conflict.conflictWindows.length,
            0
        ),
        maximumExcessQuantity: resourceConflictReport.conflicts.reduce(
            (maximum, entry) => Math.max(
                maximum,
                entry.conflict.maximumExcessQuantity
            ),
            0
        ),
        items,
    };
};


export const buildOnboardingSummary = ({
    activeTemplate,
    onboardingProcesses,
}) => {
    const activeProcesses = onboardingProcesses.filter(
        (process) => process.status !== "completed"
    );
    const attentionProcesses = activeProcesses.flatMap((process) => {
        const reasons = [];

        if (process.isOverdue) {
            reasons.push("overdue_steps");
        }

        if (hasMissingSupervisor(process)) {
            reasons.push("missing_supervisor");
        }

        if (reasons.length === 0) {
            return [];
        }

        return [{
            processId: process._id,
            member: compactUser(process.member),
            supervisor: compactUser(process.supervisor),
            status: process.status,
            completionPercentage: process.completionPercentage,
            overdueSteps: process.overdueSteps,
            nextDueAt: process.nextDueAt,
            attentionReasons: reasons,
        }];
    }).sort((left, right) =>
        right.overdueSteps - left.overdueSteps ||
        dateTimestampOrInfinity(left.nextDueAt) -
            dateTimestampOrInfinity(right.nextDueAt) ||
        idOf(left.processId).localeCompare(idOf(right.processId))
    );

    return {
        activeTemplate: activeTemplate ? {
            exists: true,
            templateId: activeTemplate._id,
            name: activeTemplate.name,
            version: activeTemplate.version,
        } : {
            exists: false,
            templateId: null,
            name: null,
            version: null,
        },
        totalProcesses: onboardingProcesses.length,
        inProgress: onboardingProcesses.filter(
            (process) => process.status === "in_progress"
        ).length,
        overdue: onboardingProcesses.filter(
            (process) => process.status === "overdue"
        ).length,
        completed: onboardingProcesses.filter(
            (process) => process.status === "completed"
        ).length,
        overdueSteps: onboardingProcesses.reduce(
            (total, process) => total + process.overdueSteps,
            0
        ),
        missingSupervisor: activeProcesses.filter(hasMissingSupervisor).length,
        averageCompletionPercentage: onboardingProcesses.length === 0
            ? null
            : roundToTwoDecimals(onboardingProcesses.reduce(
                (total, process) => total + process.completionPercentage,
                0
            ) / onboardingProcesses.length),
        attentionProcesses,
    };
};


export const buildTopIssues = ({
    projectContexts,
    workspaceWorkload,
    resourceConflictReport,
    onboardingProcesses,
    issueLimit,
}) => {
    const allIssues = collapseIssues([
        ...normalizeProjectIssues(projectContexts),
        ...normalizeWorkloadIssues(workspaceWorkload),
        ...normalizeResourceIssues(resourceConflictReport),
        ...normalizeOnboardingIssues(onboardingProcesses),
    ]);
    const byCode = {};

    for (const issue of allIssues) {
        byCode[issue.code] = (byCode[issue.code] || 0) + 1;
    }

    return {
        topIssues: allIssues.slice(0, issueLimit),
        issueSummary: {
            total: allIssues.length,
            critical: allIssues.filter(
                (issue) => issue.severity === "critical"
            ).length,
            warning: allIssues.filter(
                (issue) => issue.severity === "warning"
            ).length,
            returned: Math.min(issueLimit, allIssues.length),
            byCode,
        },
    };
};


export const aggregateWorkspaceOperations = ({
    workspace,
    projectContexts,
    workspaceWorkload,
    resources,
    allocationsInWindow,
    resourceConflictReport,
    activeOnboardingTemplate,
    onboardingProcesses,
    evaluatedAt,
    issueLimit,
}) => {
    const projectHealth = buildProjectHealthSummary(projectContexts);
    const milestoneRisk = buildMilestoneRiskSummary(
        projectContexts,
        evaluatedAt
    );
    const blockedWork = buildBlockedWorkSummary(projectContexts);
    const workload = buildWorkloadSummary(workspaceWorkload);
    const resourceConflicts = buildResourceConflictSummary({
        resources,
        allocationsInWindow,
        resourceConflictReport,
    });
    const onboarding = buildOnboardingSummary({
        activeTemplate: activeOnboardingTemplate,
        onboardingProcesses,
    });
    const { topIssues, issueSummary } = buildTopIssues({
        projectContexts,
        workspaceWorkload,
        resourceConflictReport,
        onboardingProcesses,
        issueLimit,
    });
    const projectStatusCount = (status) => projectContexts.filter(
        ({ project }) => project.status === status
    ).length;
    const taskMetrics = projectContexts.map(({ health }) => health.metrics.tasks);

    return {
        workspace: {
            _id: workspace._id,
            name: workspace.name,
        },
        evaluatedAt,
        operationsRuleVersion: WORKSPACE_OPERATIONS_RULE_VERSION,
        projectHealthRuleVersion: PROJECT_HEALTH_RULE_VERSION,
        resourceConflictWindow: resourceConflictReport.window,
        summary: {
            members: {
                total: workload.totalMembers,
                withActiveWork: workload.membersWithActiveWork,
                overloaded: workload.overloadedMembers,
                missingCapacityWithWork: workload.missingCapacityMembersWithWork,
                zeroCapacityWithWork: workload.zeroCapacityMembersWithWork,
            },
            projects: {
                total: projectContexts.length,
                planning: projectStatusCount("planning"),
                active: projectStatusCount("active"),
                completed: projectStatusCount("completed"),
                healthy: projectHealth.healthy,
                warning: projectHealth.warning,
                atRisk: projectHealth.atRisk,
            },
            tasks: {
                total: taskMetrics.reduce(
                    (total, metrics) => total + metrics.totalTasks,
                    0
                ),
                open: blockedWork.openTasks,
                completed: taskMetrics.reduce(
                    (total, metrics) => total + metrics.completedTasks,
                    0
                ),
                overdue: taskMetrics.reduce(
                    (total, metrics) => total + metrics.overdueTasks,
                    0
                ),
                blocked: blockedWork.blockedTasks,
                unestimated: taskMetrics.reduce(
                    (total, metrics) => total + metrics.unestimatedTasks,
                    0
                ),
            },
            milestones: {
                total: milestoneRisk.total,
                open: milestoneRisk.open,
                completed: milestoneRisk.completed,
                overdue: milestoneRisk.overdue,
                atRisk: milestoneRisk.atRisk,
                readyForCompletion: milestoneRisk.readyForCompletion,
            },
            resources: {
                total: resourceConflicts.totalResources,
                unavailable: resourceConflicts.unavailable,
                inMaintenance: resourceConflicts.inMaintenance,
                conflicting: resourceConflicts.conflictingResources,
            },
            onboarding: {
                total: onboarding.totalProcesses,
                inProgress: onboarding.inProgress,
                overdue: onboarding.overdue,
                completed: onboarding.completed,
            },
        },
        projectHealth,
        milestoneRisk,
        blockedWork,
        workload,
        resourceConflicts,
        onboarding,
        issueSummary,
        topIssues,
    };
};
