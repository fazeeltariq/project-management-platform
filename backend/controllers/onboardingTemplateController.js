import { OnboardingTemplate } from "../models/onboardingTemplateModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import logActivity from "../utils/logActivity.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import {
    buildActiveOnboardingTemplateScope,
    buildWorkspaceActiveTemplateScope,
    nextOnboardingTemplateVersion,
} from "../services/onboardingService.js";
import {
    createOnboardingTemplateSchema,
    updateOnboardingTemplateSchema,
    workspaceOnboardingParamsSchema,
    workspaceOnboardingTemplateParamsSchema,
} from "../validations/onboardingValidation.js";


const parseOrThrow = (schema, value) => {
    const result = schema.safeParse(value);

    if (!result.success) {
        throwValidationError(result);
    }

    return result.data;
};


export const createOnboardingTemplate = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        workspaceOnboardingParamsSchema,
        req.params
    );
    const input = parseOrThrow(createOnboardingTemplateSchema, req.body);
    const activeTemplate = await OnboardingTemplate.findOne(
        buildWorkspaceActiveTemplateScope(workspaceId)
    );

    if (activeTemplate) {
        throw new ApiError(
            409,
            "This workspace already has an active onboarding template."
        );
    }

    const template = await OnboardingTemplate.create({
        workspace: workspaceId,
        name: input.name,
        description: input.description,
        steps: input.steps,
        version: 1,
        createdBy: req.user._id,
    });

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "ONBOARDING_TEMPLATE_CREATED",
        metadata: {
            templateId: template._id,
            templateName: template.name,
            version: template.version,
            stepCount: template.steps.length,
        },
    });

    res.status(201).json({
        success: true,
        message: "Onboarding template created successfully.",
        template,
    });
});


export const getActiveOnboardingTemplate = asyncHandler(async (req, res) => {
    const { workspaceId } = parseOrThrow(
        workspaceOnboardingParamsSchema,
        req.params
    );
    const template = await OnboardingTemplate.findOne(
        buildWorkspaceActiveTemplateScope(workspaceId)
    )
        .populate("createdBy", "name email")
        .populate("updatedBy", "name email");

    res.status(200).json({
        success: true,
        template: template || null,
    });
});


export const updateOnboardingTemplate = asyncHandler(async (req, res) => {
    const { workspaceId, templateId } = parseOrThrow(
        workspaceOnboardingTemplateParamsSchema,
        req.params
    );
    const input = parseOrThrow(updateOnboardingTemplateSchema, req.body);
    const template = await OnboardingTemplate.findOne(
        buildActiveOnboardingTemplateScope(workspaceId, templateId)
    );

    if (!template) {
        throw new ApiError(404, "Active onboarding template not found.");
    }

    Object.assign(template, input);
    template.version = nextOnboardingTemplateVersion(template.version);
    template.updatedBy = req.user._id;
    await template.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "ONBOARDING_TEMPLATE_UPDATED",
        metadata: {
            templateId: template._id,
            version: template.version,
            updatedFields: Object.keys(input),
            stepCount: template.steps.length,
        },
    });

    res.status(200).json({
        success: true,
        message: "Onboarding template updated successfully.",
        template,
    });
});


export const archiveOnboardingTemplate = asyncHandler(async (req, res) => {
    const { workspaceId, templateId } = parseOrThrow(
        workspaceOnboardingTemplateParamsSchema,
        req.params
    );
    const template = await OnboardingTemplate.findOne(
        buildActiveOnboardingTemplateScope(workspaceId, templateId)
    );

    if (!template) {
        throw new ApiError(404, "Active onboarding template not found.");
    }

    template.isArchived = true;
    template.updatedBy = req.user._id;
    await template.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "ONBOARDING_TEMPLATE_ARCHIVED",
        metadata: {
            templateId: template._id,
            templateName: template.name,
            version: template.version,
        },
    });

    res.status(200).json({
        success: true,
        message: "Onboarding template archived successfully.",
    });
});
