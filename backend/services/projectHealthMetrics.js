export const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;


const roundToTwoDecimals = (value) => Number(value.toFixed(2));


const percentage = (numerator, denominator) => denominator === 0
    ? 0
    : roundToTwoDecimals((numerator / denominator) * 100);


const completionPercentage = (completed, total) => total === 0
    ? null
    : percentage(completed, total);


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


export const calculateTaskHealthMetrics = (tasks, evaluatedAt) => {
    const openTasks = tasks.filter((task) => task.status !== "completed");
    const completedTasks = tasks.filter((task) => task.status === "completed");
    const overdueTasks = openTasks.filter(
        (task) => task.dueDate && new Date(task.dueDate).getTime() < evaluatedAt.getTime()
    );
    const blockedTasks = openTasks.filter((task) => task.isBlocked);
    const unestimatedTasks = openTasks.filter(
        (task) => task.estimatedHours === null || task.estimatedHours === undefined
    );
    const urgentOpenTasks = openTasks.filter((task) => task.priority === "urgent");

    return {
        totalTasks: tasks.length,
        openTasks: openTasks.length,
        completedTasks: completedTasks.length,
        completionPercentage: completionPercentage(completedTasks.length, tasks.length),
        overdueTasks: overdueTasks.length,
        overdueTaskRatio: percentage(overdueTasks.length, openTasks.length),
        blockedTasks: blockedTasks.length,
        blockedTaskRatio: percentage(blockedTasks.length, openTasks.length),
        unestimatedTasks: unestimatedTasks.length,
        unestimatedTaskRatio: percentage(unestimatedTasks.length, openTasks.length),
        urgentOpenTasks: urgentOpenTasks.length,
    };
};


export const calculateMilestoneHealthMetrics = (milestones, evaluatedAt) => {
    const openMilestones = milestones.filter(
        (milestone) => milestone.status !== "completed"
    );
    const completedMilestones = milestones.filter(
        (milestone) => milestone.status === "completed"
    );
    const overdueMilestones = openMilestones.filter(
        (milestone) => new Date(milestone.dueDate).getTime() < evaluatedAt.getTime()
    );
    const dueWithinSevenDays = openMilestones.filter((milestone) => {
        const remainingTime = new Date(milestone.dueDate).getTime() - evaluatedAt.getTime();

        return remainingTime >= 0 && remainingTime <= 7 * DAY_IN_MILLISECONDS;
    });

    return {
        totalMilestones: milestones.length,
        openMilestones: openMilestones.length,
        completedMilestones: completedMilestones.length,
        completionPercentage: completionPercentage(
            completedMilestones.length,
            milestones.length
        ),
        overdueMilestones: overdueMilestones.length,
        dueWithinSevenDays: dueWithinSevenDays.length,
        atRiskMilestones: 0,
    };
};


export const calculateWorkloadHealthMetrics = ({
    projectWorkload,
    workspaceWorkload,
}) => {
    const workspaceWorkloadByUser = new Map(
        workspaceWorkload.map((row) => [idOf(row.user), row])
    );
    const contributingMembers = projectWorkload.filter(
        (row) => row.activeTaskCount > 0
    );
    const contributingWorkspaceRows = contributingMembers
        .map((row) => workspaceWorkloadByUser.get(idOf(row.user)))
        .filter(Boolean);
    const configuredUtilizations = contributingWorkspaceRows
        .map((row) => row.utilizationPercentage)
        .filter((value) => value !== null);

    return {
        projectAssignedEstimatedHours: roundToTwoDecimals(
            projectWorkload.reduce(
                (total, row) => total + row.assignedEstimatedHours,
                0
            )
        ),
        projectUnestimatedAssignedTasks: projectWorkload.reduce(
            (total, row) => total + row.unestimatedTaskCount,
            0
        ),
        projectMemberCount: projectWorkload.length,
        overloadedMemberCount: contributingWorkspaceRows.filter(
            (row) => row.capacityStatus === "configured" &&
                row.utilizationPercentage > 100
        ).length,
        zeroCapacityAssignedMemberCount: contributingMembers.filter(
            (row) => row.capacityStatus === "unavailable"
        ).length,
        missingCapacityAssignedMemberCount: contributingMembers.filter(
            (row) => row.capacityStatus === "missing"
        ).length,
        maximumWorkspaceUtilizationPercentage:
            configuredUtilizations.length === 0
                ? null
                : Math.max(...configuredUtilizations),
    };
};


export const calculateScheduleMetrics = (project, evaluatedAt) => {
    if (!project.dueDate) {
        return {
            projectDueDate: null,
            projectIsOverdue: false,
            daysUntilProjectDue: null,
        };
    }

    const dueDate = new Date(project.dueDate);

    return {
        projectDueDate: dueDate,
        projectIsOverdue:
            project.status !== "completed" && dueDate.getTime() < evaluatedAt.getTime(),
        daysUntilProjectDue: roundToTwoDecimals(
            (dueDate.getTime() - evaluatedAt.getTime()) / DAY_IN_MILLISECONDS
        ),
    };
};


export const calculateActivityMetrics = ({
    lastActivityAt,
    activitySource,
    evaluatedAt,
}) => ({
    lastActivityAt,
    activitySource,
    inactiveDays: roundToTwoDecimals(
        Math.max(0, evaluatedAt.getTime() - new Date(lastActivityAt).getTime()) /
            DAY_IN_MILLISECONDS
    ),
});
