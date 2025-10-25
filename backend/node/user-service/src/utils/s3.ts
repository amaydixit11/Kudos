// S3 / Cloudflare R2 Upload Utility

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import sharp from 'sharp';

// Initialize S3 Client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true, // Required for R2
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'kudos-avatars';
const MAX_SIZE_MB = parseInt(process.env.MAX_AVATAR_SIZE_MB || '5');

export class S3Service {
  /**
   * Upload avatar image to S3/R2
   * Automatically resizes to 400x400px and converts to WebP
   */
  async uploadAvatar(
    fileBuffer: Buffer,
    accountId: string,
    mimeType: string
  ): Promise<string> {
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(mimeType)) {
      throw new Error('Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.');
    }

    // Validate file size
    const fileSizeMB = fileBuffer.length / (1024 * 1024);
    if (fileSizeMB > MAX_SIZE_MB) {
      throw new Error(`File size exceeds ${MAX_SIZE_MB}MB limit.`);
    }

    try {
      // Resize and convert to WebP for optimal storage
      const processedBuffer = await sharp(fileBuffer)
        .resize(400, 400, {
          fit: 'cover',
          position: 'center',
        })
        .webp({ quality: 85 })
        .toBuffer();

      // Generate unique filename
      const fileHash = crypto.randomBytes(16).toString('hex');
      const key = `avatars/${accountId}/${fileHash}.webp`;

      // Upload to S3/R2
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: processedBuffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000', // 1 year cache
      });

      await s3Client.send(command);

      // Return public URL
      return this.getPublicUrl(key);
    } catch (error) {
      console.error('S3 upload error:', error);
      throw new Error('Failed to upload avatar. Please try again.');
    }
  }

  /**
   * Delete avatar from S3/R2
   */
  async deleteAvatar(avatarUrl: string): Promise<void> {
    try {
      const key = this.extractKeyFromUrl(avatarUrl);
      if (!key) return;

      const command = new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
      });

      await s3Client.send(command);
    } catch (error) {
      console.error('S3 delete error:', error);
      // Don't throw - deletion failure shouldn't block updates
    }
  }

  /**
   * Generate presigned URL for direct upload (optional - for future use)
   */
  async generatePresignedUploadUrl(
    accountId: string,
    contentType: string
  ): Promise<{ url: string; key: string }> {
    const fileHash = crypto.randomBytes(16).toString('hex');
    const key = `avatars/${accountId}/${fileHash}.webp`;

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: contentType,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 minutes

    return { url, key };
  }

  /**
   * Get public URL for uploaded file
   */
  private getPublicUrl(key: string): string {
    // For AWS S3
    if (process.env.S3_ENDPOINT?.includes('amazonaws.com')) {
      return `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
    }
    
    // For Cloudflare R2 with custom domain (recommended)
    if (process.env.CDN_URL) {
      return `${process.env.CDN_URL}/${key}`;
    }
    
    // Fallback to R2 dev URL
    return `${process.env.S3_ENDPOINT}/${BUCKET_NAME}/${key}`;
  }

  /**
   * Extract S3 key from URL
   */
  private extractKeyFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      
      // Handle different URL formats
      if (pathParts.includes('avatars')) {
        const avatarIndex = pathParts.indexOf('avatars');
        return pathParts.slice(avatarIndex).join('/');
      }
      
      return null;
    } catch {
      return null;
    }
  }
}

export default new S3Service();