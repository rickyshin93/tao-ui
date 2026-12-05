import type {
  AcceptConfig,
  UploadRawFile,
  UploadRequestError,
  UploadRequestOption,
  UploadRequestResult,
} from './upload-types';

const seed = Date.now();
let counter = 0;
export const getUid = () => `tao-upload-${seed}-${++counter}`;

/** Whether `file` matches an `accept` list such as `.png,image/*,application/pdf`. */
export function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const mime = file.type || '';
  const baseMime = mime.replace(/\/.*$/, '');
  return accept.split(',').some((raw) => {
    const type = raw.trim();
    if (/^\*(\/\*)?$/.test(type)) return true;
    if (type.startsWith('.')) {
      const extension = type.toLowerCase();
      const aliases =
        extension === '.jpg' || extension === '.jpeg'
          ? ['.jpg', '.jpeg']
          : [extension];
      return aliases.some((alias) => name.endsWith(alias));
    }
    if (type.endsWith('/*')) return baseMime === type.replace(/\/.*$/, '');
    if (mime === type) return true;
    // A bare word is not a valid accept token; skip it instead of rejecting.
    return /^\w+$/.test(type);
  });
}

/**
 * Selected files are only re-checked for directories (the native picker already
 * applies `accept`); dropped and pasted files are always checked (`force`).
 * A custom `filter` always wins; `'native'` disables filtering.
 */
export function createFileFilter(
  accept: string | AcceptConfig | undefined,
  directory: boolean | undefined,
) {
  const config = typeof accept === 'object' ? accept : undefined;
  const format = typeof accept === 'object' ? accept.format : accept;
  return (file: File, force = false): boolean => {
    if (config?.filter === 'native') return true;
    if (typeof config?.filter === 'function')
      return config.filter(file as UploadRawFile);
    return directory || force ? matchesAccept(file, format) : true;
  };
}

/** Flattens dropped directory entries into the accepted files they contain. */
export async function traverseFileTree(
  items: DataTransferItem[],
  accept: (file: File) => boolean,
): Promise<File[]> {
  const queue: (FileSystemEntry | null)[] = items.map((item) =>
    item.webkitGetAsEntry(),
  );
  const files: File[] = [];
  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    if (entry?.isFile) {
      const file = await new Promise<File | null>((resolve) =>
        (entry as FileSystemFileEntry).file(resolve, () => resolve(null)),
      );
      if (!file || !accept(file)) continue;
      if (entry.fullPath && !file.webkitRelativePath) {
        Object.defineProperty(file, 'webkitRelativePath', {
          value: entry.fullPath.replace(/^\//, ''),
        });
      }
      files.push(file);
    } else if (entry?.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve) =>
          reader.readEntries(resolve, () => resolve([])),
        );
        if (!batch.length) break;
        queue.push(...batch);
      }
    }
  }
  return files;
}

function responseBody(xhr: XMLHttpRequest): unknown {
  const text = xhr.responseText || xhr.response;
  if (!text) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Multipart XHR upload used when no `customRequest` is supplied. */
export function defaultRequest(
  option: UploadRequestOption<unknown>,
): UploadRequestResult {
  const xhr = new XMLHttpRequest();
  if (option.onProgress && xhr.upload) {
    xhr.upload.onprogress = (event: ProgressEvent & { percent?: number }) => {
      if (event.total > 0) event.percent = (event.loaded / event.total) * 100;
      option.onProgress?.(event);
    };
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(option.data ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) form.append(`${key}[]`, item);
    } else {
      form.append(key, value as string | Blob);
    }
  }
  const filename = option.filename ?? 'file';
  if (option.file instanceof Blob) {
    form.append(filename, option.file, (option.file as File).name);
  } else {
    form.append(filename, option.file);
  }

  xhr.onerror = (event) => option.onError?.(event);
  xhr.onload = () => {
    if (xhr.status < 200 || xhr.status >= 300) {
      const error: UploadRequestError = new Error(
        `cannot ${option.method} ${option.action} ${xhr.status}`,
      );
      error.status = xhr.status;
      error.method = option.method;
      error.url = option.action;
      option.onError?.(error, responseBody(xhr));
      return;
    }
    option.onSuccess?.(responseBody(xhr), xhr);
  };
  xhr.open(option.method, option.action, true);
  // Must follow open(); see https://github.com/enyo/dropzone/issues/179
  if (option.withCredentials && 'withCredentials' in xhr) {
    xhr.withCredentials = true;
  }
  // A `null` header value removes it, including the default X-Requested-With.
  const headers: Record<string, string | null> = option.headers ?? {};
  if (headers['X-Requested-With'] !== null) {
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
  }
  for (const [name, value] of Object.entries(headers)) {
    if (value !== null) xhr.setRequestHeader(name, value);
  }
  xhr.send(form);
  return { abort: () => xhr.abort() };
}
