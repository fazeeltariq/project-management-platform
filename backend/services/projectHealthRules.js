import { DAY_IN_MILLISECONDS } from "./projectHealthMetrics.js";


export const PROJECT_HEALTH_RULE_VERSION = "project-health-v1";

export const PROJECT_HEALTH_THRESHOLDS = Object.freeze({
    overdueTaskCriticalRatio: 25,
    overdueTaskCriticalDays: 7,
    blockedTaskWarningRatio: 25,
    blockedTaskCriticalRatio: 50,
    milestoneRiskWindowDays: 7,
    overloadWarningPercentage: 100,
    overloadCriticalPercentage: 125,
    unestimatedWarningRatio: 20,
    stalledWarningDays: 7,
    stalledCriticalDays: 14,
});


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const taskEvidence = (task, evaluatedAt) => ({
    taskId: idOf(task),
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate || null,
    daysOverdue: task.dueDate && new Date(task.dueDate).getTime() < evaluatedAt.getTime()
        ? Math.floor(
            (evaluatedAt.getTime() - new Date(task.dueDate).getTime()) /
                DAY_IN_MILLISECONDS
        )
        : 0,
    assignee: task.assignedTo || null,
    milestoneId: idOf(task.milestone),
});


const projectTasksForUser = (tasks, user) => tasks.filter(
    (task) => task.status !== "completed" && idOf(task.assignedTo) === idOf(user)
);


export const evaluateOverdueTasksRule = (context) => {
    const overdueTasks = context.tasks.filter(
        (task) => task.status !== "completed" &&
            task.dueDate &&
            new Date(task.dueDate).getTime() < context.evaluatedAt.getTime()
    );

    if (overdueTasks.length === 0) {
        return [];
    }

    const hasUrgentTask = overdueTasks.some((task) => task.priority === "urgent");
    const hasSevenDayOverdueTask = overdueTasks.some(
        (task) => context.evaluatedAt.getTime() - new Date(task.dueDate).getTime() >=
            PROJECT_HEALTH_THRESHOLDS.overdueTaskCriticalDays * DAY_IN_MILLISECONDS
    );
    const criticalReasons = [];

    if (context.metrics.tasks.overdueTaskRatio >=
        PROJECT_HEALTH_THRESHOLDS.overdueTaskCriticalRatio) {
        criticalReasons.push("overdue_ratio");
    }

    if (hasUrgentTask) {
        criticalReasons.push("urgent_task");
    }

    if (hasSevenDayOverdueTask) {
        criticalReasons.push("seven_days_overdue");
    }

    const severity = criticalReasons.length > 0 ? "critical" : "warning";

    return [{
        ruleId: "OVERDUE_TASKS",
        severity,
        message: `${overdueTasks.length} of ${context.metrics.tasks.openTasks} open tasks are overdue (${context.metrics.tasks.overdueTaskRatio}%).`,
        condition: {
            trigger: "overdueTasks > 0",
            criticalWhen: {
                overdueTaskRatioAtLeast:
                    PROJECT_HEALTH_THRESHOLDS.overdueTaskCriticalRatio,
                urgentTaskExists: true,
                taskOverdueDaysAtLeast:
                    PROJECT_HEALTH_THRESHOLDS.overdueTaskCriticalDays,
            },
            actual: {
                overdueTasks: overdueTasks.length,
                overdueTaskRatio: context.metrics.tasks.overdueTaskRatio,
                criticalReasons,
            },
        },
        evidence: {
            openTaskCount: context.metrics.tasks.openTasks,
            overdueTaskCount: overdueTasks.length,
            overdueTaskRatio: context.metrics.tasks.overdueTaskRatio,
            tasks: overdueTasks.map((task) => taskEvidence(task, context.evaluatedAt)),
        },
    }];
};


