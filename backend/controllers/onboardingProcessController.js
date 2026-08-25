import { OnboardingProcess } from "../models/onboardingProcessModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import logActivity from "../utils/logActivity.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import {
    assertCanReadOnboardingProcess,
    assertCanUpdateOnboardingStep,
    onboardingProcessWithProgress,
    transitionOnboardingStepStatus,
} from "../services/onboardingProgressService.js";
import {
    buildActiveOnboardingProcessScope,
    createOnboardingProcessForMembership,
    findWorkspaceMembership,
    getMyWorkspaceOnboardingProcess,
    getWorkspaceOnboardingProcessById,
    idsMatch,
    listWorkspaceOnboardingProcesses,
    validateOnboardingSupervisor,
} from "../services/onboardingService.js";
import {
    createOnboardingProcessSchema,
    onboardingProcessListQuerySchema,
    updateOnboardingStepStatusSchema,
    updateOnboardingSupervisorSchema,
    workspaceOnboardingParamsSchema,
    workspaceOnboardingProcessParamsSchema,
    workspaceOnboardingStepParamsSchema,
} from "../validations/onboardingValidation.js";


const parseOrThrow = (schema, value) => {
    const result = schema.safeParse(value);

    if (!result.success) {
        throwValidationError(result);
    }

    return result.data;
};


export const createOnboardingProcess = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        workspaceOnboardingParamsSchema,
        req.params
    );
    const input = parseOrThrow(createOnboardingProcessSchema, req.body);
    const membership = await findWorkspaceMembership(
        workspaceId,
        input.membershipId
    );
    const supervisorWasProvided = Object.prototype.hasOwnProperty.call(
        input,
        "supervisorId"
    );
    const supervisorId = supervisorWasProvided
        ? input.supervisorId
        : req.user._id;

    await validateOnboardingSupervisor(workspaceId, supervisorId);

    const process = await createOnboardingProcessForMembership({
        workspaceId,
        membership,
        memberId: membership.user,
        supervisorId,
        startedAt: new Date(),
        createdBy: req.user._id,
    });

    if (!process) {
        throw new ApiError(
            409,
            "Create an active onboarding template before starting a process."
        );
    }

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "ONBOARDING_PROCESS_STARTED",
        metadata: {
            processId: process._id,
            membershipId: membership._id,
            memberId: membership.user,
            supervisorId: process.supervisor,
            templateId: process.template,
            templateVersion: process.templateVersion,
            source: "manual",
        },
    });

    res.status(201).json({
        success: true,
        message: "Onboarding process created successfully.",
        process: onboardingProcessWithProgress(process, new Date()),
    });
});


export const getOnboardingProcesses = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        workspaceOnboardingParamsSchema,
        req.params
    );
    const filters = parseOrThrow(onboardingProcessListQuerySchema, req.query);
    const evaluatedAt = new Date();
    const processes = await listWorkspaceOnboardingProcesses({
        workspaceId,
        filters,
        evaluatedAt,
    });

    res.status(200).json({
        success: true,
        evaluatedAt,
        processes,
    });
});


export const getMyOnboardingProcess = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        workspaceOnboardingParamsSchema,
        req.params
    );
    const process = await getMyWorkspaceOnboardingProcess({
        workspaceId,
        memberId: req.user._id,
        evaluatedAt: new Date(),
    });

    res.status(200).json({
        success: true,
        process,
    });
});


export const getOnboardingProcessById = asyncHandler(async (req, res) => {
    const { workspaceId, processId } = parseOrThrow(
        workspaceOnboardingProcessParamsSchema,
        req.params
    );
    const process = await getWorkspaceOnboardingProcessById({
        workspaceId,
        processId,
        evaluatedAt: new Date(),
    });

    assertCanReadOnboardingProcess({
        process,
        actorId: req.user._id,
        workspaceRole: req.workspaceMembership.role,
    });

    res.status(200).json({
        success: true,
        process,
    });
});


