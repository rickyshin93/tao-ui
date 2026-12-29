import { afterEach, beforeEach, expect, rstest, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef } from 'react';
import {
  Upload,
  type UploadFile,
  type UploadProps,
  type UploadRef,
} from '../../src/components/upload/upload';

type Request = Parameters<NonNullable<UploadProps['customRequest']>>[0];

test('a deliberately empty string from beforeUpload replaces the original payload', async () => {
  const posted: File[] = [];
  const { container } = render(
    <Upload
      beforeUpload={() => ''}
      customRequest={({ file }) => {
        posted.push(file as File);
      }}
    />,
  );
  choose(container, [
    new File(['original'], 'redacted.txt', { type: 'text/plain' }),
  ]);
  await waitFor(() => expect(posted).toHaveLength(1));
  expect(posted[0]).toMatchObject({
    name: 'redacted.txt',
    type: 'text/plain',
    size: 0,
  });
});

test('disabling during file preparation prevents a new request and preserves the active file', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const abort = rstest.fn();
  const post = rstest.fn(() => ({ abort }));
  const props = {
    maxCount: 1,
    beforeUpload: (file: File) => (file.name === 'new' ? pending : true),
    customRequest: post,
  };
  const view = render(<Upload {...props} />);
  choose(view.container, [new File([], 'current')]);
  await screen.findByText('current');
  choose(view.container, [new File([], 'new')]);
  view.rerender(<Upload {...props} disabled />);
  await act(async () => finish());
  expect(post).toHaveBeenCalledOnce();
  expect(abort).not.toHaveBeenCalled();
  expect(screen.getByText('current')).toBeVisible();
});

test('a pending beforeUpload cannot start action or data hooks after unmount', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const action = rstest.fn(() => '/files');
  const data = rstest.fn(() => ({}));
  const view = render(
    <Upload beforeUpload={() => pending} action={action} data={data} />,
  );
  choose(view.container, [new File([], 'old')]);
  view.unmount();
  await act(async () => finish());
  expect(action).not.toHaveBeenCalled();
  expect(data).not.toHaveBeenCalled();
});

test.each(['disable', 'unmount', 'replace'])(
  'an outdated action result cannot start the data hook after %s',
  async (operation) => {
    let finish!: (url: string) => void;
    const pending = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const names: string[] = [];
    const props: UploadProps = {
      maxCount: 1,
      action: (file) => (file.name === 'old' ? pending : '/new'),
      data: (file) => {
        names.push(file.name);
        return {};
      },
      customRequest: rstest.fn(),
    };
    const view = render(<Upload {...props} />);
    await act(async () => {
      choose(view.container, [new File([], 'old')]);
    });
    if (operation === 'unmount') view.unmount();
    else if (operation === 'disable')
      view.rerender(<Upload {...props} disabled />);
    else {
      choose(view.container, [new File([], 'new')]);
      await screen.findByText('new');
    }
    await act(async () => finish('/old'));
    expect(names).toEqual(operation === 'replace' ? ['new'] : []);
    expect(props.customRequest).toHaveBeenCalledTimes(
      operation === 'replace' ? 1 : 0,
    );
  },
);

test('disabling during removal confirmation retains the file', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const onChange = rstest.fn();
  const props = {
    defaultFileList: [{ uid: '1', name: 'current' }],
    onRemove: () => pending,
    onChange,
  };
  const view = render(<Upload {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove file current' }));
  view.rerender(<Upload {...props} disabled />);
  await act(async () => finish());
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByText('current')).toBeVisible();
});

class FakeXhr {
  static instances: FakeXhr[] = [];
  upload: { onprogress?: (event: Record<string, number>) => void } = {};
  headers: Record<string, string> = {};
  withCredentials = false;
  status = 0;
  responseText = '';
  response = '';
  method = '';
  url = '';
  async?: boolean;
  body?: FormData;
  aborted = false;
  onload?: () => void;
  onerror?: (event: unknown) => void;
  constructor() {
    FakeXhr.instances.push(this);
  }
  open(method: string, url: string, async: boolean) {
    Object.assign(this, { method, url, async });
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: FormData) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
  }
}

