import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { acceptInvitation } from "../controllers/workSpaceController.js";
import { ActivityLog } from "../models/activityLogModel.js";
import { OnboardingProcess } from "../models/onboardingProcessModel.js";
import { OnboardingTemplate } from "../models/onboardingTemplateModel.js";
import { WorkspaceInvitation } from "../models/workSpaceInvitationModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import {
    buildInvitationOnboardingContext,
    createOnboardingProcessForMembership,
} from "../services/onboardingService.js";


const template = {
    _id: "64b000000000000000000001",
    workspace: "64b000000000000000000002",
    name: "New member onboarding",
    version: 2,
    steps: [{
        _id: "64b000000000000000000003",
        title: "Read guide",
        dueAfterDays: 2,
        responsibleParty: "member",
    }],
};


const membership = {
    _id: "64b000000000000000000004",
    workspace: "64b000000000000000000002",
    user: "64b000000000000000000005",
    joinedAt: new Date("2026-09-01T10:00:00.000Z"),
};


const invokeController = (controller, req) => new Promise((resolve, reject) => {
    const res = {
        statusCode: 200,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            resolve({ statusCode: this.statusCode, body });
        },
    };

    controller(req, res, reject);
});


const mockInvitationAcceptanceBase = (context) => {
    const invitation = {
        _id: "64b000000000000000000010",
        workspace: membership.workspace,
        email: "new-member@example.com",
        role: "member",
        invitedBy: "64b000000000000000000006",
        status: "pending",
        expiresAt: new Date(Date.now() + 86400000),
        async save() {},
    };
    const transactionSession = {
        async withTransaction(callback) {
            await callback();
        },
        async endSession() {},
    };
    let membershipLookupCount = 0;

    context.mock.method(mongoose, "startSession", async () => transactionSession);
    context.mock.method(WorkspaceInvitation, "findById", async () => invitation);
    context.mock.method(WorkspaceMember, "findOne", () => {
        membershipLookupCount += 1;

        if (membershipLookupCount === 1) {
            return Promise.resolve(null);
        }

        return {
            session: () => Promise.resolve({
                workspace: invitation.workspace,
                user: invitation.invitedBy,
            }),
        };
    });
    context.mock.method(WorkspaceMember, "create", async () => [{
        ...membership,
        role: "member",
    }]);
    context.mock.method(ActivityLog, "create", async (activity) => activity);

    return { invitation, transactionSession };
};


test("invitation context uses membership join time and active inviter supervisor", () => {
    const session = { id: "session-1" };
    const context = buildInvitationOnboardingContext({
        invitation: {
            workspace: membership.workspace,
            invitedBy: "64b000000000000000000006",
        },
        membership,
        acceptedBy: membership.user,
        supervisorIsActive: true,
        session,
    });

    assert.equal(context.workspaceId, membership.workspace);
    assert.equal(context.memberId, membership.user);
    assert.equal(context.startedAt, membership.joinedAt);
    assert.equal(context.supervisorId, "64b000000000000000000006");
    assert.equal(context.session, session);
});


test("removed inviter is not retained as onboarding supervisor", () => {
    const context = buildInvitationOnboardingContext({
        invitation: {
            workspace: membership.workspace,
            invitedBy: "64b000000000000000000006",
        },
        membership,
        acceptedBy: membership.user,
        supervisorIsActive: false,
    });

    assert.equal(context.supervisorId, null);
});


test("invitation acceptance remains compatible when no active template exists", async (context) => {
    context.mock.method(OnboardingTemplate, "findOne", async () => null);

    const result = await createOnboardingProcessForMembership({
        workspaceId: membership.workspace,
        membership,
        memberId: membership.user,
        supervisorId: null,
        startedAt: membership.joinedAt,
        createdBy: membership.user,
    });

    assert.equal(result, null);
});