export const evaluateBlockedTaskRatioRule = (context) => {
    const ratio = context.metrics.tasks.blockedTaskRatio;

    if (ratio < PROJECT_HEALTH_THRESHOLDS.blockedTaskWarningRatio) {
        return [];
    }

    const blockedTasks = context.tasks.filter(
        (task) => task.status !== "completed" && task.isBlocked
    );
    const severity = ratio >= PROJECT_HEALTH_THRESHOLDS.blockedTaskCriticalRatio
        ? "critical"
        : "warning";

    return [{
        ruleId: "HIGH_BLOCKED_TASK_RATIO",
        severity,
        message: `${blockedTasks.length} of ${context.metrics.tasks.openTasks} open tasks are blocked (${ratio}%).`,
        condition: {
            metric: "blockedTaskRatio",
            warningThreshold: PROJECT_HEALTH_THRESHOLDS.blockedTaskWarningRatio,
            criticalThreshold: PROJECT_HEALTH_THRESHOLDS.blockedTaskCriticalRatio,
            actual: ratio,
        },
        evidence: {
            openTaskCount: context.metrics.tasks.openTasks,
            blockedTaskCount: blockedTasks.length,
            blockedTaskRatio: ratio,
            tasks: blockedTasks.map((task) => ({
                ...taskEvidence(task, context.evaluatedAt),
                blockedBy: (task.blockedBy || []).map((dependency) => ({
                    taskId: idOf(dependency),
                    title: dependency.title,
                    status: dependency.status,
                })),
            })),
        },
    }];
};


export const evaluateMilestoneRiskRule = (context) => {
    const signals = [];

    for (const milestone of context.milestones) {
        if (milestone.status === "completed") {
            continue;
        }

        const dueTime = new Date(milestone.dueDate).getTime();
        const timeUntilDue = dueTime - context.evaluatedAt.getTime();
        const isOverdue = timeUntilDue < 0;
        const isDueWithinSevenDays = timeUntilDue >= 0 &&
            timeUntilDue <= PROJECT_HEALTH_THRESHOLDS.milestoneRiskWindowDays *
                DAY_IN_MILLISECONDS;

        if (!isOverdue && (!isDueWithinSevenDays || milestone.readyForCompletion)) {
            continue;
        }

        const linkedOpenTasks = milestone.tasks.filter(
            (task) => task.status !== "completed"
        );
        const blockedTasks = linkedOpenTasks.filter((task) => task.isBlocked);
        const overdueTasks = linkedOpenTasks.filter(
            (task) => task.dueDate &&
                new Date(task.dueDate).getTime() < context.evaluatedAt.getTime()
        );
        const severity = isOverdue || blockedTasks.length > 0 || overdueTasks.length > 0
            ? "critical"
            : "warning";
        const daysUntilDue = Number(
            (timeUntilDue / DAY_IN_MILLISECONDS).toFixed(2)
        );

        signals.push({
            ruleId: "MILESTONE_AT_RISK",
            severity,
            message: isOverdue
                ? `Milestone "${milestone.title}" is overdue and incomplete.`
                : `Milestone "${milestone.title}" is due within seven days and is not ready for completion.`,
            condition: {
                overdue: isOverdue,
                riskWindowDays: PROJECT_HEALTH_THRESHOLDS.milestoneRiskWindowDays,
                daysUntilDue,
                hasBlockedTasks: blockedTasks.length > 0,
                hasOverdueTasks: overdueTasks.length > 0,
                readyForCompletion: milestone.readyForCompletion,
            },
            evidence: {
                milestoneId: idOf(milestone),
                title: milestone.title,
                dueDate: milestone.dueDate,
                daysUntilDue,
                totalTasks: milestone.totalTasks,
                completedTasks: milestone.completedTasks,
                completionPercentage: milestone.completionPercentage,
                readyForCompletion: milestone.readyForCompletion,
                openTaskCount: linkedOpenTasks.length,
                blockedTasks: blockedTasks.map((task) => ({
                    ...taskEvidence(task, context.evaluatedAt),
                    blockedBy: (task.blockedBy || []).map((dependency) => ({
                        taskId: idOf(dependency),
                        title: dependency.title,
                        status: dependency.status,
                    })),
                })),
                overdueTasks: overdueTasks.map(
                    (task) => taskEvidence(task, context.evaluatedAt)
                ),
            },
        });
    }

    return signals;
};


