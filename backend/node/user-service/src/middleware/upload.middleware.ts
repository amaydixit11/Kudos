// File upload middleware using multer

import multer from 'multer';
import { Request } from 'express';

const MAX_SIZE = parseInt(process.env.MAX_AVATAR_SIZE_MB || '5') * 1024 * 1024;

const ALLOWED_TYPES = (process.env.ALLOWED_AVATAR_TYPES || 'image/jpeg,image/png,image/webp')
  .split(',')
  .map(t => t.trim());

// Configure multer for memory storage
const storage = multer.memoryStorage();

const fileFilter = (
  req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Allowed types: ${ALLOWED_TYPES.join(', ')}`));
  }
};

export const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_SIZE,
    files: 1,
  },
}).single('avatar');

// Error handler for multer
export const handleUploadError = (err: any, req: any, res: any, next: any) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'File too large',
        message: `Maximum file size is ${process.env.MAX_AVATAR_SIZE_MB || 5}MB`
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: 'Invalid upload',
        message: 'Only one file allowed'
      });
    }
  }
  
  if (err.message) {
    return res.status(400).json({
      error: 'Upload error',
      message: err.message
    });
  }
  
  next(err);
};