test("active invitation template creates one snapshotted onboarding process", async (context) => {
    context.mock.method(OnboardingTemplate, "findOne", async () => template);
    context.mock.method(OnboardingProcess, "findOne", async () => null);
    context.mock.method(OnboardingProcess, "create", async (rows) => rows.map(
        (row) => ({ _id: "process-1", ...row })
    ));

    const result = await createOnboardingProcessForMembership({
        workspaceId: membership.workspace,
        membership,
        memberId: membership.user,
        supervisorId: "64b000000000000000000006",
        startedAt: membership.joinedAt,
        createdBy: membership.user,
    });

    assert.equal(result._id, "process-1");
    assert.equal(result.templateVersion, 2);
    assert.equal(result.membership, membership._id);
    assert.equal(result.steps[0].dueAt.toISOString(), "2026-09-03T10:00:00.000Z");
});


test("duplicate onboarding process for a membership is rejected", async (context) => {
    context.mock.method(OnboardingTemplate, "findOne", async () => template);
    context.mock.method(OnboardingProcess, "findOne", async () => ({
        _id: "existing-process",
    }));

    await assert.rejects(
        createOnboardingProcessForMembership({
            workspaceId: membership.workspace,
            membership,
            memberId: membership.user,
            startedAt: membership.joinedAt,
            createdBy: membership.user,
        }),
        (error) => error.statusCode === 409
    );
});


test("transaction session is applied to template, duplicate, and process creation", async (context) => {
    const session = { id: "session-1" };
    let templateSession;
    let duplicateSession;
    let createOptions;

    context.mock.method(OnboardingTemplate, "findOne", () => ({
        session(receivedSession) {
            templateSession = receivedSession;
            return Promise.resolve(template);
        },
    }));
    context.mock.method(OnboardingProcess, "findOne", () => ({
        session(receivedSession) {
            duplicateSession = receivedSession;
            return Promise.resolve(null);
        },
    }));
    context.mock.method(OnboardingProcess, "create", async (rows, options) => {
        createOptions = options;
        return rows;
    });

    await createOnboardingProcessForMembership({
        workspaceId: membership.workspace,
        membership,
        memberId: membership.user,
        startedAt: membership.joinedAt,
        createdBy: membership.user,
        session,
    });

    assert.equal(templateSession, session);
    assert.equal(duplicateSession, session);
    assert.equal(createOptions.session, session);
});


test("acceptInvitation returns legacy membership plus null onboarding without a template", async (context) => {
    mockInvitationAcceptanceBase(context);
    context.mock.method(OnboardingTemplate, "findOne", () => ({
        session: () => Promise.resolve(null),
    }));
    const response = await invokeController(acceptInvitation, {
        params: { invitationId: "64b000000000000000000010" },
        user: {
            _id: membership.user,
            email: "new-member@example.com",
        },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.membership._id, membership._id);
    assert.equal(response.body.onboardingProcess, null);
});


test("acceptInvitation atomically returns automatic onboarding when template exists", async (context) => {
    const { transactionSession } = mockInvitationAcceptanceBase(context);
    let createOptions;

    context.mock.method(OnboardingTemplate, "findOne", () => ({
        session: (session) => {
            assert.equal(session, transactionSession);
            return Promise.resolve(template);
        },
    }));
    context.mock.method(OnboardingProcess, "findOne", () => ({
        session: () => Promise.resolve(null),
    }));
    context.mock.method(OnboardingProcess, "create", async (rows, options) => {
        createOptions = options;
        return rows.map((row) => ({ _id: "process-1", ...row }));
    });
    const response = await invokeController(acceptInvitation, {
        params: { invitationId: "64b000000000000000000010" },
        user: {
            _id: membership.user,
            email: "new-member@example.com",
        },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.onboardingProcess._id, "process-1");
    assert.equal(response.body.onboardingProcess.templateVersion, 2);
    assert.equal(response.body.onboardingProcess.totalSteps, 1);
    assert.equal(response.body.onboardingProcess.status, "in_progress");
    assert.equal(createOptions.session, transactionSession);
});
