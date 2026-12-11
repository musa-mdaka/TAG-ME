import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from './config';

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_DOC_BYTES = 5 * 1024 * 1024;

export type UploadFolder =
  | 'providers'
  | 'users'
  | 'enquiries'
  | 'conversations'
  | 'verificationDocs';

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  pdf: 'application/pdf',
};

function inferContentType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return EXT_TO_MIME[ext] || '';
}

function getStorageErrorDetails(err: unknown): {
  code: string;
  message: string;
  serverResponse: string;
} {
  if (!err || typeof err !== 'object') {
    return { code: '', message: String(err || ''), serverResponse: '' };
  }
  const obj = err as {
    code?: unknown;
    message?: unknown;
    serverResponse?: unknown;
    customData?: { serverResponse?: unknown };
  };
  return {
    code: typeof obj.code === 'string' ? obj.code : '',
    message: typeof obj.message === 'string' ? obj.message : '',
    serverResponse:
      typeof obj.customData?.serverResponse === 'string'
        ? obj.customData.serverResponse
        : typeof obj.serverResponse === 'string'
          ? obj.serverResponse
          : '',
  };
}

export function isStorageNotInitializedError(err: unknown): boolean {
  const { code, message, serverResponse } = getStorageErrorDetails(err);
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return true;
  }
  const combined = `${message} ${serverResponse}`;
  if (combined.includes('NoSuchBucket')) {
    return true;
  }
  if (
    code === 'storage/unknown' &&
    (combined.includes('"code": 404') ||
      combined.includes('"code":404') ||
      combined.includes('Not Found') ||
      combined.trim() === '' ||
      serverResponse.trim() === '')
  ) {
    return true;
  }
  return false;
}

export function formatStorageError(
  err: unknown,
  bucketName = storage.app.options.storageBucket || 'configured Firebase Storage bucket'
): string {
  const { code, message } = getStorageErrorDetails(err);

  if (isStorageNotInitializedError(err)) {
    return `Firebase Storage is not enabled yet on bucket "${bucketName}" (server returned 404 Not Found). Enable Storage in Firebase Console → Storage → Get Started and deploy storage.rules, or skip uploads / paste an HTTPS image URL to continue.`;
  }

  switch (code) {
    case 'storage/unauthorized':
      return 'Permission denied by Firebase Storage rules. Verify your email address and confirm storage.rules are deployed.';
    case 'storage/unauthenticated':
      return 'Please sign in with a verified account before uploading files.';
    case 'storage/canceled':
      return 'File upload was cancelled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota has been exceeded for this project.';
    case 'storage/retry-limit-exceeded':
      return 'Upload timed out due to a network error. Please check your connection and try again.';
    case 'storage/invalid-argument':
      return 'Unsupported file or upload path.';
    default:
      return message || 'Unable to upload file to Firebase Storage.';
  }
}

export async function uploadMarketplaceImage(
  file: File,
  folder: UploadFolder,
  subPath?: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to upload files.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading files.');
  }

  const contentType = inferContentType(file);
  const isVerificationFolder = folder === 'verificationDocs';
  const isImage = contentType.startsWith('image/');
  const isPdf = contentType === 'application/pdf';

  if (isVerificationFolder) {
    if (!isImage && !isPdf) {
      throw new Error('Verification files must be JPG, PNG, WebP, or PDF.');
    }
    if (file.size > MAX_DOC_BYTES) {
      throw new Error('Verification document size must be under 5 MB.');
    }
  } else if (folder === 'users') {
    if (!isImage) {
      throw new Error('Only image files (JPG, PNG, WebP) are supported.');
    }
    if (file.size > MAX_AVATAR_BYTES) {
      throw new Error('Profile avatar size must be under 3 MB.');
    }
  } else {
    if (!isImage) {
      throw new Error('Only image files (JPG, PNG, WebP) are supported.');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image size must be under 4 MB.');
    }
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const cleanSubPath = subPath ? subPath.replace(/[^a-zA-Z0-9_-]/g, '_') : '';

  const path =
    folder === 'conversations' && cleanSubPath
      ? `conversations/${cleanSubPath}/${user.uid}_${Date.now()}_${safeName}`
      : `${folder}/${user.uid}/${cleanSubPath ? `${cleanSubPath}_` : ''}${Date.now()}_${safeName}`;

  const storageRef = ref(storage, path);
  try {
    await uploadBytes(storageRef, file, { contentType });
    return await getDownloadURL(storageRef);
  } catch (err) {
    throw new Error(formatStorageError(err));
  }
}

export async function deleteStorageFileByUrl(fileUrl: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication is required to delete stored files.');
  }
  const storageRef = ref(storage, fileUrl);
  try {
    await deleteObject(storageRef);
  } catch (err) {
    throw new Error(formatStorageError(err));
  }
}
