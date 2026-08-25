import ApiError from "../errors/ApiError.js";


export const ONBOARDING_DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const asPlainObject = (value) => typeof value?.toObject === "function"
    ? value.toObject()
    : value;


const percentage = (completed, total) => total === 0
    ? 0
    : Number(((completed / total) * 100).toFixed(2));


export const buildOnboardingProcessSnapshot = ({
    template,
    membership,
    memberId,
    supervisorId = null,
    startedAt,
    createdBy,
}) => {
    const templateObject = asPlainObject(template);
    const membershipObject = asPlainObject(membership);
    const processStart = new Date(startedAt);

    return {
        workspace: membershipObject.workspace,
        membership: membershipObject._id,
        member: memberId,
        template: templateObject._id,
        templateVersion: templateObject.version,
        templateName: templateObject.name,
        supervisor: supervisorId,
        startedAt: processStart,
        completedAt: null,
        steps: templateObject.steps.map((step, index) => {
            const stepObject = asPlainObject(step);

            return {
                templateStepId: stepObject._id,
                position: index + 1,
                title: stepObject.title,
                description: stepObject.description || "",
                dueAfterDays: stepObject.dueAfterDays,
                dueAt: new Date(
                    processStart.getTime() +
                        stepObject.dueAfterDays * ONBOARDING_DAY_IN_MILLISECONDS
                ),
                responsibleParty: stepObject.responsibleParty || "member",
                completedAt: null,
                completedBy: null,
            };
        }),
        createdBy,
    };
};


export const calculateOnboardingProgress = (
    process,
    evaluatedAt = new Date()
) => {
    const processObject = asPlainObject(process);
    const steps = processObject.steps || [];
    const decoratedSteps = steps.map((step) => {
        const stepObject = asPlainObject(step);
        const isOverdue = !stepObject.completedAt &&
            new Date(stepObject.dueAt).getTime() < evaluatedAt.getTime();

        return {
            ...stepObject,
            isOverdue,
            responsibleUser: stepObject.responsibleParty === "supervisor"
                ? processObject.supervisor || null
                : processObject.member,
        };
    });
    const totalSteps = decoratedSteps.length;
    const completedSteps = decoratedSteps.filter(
        (step) => Boolean(step.completedAt)
    ).length;
    const incompleteSteps = decoratedSteps.filter(
        (step) => !step.completedAt
    );
    const overdueSteps = decoratedSteps.filter(
        (step) => step.isOverdue
    ).length;
    const nextDueAt = incompleteSteps.length === 0
        ? null
        : new Date(Math.min(
            ...incompleteSteps.map((step) => new Date(step.dueAt).getTime())
        ));
    const isComplete = totalSteps > 0 && completedSteps === totalSteps;
    const status = isComplete
        ? "completed"
        : overdueSteps > 0
            ? "overdue"
            : "in_progress";

    return {
        totalSteps,
        completedSteps,
        remainingSteps: totalSteps - completedSteps,
        completionPercentage: percentage(completedSteps, totalSteps),
        overdueSteps,
        isOverdue: !isComplete && overdueSteps > 0,
        nextDueAt,
        status,
        steps: decoratedSteps,
    };
};


export const onboardingProcessWithProgress = (
    process,
    evaluatedAt = new Date()
) => {
    const processObject = asPlainObject(process);
    const progress = calculateOnboardingProgress(processObject, evaluatedAt);

    return {
        ...processObject,
        steps: progress.steps,
        totalSteps: progress.totalSteps,
        completedSteps: progress.completedSteps,
        remainingSteps: progress.remainingSteps,
        completionPercentage: progress.completionPercentage,
        overdueSteps: progress.overdueSteps,
        isOverdue: progress.isOverdue,
        nextDueAt: progress.nextDueAt,
        status: progress.status,
        evaluatedAt,
    };
};


export const transitionOnboardingStepStatus = ({
    process,
    stepId,
    status,
    actorId,
    changedAt = new Date(),
}) => {
    const processObject = asPlainObject(process);
    const normalizedStepId = idOf(stepId);
    const stepIndex = processObject.steps.findIndex(
        (step) => idOf(step) === normalizedStepId
    );

    if (stepIndex < 0) {
        throw new ApiError(404, "Onboarding step not found in this process.");
    }

    const targetStep = asPlainObject(processObject.steps[stepIndex]);
    const currentlyCompleted = Boolean(targetStep.completedAt);
    const shouldBeCompleted = status === "completed";

    if (currentlyCompleted === shouldBeCompleted) {
        return {
            changed: false,
            process: processObject,
            processCompleted: false,
            processReopened: false,
        };
    }

    const previousProcessCompleted = Boolean(processObject.completedAt);
    const steps = processObject.steps.map((step, index) => {
        const stepObject = asPlainObject(step);

        if (index !== stepIndex) {
            return stepObject;
        }

        return {
            ...stepObject,
            completedAt: shouldBeCompleted ? changedAt : null,
            completedBy: shouldBeCompleted ? actorId : null,
        };
    });
    const allStepsCompleted = steps.length > 0 && steps.every(
        (step) => Boolean(step.completedAt)
    );
    const completedAt = allStepsCompleted
        ? processObject.completedAt || changedAt
        : null;

    return {
        changed: true,
        process: {
            ...processObject,
            steps,
            completedAt,
        },
        processCompleted: !previousProcessCompleted && Boolean(completedAt),
        processReopened: previousProcessCompleted && !completedAt,
    };
};


export const assertCanReadOnboardingProcess = ({
    process,
    actorId,
    workspaceRole,
}) => {
    if (workspaceRole === "owner" || workspaceRole === "admin" ||
        idOf(process.member) === idOf(actorId) ||
        idOf(process.supervisor) === idOf(actorId)) {
        return;
    }

    throw new ApiError(403, "You cannot view this onboarding process.");
};


export const assertCanUpdateOnboardingStep = ({
    process,
    step,
    actorId,
    workspaceRole,
}) => {
    if (workspaceRole === "owner" || workspaceRole === "admin") {
        return;
    }

    const actorIsResponsibleMember = step.responsibleParty === "member" &&
        idOf(process.member) === idOf(actorId);
    const actorIsResponsibleSupervisor =
        step.responsibleParty === "supervisor" &&
        idOf(process.supervisor) === idOf(actorId);

    if (actorIsResponsibleMember || actorIsResponsibleSupervisor) {
        return;
    }

    throw new ApiError(
        403,
        "Only the responsible member, supervisor, owner, or admin can update this step."
    );
};
