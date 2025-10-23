import { Request, Response, NextFunction } from 'express';
import postService from '../services/post.service';
import {
  createPostSchema,
  updatePostSchema,
  getPostsQuerySchema,
  postIdParamSchema,
} from '../schemas/content.schema';

export class PostController {
  // Create new post
  async createPost(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;
      const data = createPostSchema.parse(req.body);

      const post = await postService.createPost(accountId, data);

      res.status(201).json(post);
    } catch (err) {
      next(err);
    }
  }

  // Get post by ID
  async getPostById(req: Request, res: Response, next: NextFunction) {
    try {
      const { postId } = postIdParamSchema.parse(req.params);
      const accountId = req.user?.accountId;

      const post = await postService.getPostById(postId, accountId);

      res.status(200).json(post);
    } catch (err) {
      next(err);
    }
  }

  // Get all posts (feed)
  async getPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const query = getPostsQuerySchema.parse(req.query);
      const accountId = req.user?.accountId;

      const result = await postService.getPosts(query, accountId);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  // Get posts by username
  async getPostsByUsername(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const query = getPostsQuerySchema.parse(req.query);

      const result = await postService.getPostsByUsername(username, query);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  // Update post
  async updatePost(req: Request, res: Response, next: NextFunction) {
    try {
      const { postId } = postIdParamSchema.parse(req.params);
      const accountId = req.user!.accountId;
      const data = updatePostSchema.parse(req.body);

      const post = await postService.updatePost(postId, accountId, data);

      res.status(200).json(post);
    } catch (err) {
      next(err);
    }
  }

  // Delete post
  async deletePost(req: Request, res: Response, next: NextFunction) {
    try {
      const { postId } = postIdParamSchema.parse(req.params);
      const accountId = req.user!.accountId;

      const result = await postService.deletePost(postId, accountId);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}

export default new PostController();