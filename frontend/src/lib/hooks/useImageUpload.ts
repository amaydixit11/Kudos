// useImageUpload.ts
import { useState } from "react";
import { APP_CONFIG } from "../utils";

interface UseImageUploadReturn {
  preview: string | null;
  file: File | null;
  error: string | null;
  isValidating: boolean;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clearPreview: () => void;
}

export function useImageUpload(): UseImageUploadReturn {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const validateFile = (file: File): string | null => {
    // Check file type
    if (
      !APP_CONFIG.ALLOWED_IMAGE_TYPES.includes(
        file.type as "image/jpeg" | "image/png" | "image/webp"
      )
    ) {
      return "Please upload a JPEG, PNG, or WebP image";
    }

    // Check file size
    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > APP_CONFIG.MAX_AVATAR_SIZE_MB) {
      return `File size must be less than ${APP_CONFIG.MAX_AVATAR_SIZE_MB}MB`;
    }

    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setError(null);

    // Validate file
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setIsValidating(false);
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
      setFile(file);
      setIsValidating(false);
    };
    reader.onerror = () => {
      setError("Failed to read file");
      setIsValidating(false);
    };
    reader.readAsDataURL(file);
  };

  const clearPreview = () => {
    setPreview(null);
    setFile(null);
    setError(null);
  };

  return {
    preview,
    file,
    error,
    isValidating,
    handleFileChange,
    clearPreview,
  };
}