const originalXhr = globalThis.XMLHttpRequest;
beforeEach(() => {
  FakeXhr.instances = [];
  globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
});
afterEach(() => {
  globalThis.XMLHttpRequest = originalXhr;
});

const input = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[type=file]')!;
const choose = (container: HTMLElement, files: File[]) =>
  fireEvent.change(input(container), { target: { files } });
const zone = (container: HTMLElement) =>
  container.querySelector('[data-tao-upload-trigger] > span')!;
const statusOf = (name: string) =>
  screen.getByText(name).closest('[data-tao-upload-item]');

test('default request posts multipart data with headers, credentials and progress', async () => {
  const changes: UploadFile[] = [];
  const { container } = render(
    <Upload
      action="/api/files"
      method="put"
      name="document"
      headers={{ Authorization: 'Bearer token' }}
      data={{ folder: 'docs', tags: ['a', 'b'] }}
      withCredentials
      onChange={({ file }) => changes.push(file)}
    />,
  );
  const file = new File(['body'], 'guide.txt', { type: 'text/plain' });
  choose(container, [file]);
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
  const [xhr] = FakeXhr.instances;
  expect([xhr.method, xhr.url, xhr.async]).toEqual(['put', '/api/files', true]);
  expect(xhr.withCredentials).toBe(true);
  expect(xhr.headers).toEqual({
    'X-Requested-With': 'XMLHttpRequest',
    Authorization: 'Bearer token',
  });
  expect(xhr.body!.get('folder')).toBe('docs');
  expect(xhr.body!.getAll('tags[]')).toEqual(['a', 'b']);
  const sent = xhr.body!.get('document') as File;
  expect(sent.name).toBe('guide.txt');
  expect(await sent.text()).toBe('body');

  act(() => xhr.upload.onprogress?.({ loaded: 25, total: 100 }));
  expect(changes.at(-1)).toMatchObject({ status: 'uploading', percent: 25 });
  xhr.status = 201;
  xhr.responseText = '{"id":"saved"}';
  act(() => xhr.onload?.());
  expect(changes.at(-1)).toMatchObject({
    status: 'done',
    percent: 100,
    response: { id: 'saved' },
  });
  expect(changes.at(-1)!.xhr).toBe(xhr);
});

test('default request omits null headers and reports HTTP and network failures', async () => {
  const changes: UploadFile[] = [];
  const { container } = render(
    <Upload
      multiple
      action="/api"
      headers={{ 'X-Requested-With': null as unknown as string }}
      onChange={({ file }) => changes.push(file)}
    />,
  );
  choose(container, [new File(['a'], 'http.txt'), new File(['b'], 'net.txt')]);
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(2));
  const [http, network] = FakeXhr.instances;
  expect(http.headers).toEqual({});
  expect(http.method).toBe('post');
  http.status = 500;
  http.responseText = 'Server broke';
  act(() => http.onload?.());
  const failed = changes.find(
    (file) => file.name === 'http.txt' && file.status === 'error',
  )!;
  expect(failed.response).toBe('Server broke');
  expect(failed.error?.message).toMatch(/^cannot post \/api 500/);
  expect((failed.error as Error & { status?: number }).status).toBe(500);
  act(() => network.onerror?.(new Event('error')));
  expect(statusOf('net.txt')).toHaveAttribute('data-status', 'error');
});

