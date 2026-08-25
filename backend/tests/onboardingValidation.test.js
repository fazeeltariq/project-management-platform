import test from "node:test";
import assert from "node:assert/strict";

import { OnboardingProcess } from "../models/onboardingProcessModel.js";
import { OnboardingTemplate } from "../models/onboardingTemplateModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import {
    createOnboardingProcessSchema,
    createOnboardingTemplateSchema,
    updateOnboardingStepStatusSchema,
    updateOnboardingSupervisorSchema,
} from "../validations/onboardingValidation.js";


const objectId = (suffix) => `64b${String(suffix).padStart(21, "0")}`;


test("template requires at least one ordered valid step", () => {
    assert.equal(createOnboardingTemplateSchema.safeParse({
        name: "Empty template",
        steps: [],
    }).success, false);
    assert.equal(createOnboardingTemplateSchema.safeParse({
        name: "Valid template",
        steps: [{
            title: "Read guide",
            dueAfterDays: 1,
        }],
    }).success, true);
});


test("relative deadlines must be positive whole days", () => {
    for (const dueAfterDays of [0, -1, 1.5]) {
        assert.equal(createOnboardingTemplateSchema.safeParse({
            name: "Invalid deadline",
            steps: [{ title: "Read guide", dueAfterDays }],
        }).success, false);
    }
});


test("template and process request bodies reject workflow-builder fields", () => {
    assert.equal(createOnboardingTemplateSchema.safeParse({
        name: "Generic workflow",
        steps: [{
            title: "Read guide",
            dueAfterDays: 1,
            branches: [],
        }],
    }).success, false);
    assert.equal(createOnboardingProcessSchema.safeParse({
        membershipId: objectId("1"),
        healthSignal: true,
    }).success, false);
});


test("manual process and supervisor payloads support optional supervisor", () => {
    assert.equal(createOnboardingProcessSchema.safeParse({
        membershipId: objectId("1"),
    }).success, true);
    assert.equal(createOnboardingProcessSchema.safeParse({
        membershipId: objectId("1"),
        supervisorId: null,
    }).success, true);
    assert.equal(updateOnboardingSupervisorSchema.safeParse({
        supervisorId: objectId("2"),
    }).success, true);
    assert.equal(updateOnboardingSupervisorSchema.safeParse({
        supervisorId: null,
    }).success, true);
});


test("step status accepts only completed and pending", () => {
    assert.equal(updateOnboardingStepStatusSchema.safeParse({
        status: "completed",
    }).success, true);
    assert.equal(updateOnboardingStepStatusSchema.safeParse({
        status: "pending",
    }).success, true);
    assert.equal(updateOnboardingStepStatusSchema.safeParse({
        status: "approved",
    }).success, false);
});


test("template schema has a partial unique active-workspace index", () => {
    const index = OnboardingTemplate.schema.indexes().find(
        ([fields]) => fields.workspace === 1
    );

    assert.equal(index[1].unique, true);
    assert.deepEqual(index[1].partialFilterExpression, { isArchived: false });
});


test("process membership is unique and supervisor remains optional", () => {
    const membershipIndex = OnboardingProcess.schema.indexes().find(
        ([fields]) => fields.membership === 1
    );
    const process = new OnboardingProcess({
        workspace: objectId("1"),
        membership: objectId("2"),
        member: objectId("3"),
        template: objectId("4"),
        templateVersion: 1,
        templateName: "Standard onboarding",
        startedAt: new Date(),
        steps: [{
            templateStepId: objectId("5"),
            position: 1,
            title: "Read guide",
            dueAfterDays: 1,
            dueAt: new Date(Date.now() + 86400000),
            responsibleParty: "member",
        }],
        createdBy: objectId("3"),
    });

    assert.equal(membershipIndex[1].unique, true);
    assert.equal(process.supervisor, null);
});


test("legacy workspace membership remains valid without onboarding fields", async () => {
    const membership = new WorkspaceMember({
        workspace: objectId("1"),
        user: objectId("2"),
        role: "member",
    });

    await assert.doesNotReject(membership.validate());
    assert.equal(membership.toObject().onboardingProcess, undefined);
});