export const updateOnboardingSupervisor = asyncHandler(async (req, res) => {
    const { workspaceId, processId } = parseOrThrow(
        workspaceOnboardingProcessParamsSchema,
        req.params
    );
    const { supervisorId } = parseOrThrow(
        updateOnboardingSupervisorSchema,
        req.body
    );
    const process = await OnboardingProcess.findOne(
        buildActiveOnboardingProcessScope(workspaceId, processId)
    );

    if (!process) {
        throw new ApiError(404, "Onboarding process not found in this workspace.");
    }

    await validateOnboardingSupervisor(workspaceId, supervisorId);
    const previousSupervisor = process.supervisor;
    const changed = !idsMatch(previousSupervisor, supervisorId);

    if (changed) {
        process.supervisor = supervisorId;
        await process.save();

        await logActivity({
            workspace: workspaceId,
            actor: req.user._id,
            action: "ONBOARDING_SUPERVISOR_UPDATED",
            metadata: {
                processId: process._id,
                memberId: process.member,
                previousSupervisor,
                newSupervisor: process.supervisor,
            },
        });
    }

    res.status(200).json({
        success: true,
        message: changed
            ? "Onboarding supervisor updated successfully."
            : "Onboarding supervisor was already set to this value.",
        process: onboardingProcessWithProgress(process, new Date()),
    });
});


export const updateOnboardingStepStatus = asyncHandler(async (req, res) => {
    const { workspaceId, processId, stepId } = parseOrThrow(
        workspaceOnboardingStepParamsSchema,
        req.params
    );
    const { status } = parseOrThrow(
        updateOnboardingStepStatusSchema,
        req.body
    );
    const process = await OnboardingProcess.findOne(
        buildActiveOnboardingProcessScope(workspaceId, processId)
    );

    if (!process) {
        throw new ApiError(404, "Onboarding process not found in this workspace.");
    }

    const step = process.steps.id(stepId);

    if (!step) {
        throw new ApiError(404, "Onboarding step not found in this process.");
    }

    assertCanUpdateOnboardingStep({
        process,
        step,
        actorId: req.user._id,
        workspaceRole: req.workspaceMembership.role,
    });

    const changedAt = new Date();
    const transition = transitionOnboardingStepStatus({
        process,
        stepId,
        status,
        actorId: req.user._id,
        changedAt,
    });

    if (transition.changed) {
        const nextStep = transition.process.steps.find(
            (candidate) => idsMatch(candidate, stepId)
        );

        step.completedAt = nextStep.completedAt;
        step.completedBy = nextStep.completedBy;
        process.completedAt = transition.process.completedAt;
        await process.save();

        await logActivity({
            workspace: workspaceId,
            actor: req.user._id,
            action: "ONBOARDING_STEP_STATUS_CHANGED",
            metadata: {
                processId: process._id,
                memberId: process.member,
                stepId: step._id,
                stepTitle: step.title,
                newStatus: status,
                changedAt,
            },
        });

        if (transition.processCompleted) {
            await logActivity({
                workspace: workspaceId,
                actor: req.user._id,
                action: "ONBOARDING_PROCESS_COMPLETED",
                metadata: {
                    processId: process._id,
                    memberId: process.member,
                    completedAt: process.completedAt,
                },
            });
        }

        if (transition.processReopened) {
            await logActivity({
                workspace: workspaceId,
                actor: req.user._id,
                action: "ONBOARDING_PROCESS_REOPENED",
                metadata: {
                    processId: process._id,
                    memberId: process.member,
                    reopenedStepId: step._id,
                },
            });
        }
    }

    res.status(200).json({
        success: true,
        message: transition.changed
            ? `Onboarding step marked ${status}.`
            : `Onboarding step is already ${status}.`,
        process: onboardingProcessWithProgress(process, new Date()),
    });
});