test('action functions resolve per file and removal aborts the default request', async () => {
  const { container, unmount } = render(
    <Upload multiple action={async (file) => `/upload/${file.name}`} />,
  );
  choose(container, [new File(['a'], 'one.txt'), new File(['b'], 'two.txt')]);
  await waitFor(() => expect(FakeXhr.instances).toHaveLength(2));
  expect(FakeXhr.instances.map((xhr) => xhr.url)).toEqual([
    '/upload/one.txt',
    '/upload/two.txt',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Remove file one.txt' }));
  await waitFor(() => expect(FakeXhr.instances[0].aborted).toBe(true));
  expect(FakeXhr.instances[1].aborted).toBe(false);
  unmount();
  expect(FakeXhr.instances[1].aborted).toBe(true);
});

test('beforeUpload can resolve true, transform into a Blob, or reject', async () => {
  const requests: Request[] = [];
  const changes: UploadFile[] = [];
  const beforeUpload = rstest.fn<NonNullable<UploadProps['beforeUpload']>>(
    async (file, list) => {
      expect(list.map((item) => item.name)).toEqual([
        'keep.txt',
        'blob.txt',
        'reject.txt',
      ]);
      if (file.name === 'blob.txt')
        return new Blob(['converted'], { type: 'text/csv' });
      if (file.name === 'reject.txt') throw new Error('nope');
      return true;
    },
  );
  const { container } = render(
    <Upload
      multiple
      beforeUpload={beforeUpload}
      customRequest={(options) => {
        requests.push(options);
      }}
      onChange={({ file }) => changes.push(file)}
    />,
  );
  const keep = new File(['keep'], 'keep.txt', { type: 'text/plain' });
  choose(container, [
    keep,
    new File(['blob'], 'blob.txt', { type: 'text/plain' }),
    new File(['reject'], 'reject.txt'),
  ]);
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[0].file).toBe(keep);
  expect(requests[0].filename).toBe('file');
  expect(requests[0].method).toBe('post');
  const transformed = requests[1].file as File & { uid: string };
  expect(transformed).toBeInstanceOf(File);
  expect(transformed.name).toBe('blob.txt');
  expect(transformed.type).toBe('text/plain');
  expect(await transformed.text()).toBe('converted');
  const uids = changes.map((file) => file.uid);
  expect(new Set(uids).size).toBe(3);
  expect(transformed.uid).toBe(
    changes.find((file) => file.name === 'blob.txt')!.uid,
  );
  expect(statusOf('reject.txt')).not.toHaveAttribute('data-status');
});

test('drop filters by accept, keeps one file unless multiple, and reports onDrop', async () => {
  const changes: string[] = [];
  const props = {
    accept: '.png,image/jpeg,.JPG',
    beforeUpload: () => false as const,
    onChange: ({ file }: { file: UploadFile }) => changes.push(file.name),
  };
  const files = [
    new File(['a'], 'a.png', { type: 'image/png' }),
    new File(['b'], 'b.txt', { type: 'text/plain' }),
    new File(['c'], 'c.jpeg', { type: 'image/jpeg' }),
    new File(['d'], 'd.jpg'),
  ];
  const { container, rerender } = render(<Upload.Dragger {...props} />);
  fireEvent.drop(zone(container), { dataTransfer: { files, items: [] } });
  await waitFor(() => expect(changes).toEqual(['a.png']));
  rerender(<Upload.Dragger {...props} multiple />);
  changes.length = 0;
  fireEvent.drop(zone(container), { dataTransfer: { files, items: [] } });
  await waitFor(() => expect(changes).toEqual(['a.png', 'c.jpeg', 'd.jpg']));
});

test('drop matches MIME types case-insensitively and skips invalid and empty tokens', async () => {
  const changes: string[] = [];
  const { container } = render(
    <Upload.Dragger
      multiple
      accept="IMAGE/*, Application/PDF,invalid,"
      beforeUpload={() => false}
      onChange={({ file }) => changes.push(file.name)}
    />,
  );
  const files = [
    new File([], 'photo.png', { type: 'image/png' }),
    new File([], 'report.pdf', { type: 'application/pdf' }),
    new File([], 'unknown.bin'),
    new File([], 'text.txt', { type: 'text/plain' }),
  ];
  fireEvent.drop(zone(container), { dataTransfer: { files, items: [] } });
  await waitFor(() => expect(changes).toEqual(['photo.png', 'report.pdf']));
});

test('accept config filters selected files and native mode accepts everything', async () => {
  const changes: string[] = [];
  const filter = (file: File) => file.name.startsWith('ok');
  const onChange = ({ file }: { file: UploadFile }) => changes.push(file.name);
  const files = [new File(['a'], 'ok.bin'), new File(['b'], 'no.bin')];
  const { container, rerender } = render(
    <Upload
      multiple
      accept={{ format: '.bin', filter }}
      beforeUpload={() => false}
      onChange={onChange}
    />,
  );
  expect(input(container)).toHaveAttribute('accept', '.bin');
  choose(container, files);
  await waitFor(() => expect(changes).toEqual(['ok.bin']));
  changes.length = 0;
  rerender(
    <Upload
      multiple
      accept={{ format: '.png', filter: 'native' }}
      beforeUpload={() => false}
      onChange={onChange}
    />,
  );
  fireEvent.drop(zone(container), {
    dataTransfer: { files, items: [] },
  });
  await waitFor(() => expect(changes).toEqual(['ok.bin', 'no.bin']));
  changes.length = 0;
  rerender(
    <Upload
      multiple
      accept=".png"
      beforeUpload={() => false}
      onChange={onChange}
    />,
  );
  // The native picker already applies `accept`; selected files are not re-filtered.
  choose(container, files);
  await waitFor(() => expect(changes).toEqual(['ok.bin', 'no.bin']));
});

test('directory drops traverse nested entries and keep relative paths', async () => {
  const requests: Request[] = [];
  const fileEntry = (path: string, type = '') => ({
    isFile: true,
    isDirectory: false,
    fullPath: path,
    file: (done: (file: File) => void) =>
      done(new File([path], path.split('/').pop()!, { type })),
  });
  const directory = (entries: unknown[]) => ({
    isFile: false,
    isDirectory: true,
    createReader: () => {
      let read = false;
      return {
        readEntries: (done: (items: unknown[]) => void) => {
          done(read ? [] : entries);
          read = true;
        },
      };
    },
  });
  const tree = directory([
    fileEntry('/assets/logo.png', 'image/png'),
    fileEntry('/assets/notes.txt', 'text/plain'),
    directory([fileEntry('/assets/icons/star.png', 'image/png')]),
  ]);
  const { container } = render(
    <Upload
      directory
      accept=".png"
      customRequest={(options) => {
        requests.push(options);
      }}
    />,
  );
  expect(input(container)).toHaveAttribute('webkitdirectory');
  fireEvent.drop(zone(container), {
    dataTransfer: {
      files: [],
      items: [{ kind: 'file', webkitGetAsEntry: () => tree }],
    },
  });
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(
    requests.map((request) => (request.file as File).webkitRelativePath),
  ).toEqual(['assets/logo.png', 'assets/icons/star.png']);
});

test('disabling an upload while a dropped directory is being read discards the result', async () => {
  const request = rstest.fn();
  const beforeUpload = rstest.fn(() => true);
  let deliver!: (file: File) => void;
  const entry = {
    isFile: true,
    file: (resolve: (file: File) => void) => {
      deliver = resolve;
    },
  };
  const props = { directory: true, beforeUpload, customRequest: request };
  const view = render(<Upload {...props} />);
  fireEvent.drop(zone(view.container), {
    dataTransfer: {
      files: [],
      items: [{ kind: 'file', webkitGetAsEntry: () => entry }],
    },
  });
  view.rerender(<Upload {...props} disabled />);
  await act(async () => deliver(new File([], 'late.txt')));
  expect(beforeUpload).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

test('Space activates the upload button once, but a nested button owns its own keys', () => {
  const click = rstest
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => {});
  try {
    const view = render(<Upload.Dragger />);
    const trigger = zone(view.container);
    expect(fireEvent.keyDown(trigger, { key: ' ' })).toBe(false);
    fireEvent.keyDown(trigger, { key: ' ', repeat: true });
    expect(click).toHaveBeenCalledOnce();
    view.rerender(
      <Upload>
        <button type="button">Browse</button>
      </Upload>,
    );
    const button = screen.getByRole('button', { name: 'Browse' });
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(2);
  } finally {
    click.mockRestore();
  }
});

test('the trigger opens the picker by click and Enter unless disabled or opted out', () => {
  const click = rstest
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => {});
  try {
    const { container, rerender } = render(
      <Upload hasControlInside={false}>Pick</Upload>,
    );
    const trigger = zone(container);
    expect(trigger).toHaveAttribute('role', 'button');
    expect(trigger).toHaveAttribute('tabindex', '0');
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.keyDown(trigger, { key: 'a' });
    expect(click).toHaveBeenCalledTimes(2);
    rerender(
      <Upload hasControlInside={false} openFileDialogOnClick={false}>
        Pick
      </Upload>,
    );
    fireEvent.click(zone(container));
    rerender(
      <Upload hasControlInside={false} disabled>
        Pick
      </Upload>,
    );
    expect(zone(container)).not.toHaveAttribute('tabindex');
    fireEvent.click(zone(container));
    expect(click).toHaveBeenCalledTimes(2);
    rerender(<Upload>Pick</Upload>);
    expect(zone(container)).not.toHaveAttribute('role');
    expect(zone(container)).not.toHaveAttribute('tabindex');
  } finally {
    click.mockRestore();
  }
});

test('the file input reflects selection attributes', () => {
  const { container } = render(
    <Upload
      id="resume"
      name="resume"
      multiple
      accept="application/pdf"
      capture="environment"
    />,
  );
  const field = input(container);
  expect(field).toHaveAttribute('id', 'resume');
  expect(field).toHaveAttribute('name', 'resume');
  expect(field).toHaveAttribute('accept', 'application/pdf');
  expect(field).toHaveAttribute('capture', 'environment');
  expect(field.multiple).toBe(true);
  expect(field).not.toHaveAttribute('webkitdirectory');
});

test('reselecting the same file triggers another upload', async () => {
  const onChange = rstest.fn();
  const { container } = render(
    <Upload beforeUpload={() => false} onChange={onChange} />,
  );
  const file = new File(['a'], 'same.txt');
  choose(container, [file]);
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  expect(input(container).value).toBe('');
  choose(container, [file]);
  await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
});

test('pasting files into a pastable Upload prevents the default paste', async () => {
  const onChange = rstest.fn();
  render(<Upload pastable beforeUpload={() => false} onChange={onChange} />);
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.assign(event, {
    clipboardData: { files: [new File(['x'], 'clip.png')], items: [] },
  });
  await act(async () => {
    document.dispatchEvent(event);
  });
  expect(event.defaultPrevented).toBe(true);
  expect(await screen.findByText('clip.png')).toBeVisible();
});

test('an async customRequest without abort can be removed and unmounted', async () => {
  const customRequest = (async () => {}) as unknown as NonNullable<
    UploadProps['customRequest']
  >;
  const { container, unmount } = render(
    <Upload multiple customRequest={customRequest} />,
  );
  choose(container, [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]);
  await screen.findByText('b.txt');
  fireEvent.click(screen.getByRole('button', { name: 'Remove file a.txt' }));
  await waitFor(() => expect(screen.queryByText('a.txt')).toBeNull());
  expect(() => unmount()).not.toThrow();
});

test('onFocus receives focus from the trigger control', () => {
  const onFocus = rstest.fn();
  render(<Upload onFocus={onFocus} />);
  fireEvent.focus(screen.getByRole('button', { name: /Upload/ }));
  expect(onFocus).toHaveBeenCalledTimes(1);
});

test('maxCount excludes overflow files from the request queue, including later batches', async () => {
  const posted: string[] = [];
  const { container } = render(
    <Upload
      multiple
      maxCount={2}
      customRequest={({ file }) => {
        posted.push((file as File).name);
      }}
    />,
  );
  await act(async () => {
    choose(
      container,
      ['one', 'two', 'three'].map((name) => new File([], name)),
    );
  });
  await act(async () => {
    choose(container, [new File([], 'four')]);
  });
  expect(posted).toEqual(['one', 'two']);
});

test('a single-file upload only posts the retained file and aborts it on replacement', async () => {
  const abort = rstest.fn();
  const posted: string[] = [];
  const { container } = render(
    <Upload
      multiple
      maxCount={1}
      customRequest={({ file }) => {
        posted.push((file as File).name);
        return { abort };
      }}
    />,
  );
  choose(container, [new File([], 'one'), new File([], 'two')]);
  await screen.findByText('two');
  choose(container, [new File([], 'three')]);
  await screen.findByText('three');
  expect(abort).toHaveBeenCalledOnce();
  expect(posted).toEqual(['two', 'three']);
});

test('a slow beforeUpload cannot replace a newer single-file selection', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const post = rstest.fn();
  const { container } = render(
    <Upload
      maxCount={1}
      beforeUpload={(file) => (file.name === 'slow' ? pending : true)}
      customRequest={post}
    />,
  );
  choose(container, [new File([], 'slow')]);
  choose(container, [new File([], 'new')]);
  await screen.findByText('new');
  await act(async () => finish());
  expect(post).toHaveBeenCalledOnce();
  expect(screen.getByText('new')).toBeInTheDocument();
});