export const evaluateMemberOverloadRule = (context) => {
    const workspaceRowsByUser = new Map(
        context.workspaceWorkload.map((row) => [idOf(row.user), row])
    );
    const signals = [];

    for (const projectRow of context.projectWorkload) {
        if (projectRow.activeTaskCount === 0) {
            continue;
        }

        const workspaceRow = workspaceRowsByUser.get(idOf(projectRow.user));

        if (!workspaceRow ||
            workspaceRow.capacityStatus !== "configured" ||
            workspaceRow.utilizationPercentage <=
                PROJECT_HEALTH_THRESHOLDS.overloadWarningPercentage) {
            continue;
        }

        const severity = workspaceRow.utilizationPercentage >
            PROJECT_HEALTH_THRESHOLDS.overloadCriticalPercentage
            ? "critical"
            : "warning";
        const contributingTasks = projectTasksForUser(
            context.tasks,
            projectRow.user
        );

        signals.push({
            ruleId: "MEMBER_OVERLOADED",
            severity,
            message: `${workspaceRow.user.name} has ${workspaceRow.assignedEstimatedHours} known assigned hours against ${workspaceRow.weeklyCapacityHours} weekly hours (${workspaceRow.utilizationPercentage}%).`,
            condition: {
                metric: "workspaceUtilizationPercentage",
                warningAbove: PROJECT_HEALTH_THRESHOLDS.overloadWarningPercentage,
                criticalAbove: PROJECT_HEALTH_THRESHOLDS.overloadCriticalPercentage,
                actual: workspaceRow.utilizationPercentage,
            },
            evidence: {
                workspaceMemberId: idOf(workspaceRow.workspaceMemberId),
                user: workspaceRow.user,
                weeklyCapacityHours: workspaceRow.weeklyCapacityHours,
                workspaceAssignedEstimatedHours:
                    workspaceRow.assignedEstimatedHours,
                projectAssignedEstimatedHours:
                    projectRow.assignedEstimatedHours,
                workspaceUtilizationPercentage:
                    workspaceRow.utilizationPercentage,
                workspaceUnestimatedTaskCount:
                    workspaceRow.unestimatedTaskCount,
                projectUnestimatedTaskCount:
                    projectRow.unestimatedTaskCount,
                projectTasks: contributingTasks.map(
                    (task) => taskEvidence(task, context.evaluatedAt)
                ),
            },
        });
    }

    return signals;
};


export const evaluateMemberCapacityConflictRule = (context) => {
    const signals = [];

    for (const projectRow of context.projectWorkload) {
        if (projectRow.activeTaskCount === 0 ||
            projectRow.capacityStatus === "configured") {
            continue;
        }

        const severity = projectRow.capacityStatus === "unavailable"
            ? "critical"
            : "warning";
        const contributingTasks = projectTasksForUser(
            context.tasks,
            projectRow.user
        );

        signals.push({
            ruleId: "MEMBER_CAPACITY_CONFLICT",
            severity,
            message: projectRow.capacityStatus === "unavailable"
                ? `${projectRow.user.name} has active assigned work but zero weekly capacity.`
                : `${projectRow.user.name} has active assigned work but no configured weekly capacity.`,
            condition: {
                activeAssignedTasksGreaterThan: 0,
                capacityStatus: projectRow.capacityStatus,
            },
            evidence: {
                workspaceMemberId: idOf(projectRow.workspaceMemberId),
                user: projectRow.user,
                weeklyCapacityHours: projectRow.weeklyCapacityHours,
                capacityStatus: projectRow.capacityStatus,
                activeTaskCount: projectRow.activeTaskCount,
                assignedEstimatedHours: projectRow.assignedEstimatedHours,
                unestimatedTaskCount: projectRow.unestimatedTaskCount,
                projectTasks: contributingTasks.map(
                    (task) => taskEvidence(task, context.evaluatedAt)
                ),
            },
        });
    }

    return signals;
};


