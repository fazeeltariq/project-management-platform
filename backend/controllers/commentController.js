import { Comment } from "../models/commentModel.js";
import { Task } from "../models/taskModel.js";

import { asyncHandler } from "../utils/asyncHandler.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import logActivity from "../utils/logActivity.js";

import ApiError from "../errors/ApiError.js";

import { createCommentSchema, updateCommentSchema } from "../validations/commentValidation.js";


export const createComment = asyncHandler(async (req, res) => {
    const safeInput = createCommentSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { content, replyTo } = safeInput.data;
    const { workspaceId, projectId, taskId } = req.params;

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    });

    if (!task) {
        throw new ApiError( 404, "Task not found in this project." );
    }

    if (replyTo) {
        const parentComment = await Comment.findOne({
            _id: replyTo,
            task: taskId,
            isDeleted: false,
        });

        if (!parentComment) {
            throw new ApiError(404, "Comment being replied to was not found on this task." );
        }
    }

    const comment = await Comment.create({
        task: taskId,
        author: req.user._id,
        content,
        replyTo: replyTo || null,
    });

    const populatedComment = await comment.populate("author","name email" );

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        task: taskId,
        actor: req.user._id,
        action: "COMMENT_CREATED",
        metadata: {
            commentId: comment._id,
            replyTo: comment.replyTo,
        },
    });

    res.status(201).json({
        success: true,
        message: "Comment created successfully.",
        comment: populatedComment,
    });
});


export const updateComment = asyncHandler(async (req, res) => {
    const safeInput = updateCommentSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { content } = safeInput.data;
    const { taskId, commentId } = req.params;

    const comment = await Comment.findOne({
        _id: commentId,
        task: taskId,
        isDeleted: false,
    });

    if (!comment) {
        throw new ApiError( 404, "Comment not found on this task." );
    }

    // Only the author can edit their comment
    if ( comment.author.toString() !== req.user._id.toString() ) {

        throw new ApiError( 403, "You can only edit your own comments." );
    }

    comment.content = content;
    comment.isEdited = true;

    await comment.save();

    res.status(200).json({
        success: true,
        message: "Comment updated successfully.",
        comment,
    });
});


export const deleteComment = asyncHandler(async (req, res) => {
    const { taskId, commentId } = req.params;

    const comment = await Comment.findOne({
        _id: commentId,
        task: taskId,
        isDeleted: false,
    });

    if (!comment) {
        throw new ApiError( 404, "Comment not found on this task." );
    }

    const isAuthor = comment.author.toString() === req.user._id.toString();

    const isOwnerOrAdmin = req.workspaceMembership.role === "owner" || req.workspaceMembership.role === "admin";

    if (!isAuthor && !isOwnerOrAdmin) {
        throw new ApiError( 403, "You are not allowed to delete this comment."
        );
    }

    comment.isDeleted = true;
    comment.content = "";

    await comment.save();

    res.status(200).json({
        success: true,
        message: "Comment deleted successfully.",
    });
});


export const getComments = asyncHandler(async (req, res) => {
    const { projectId, taskId } = req.params;

    const task = await Task.findOne({
        _id: taskId,
        project: projectId,
        isArchived: false,
    });

    if (!task) {
        throw new ApiError( 404, "Task not found in this project." );
    }

    const comments = await Comment.find({
        task: taskId,
    })
        .populate("author", "name email")
        .populate({
            path: "replyTo",
            select: "author content isDeleted",
            populate: {
                path: "author",
                select: "name email",
            },
        })
        .sort({ createdAt: 1 });

    res.status(200).json({
        success: true,
        comments,
    });
});