test('reusing a File does not route an older request to the new row', async () => {
  const requests: Request[] = [];
  const ref = createRef<UploadRef>();
  const { container } = render(
    <Upload
      ref={ref}
      customRequest={(request) => {
        requests.push(request);
      }}
    />,
  );
  const file = new File([], 'same.txt');
  choose(container, [file]);
  await waitFor(() => expect(requests).toHaveLength(1));
  choose(container, [file]);
  await waitFor(() => expect(requests).toHaveLength(2));
  act(() => requests[0].onSuccess?.('first'));
  expect(ref.current?.fileList.map((item) => item.status)).toEqual([
    'done',
    'uploading',
  ]);
});

test('abort ignores synchronous errors and late callbacks even without a transport handle', async () => {
  const changes = rstest.fn();
  const requests: Request[] = [];
  const ref = createRef<UploadRef>();
  const { container } = render(
    <Upload
      multiple
      ref={ref}
      onChange={changes}
      customRequest={(request) => {
        requests.push(request);
        if (requests.length === 1)
          return { abort: () => request.onError?.(new Error('aborted')) };
      }}
    />,
  );
  choose(container, [new File([], 'one'), new File([], 'two')]);
  await waitFor(() => expect(requests).toHaveLength(2));
  changes.mockClear();
  act(() => {
    ref.current!.upload!.abort();
    for (const request of requests) {
      request.onProgress?.({ percent: 80 });
      request.onSuccess?.('late');
    }
  });
  expect(changes).not.toHaveBeenCalled();
});

test('ref.upload aborts a single request by uid or every active request', async () => {
  const ref = createRef<UploadRef>();
  const aborts: string[] = [];
  const { container } = render(
    <Upload
      ref={ref}
      multiple
      customRequest={(options) => ({
        abort: () => aborts.push((options.file as File).name),
      })}
    />,
  );
  choose(container, [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]);
  await waitFor(() => expect(ref.current?.fileList).toHaveLength(2));
  ref.current!.upload!.abort(ref.current!.fileList[0].uid);
  expect(aborts).toEqual(['a.txt']);
  ref.current!.upload!.abort();
  expect(aborts).toEqual(['a.txt', 'b.txt']);
});