export const evaluateUnestimatedWorkRule = (context) => {
    const unestimatedTasks = context.tasks.filter(
        (task) => task.status !== "completed" &&
            (task.estimatedHours === null || task.estimatedHours === undefined)
    );
    const hasHighPriorityTask = unestimatedTasks.some(
        (task) => task.priority === "high" || task.priority === "urgent"
    );

    if (context.metrics.tasks.unestimatedTaskRatio <
        PROJECT_HEALTH_THRESHOLDS.unestimatedWarningRatio &&
        !hasHighPriorityTask) {
        return [];
    }

    if (unestimatedTasks.length === 0) {
        return [];
    }

    return [{
        ruleId: "UNESTIMATED_WORK",
        severity: "warning",
        message: `${unestimatedTasks.length} of ${context.metrics.tasks.openTasks} open tasks are missing effort estimates (${context.metrics.tasks.unestimatedTaskRatio}%).`,
        condition: {
            metric: "unestimatedTaskRatio",
            warningThreshold: PROJECT_HEALTH_THRESHOLDS.unestimatedWarningRatio,
            actual: context.metrics.tasks.unestimatedTaskRatio,
            highOrUrgentUnestimatedTaskExists: hasHighPriorityTask,
        },
        evidence: {
            openTaskCount: context.metrics.tasks.openTasks,
            unestimatedTaskCount: unestimatedTasks.length,
            unestimatedTaskRatio: context.metrics.tasks.unestimatedTaskRatio,
            tasks: unestimatedTasks.map(
                (task) => taskEvidence(task, context.evaluatedAt)
            ),
        },
    }];
};


export const evaluateProjectStalledRule = (context) => {
    const hasUnfinishedWork = context.metrics.tasks.openTasks > 0 ||
        context.metrics.milestones.openMilestones > 0;

    if (context.project.status !== "active" ||
        !hasUnfinishedWork ||
        context.metrics.activity.inactiveDays <
            PROJECT_HEALTH_THRESHOLDS.stalledWarningDays) {
        return [];
    }

    const severity = context.metrics.activity.inactiveDays >=
        PROJECT_HEALTH_THRESHOLDS.stalledCriticalDays
        ? "critical"
        : "warning";

    return [{
        ruleId: "PROJECT_STALLED",
        severity,
        message: `Project has unfinished work and no recorded activity for ${context.metrics.activity.inactiveDays} days.`,
        condition: {
            projectStatus: context.project.status,
            warningDays: PROJECT_HEALTH_THRESHOLDS.stalledWarningDays,
            criticalDays: PROJECT_HEALTH_THRESHOLDS.stalledCriticalDays,
            actualInactiveDays: context.metrics.activity.inactiveDays,
        },
        evidence: {
            lastActivityAt: context.metrics.activity.lastActivityAt,
            activitySource: context.metrics.activity.activitySource,
            inactiveDays: context.metrics.activity.inactiveDays,
            openTaskCount: context.metrics.tasks.openTasks,
            openMilestoneCount: context.metrics.milestones.openMilestones,
        },
    }];
};


export const deriveOverallProjectHealth = (signals) => {
    if (signals.some((signal) => signal.severity === "critical")) {
        return "at_risk";
    }

    if (signals.length > 0) {
        return "warning";
    }

    return "healthy";
};


export const evaluateProjectHealthRules = (context) => [
    ...evaluateOverdueTasksRule(context),
    ...evaluateBlockedTaskRatioRule(context),
    ...evaluateMilestoneRiskRule(context),
    ...evaluateMemberOverloadRule(context),
    ...evaluateMemberCapacityConflictRule(context),
    ...evaluateUnestimatedWorkRule(context),
    ...evaluateProjectStalledRule(context),
];
