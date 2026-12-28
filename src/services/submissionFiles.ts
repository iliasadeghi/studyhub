/** Files for handed-in work. Kept in a private bucket; the database decides who can open them. */
import type { SubmittedFile, Task } from '@/types';
import { storageUploadUrl, supabase, supabaseKey } from '@/lib/supabase';
import { fileExtension, opensInTab } from '@/utils/files';
import { newId, unwrap } from '@/stores/sync';

const BUCKET = 'submissions';
const bucket = () => supabase.storage.from(BUCKET);
const folderOf = async (task: Task) => {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('You’re signed out. Sign in again to add files.');
  return { folder: `${task.assignmentId}/${data.session.user.id}`, session: data.session };
};

/** Upload one file and return its path. Uses XHR because fetch can't report progress. */
export async function uploadFile(
  task: Task,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const { folder, session } = await folderOf(task);
  const path = `${folder}/${newId()}${fileExtension(file.name)}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', storageUploadUrl(BUCKET, path));
    xhr.setRequestHeader('authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('apikey', supabaseKey);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('content-type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      const refused = /row-level security/i.test(xhr.responseText);
      reject(new Error(refused ? 'You can’t add files here any more.' : 'The upload failed.'));
    };
    xhr.onerror = () => reject(new Error('The upload failed. Check your connection.'));
    xhr.onabort = () => reject(new DOMException('Stopped', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort());
    if (signal.aborted) return reject(new DOMException('Stopped', 'AbortError'));
    xhr.send(file);
  });
  return path;
}

/** Throw away files that aren't part of the saved work. A miss is cleaned up on the next visit. */
export async function removeFiles(paths: string[]): Promise<void> {
  if (paths.length > 0) await bucket().remove(paths);
}

/** Remove uploads that never became part of the work, for example when the page was closed. */
export async function removeLeftovers(task: Task): Promise<void> {
  const { folder } = await folderOf(task);
  const { data } = await bucket().list(folder);
  const anHourAgo = Date.now() - 3_600_000; // newer ones may still be in use in another tab
  await removeFiles(
    (data ?? [])
      .filter((f) => new Date(f.created_at ?? Date.now()).getTime() < anHourAgo)
      .map((f) => `${folder}/${f.name}`)
      .filter((path) => !task.submissionFiles.some((f) => f.path === path)),
  );
}

/** Open a file in a new tab when that's safe, otherwise download it under its own name. */
export async function openFile(file: SubmittedFile): Promise<void> {
  const inTab = opensInTab(file.type);
  // Open the tab during the click; browsers block it later.
  const tab = inTab ? window.open('', '_blank') : null;
  if (tab) tab.opener = null;
  try {
    const options = tab ? {} : { download: file.name };
    const { signedUrl } = unwrap(await bucket().createSignedUrl(file.path, 60, options));
    if (tab) tab.location.replace(signedUrl);
    else Object.assign(document.createElement('a'), { href: signedUrl }).click();
  } catch (err) {
    tab?.close();
    throw err;
  }
}
