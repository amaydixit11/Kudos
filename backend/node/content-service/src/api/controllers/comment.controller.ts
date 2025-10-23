import { Request, Response, NextFunction } from 'express';
import commentService from '../services/comment.service';
import {
  createCommentSchema,
  getCommentsQuerySchema,
  postIdParamSchema,
  commentIdParamSchema,
} from '../schemas/content.schema';

export class CommentController {
  // Create new comment
  async createComment(req: Request, res: Response, next: NextFunction) {
    try {
      const { postId } = postIdParamSchema.parse(req.params);
      const accountId = req.user!.accountId;
      const data = createCommentSchema.parse(req.body);

      const comment = await commentService.createComment(postId, accountId, data);

      res.status(201).json(comment);
    } catch (err) {
      next(err);
    }
  }

  // Get comments for a post
  async getCommentsByPost(req: Request, res: Response, next: NextFunction) {
    try {
      const { postId } = postIdParamSchema.parse(req.params);
      const query = getCommentsQuerySchema.parse(req.query);

      const result = await commentService.getCommentsByPost(postId, query);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  // Get comment by ID
  async getCommentById(req: Request, res: Response, next: NextFunction) {
    try {
      const { commentId } = commentIdParamSchema.parse(req.params);

      const comment = await commentService.getCommentById(commentId);

      res.status(200).json(comment);
    } catch (err) {
      next(err);
    }
  }

  // Delete comment
  async deleteComment(req: Request, res: Response, next: NextFunction) {
    try {
      const { commentId } = commentIdParamSchema.parse(req.params);
      const accountId = req.user!.accountId;

      const result = await commentService.deleteComment(commentId, accountId);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}

export default new CommentController();