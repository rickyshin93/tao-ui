import {
  type FocusEventHandler,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
} from 'react';
import { useCommittedRef } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { createFileFilter, traverseFileTree } from './upload-core';
import type { AcceptConfig } from './upload-types';

export interface UploadTriggerProps {
  prefixCls: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  multiple?: boolean;
  accept?: string | AcceptConfig;
  directory?: boolean;
  capture?: InputHTMLAttributes<HTMLInputElement>['capture'];
  pastable?: boolean;
  openFileDialogOnClick?: boolean;
  hasControlInside?: boolean;
  onFocus?: FocusEventHandler<HTMLSpanElement>;
  /** Receives the accepted files of one selection, drop or paste. */
  onFiles: (files: File[]) => void;
  children?: ReactNode;
}

/** Hidden file input plus click/keyboard, drag-and-drop and paste entry points. */
export function UploadTrigger(props: UploadTriggerProps) {
  const {
    prefixCls,
    id,
    name,
    disabled,
    multiple = false,
    accept,
    directory,
    capture,
    pastable,
    openFileDialogOnClick = true,
    hasControlInside,
    onFocus,
    children,
  } = props;
  const input = useRef<HTMLInputElement>(null);
  const latest = useCommittedRef(props);
  const filter = createFileFilter(accept, directory);

  const receive = async (
    transfer: DataTransfer | null,
    onFilesFound?: () => void,
  ) => {
    const items = Array.from(transfer?.items ?? []);
    const files = Array.from(transfer?.files ?? []);
    if (files.length > 0 || items.some((item) => item.kind === 'file'))
      onFilesFound?.();
    const current = latest.current;
    const accepts = createFileFilter(current.accept, current.directory);
    if (current.directory) {
      const found = await traverseFileTree(items, (file) => accepts(file));
      if (input.current && !latest.current.disabled && latest.current.directory)
        latest.current.onFiles(found);
      return;
    }
    const accepted = files.filter((file) => accepts(file, true));
    current.onFiles(current.multiple ? accepted : accepted.slice(0, 1));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: receive reads the latest props through a ref
  useEffect(() => {
    if (!pastable) return;
    const onPaste = (event: ClipboardEvent) => {
      void receive(event.clipboardData, () => event.preventDefault());
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [pastable]);

  const open = (event: { target: EventTarget }) => {
    const field = input.current;
    if (!field) return;
    const target = event.target as HTMLElement;
    if (target.tagName === 'BUTTON') {
      (field.parentNode as HTMLElement).focus();
      target.blur();
    }
    field.click();
  };
  const interactive = !disabled;
  const directoryProps = directory
    ? { directory: 'directory', webkitdirectory: 'webkitdirectory' }
    : {};

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: role="button" is applied unless children already contain a control.
    <span
      className={cx(prefixCls, disabled && `${prefixCls}-disabled`)}
      role={hasControlInside ? undefined : 'button'}
      tabIndex={interactive && !hasControlInside ? 0 : undefined}
      onFocus={onFocus}
      onClick={interactive && openFileDialogOnClick ? open : undefined}
      onKeyDown={
        interactive && openFileDialogOnClick
          ? (event) => {
              if (
                event.target !== event.currentTarget ||
                (event.key !== 'Enter' && event.key !== ' ')
              )
                return;
              event.preventDefault();
              if (!event.repeat) open(event);
            }
          : undefined
      }
      onDragOver={interactive ? (event) => event.preventDefault() : undefined}
      onDrop={
        interactive
          ? (event) => {
              event.preventDefault();
              void receive(event.dataTransfer);
            }
          : undefined
      }
    >
      <input
        ref={input}
        type="file"
        id={id}
        name={name}
        disabled={disabled}
        accept={typeof accept === 'string' ? accept : accept?.format}
        multiple={multiple}
        capture={capture}
        style={{ display: 'none' }}
        {...directoryProps}
        // The picker's own click must not bubble back into `open`.
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          const field = event.currentTarget;
          props.onFiles(
            Array.from(field.files ?? []).filter((file) => filter(file)),
          );
          field.value = '';
        }}
      />
      {children}
    </span>
  );
}
