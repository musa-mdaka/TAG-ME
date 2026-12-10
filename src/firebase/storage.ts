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

  const isVerificationFolder = folder === 'verificationDocs';
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf';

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
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function deleteStorageFileByUrl(fileUrl: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified authentication is required to delete stored files.');
  }
  const storageRef = ref(storage, fileUrl);
  await deleteObject(storageRef);
}
