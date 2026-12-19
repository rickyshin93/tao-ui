import { useState } from 'react';
import * as ui from '../../../src';

function Notify() {
  const { message } = ui.App.useApp();
  return (
    <>
      <ui.Button onClick={() => message.info('Request complete', 0)}>
        Notify
      </ui.Button>
      <ui.Button onClick={() => message.destroy()}>Dismiss</ui.Button>
    </>
  );
}
export function App() {
  return (
    <ui.App>
      <Notify />
    </ui.App>
  );
}

const items = [
  { key: 'copy', label: 'Copy' },
  { key: 'paste', label: 'Paste', disabled: true },
];
export function ContextMenu() {
  const [action, setAction] = useState('');
  return (
    <>
      <ui.ContextMenu
        menu={{ items, onClick: ({ key }) => setAction(String(key)) }}
      >
        <div>Right click</div>
      </ui.ContextMenu>
      <output>{action}</output>
    </>
  );
}

export function Dropdown() {
  const [action, setAction] = useState('');
  return (
    <>
      <ui.Dropdown
        trigger={['click']}
        menu={{ items, onClick: ({ key }) => setAction(String(key)) }}
      >
        <ui.Button>Menu</ui.Button>
      </ui.Dropdown>
      <output>{action}</output>
    </>
  );
}

export function Drawer() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ui.Button onClick={() => setOpen(true)}>Show details</ui.Button>
      <ui.Drawer open={open} title="Details" onClose={() => setOpen(false)}>
        <ui.Input aria-label="Note" />
      </ui.Drawer>
    </>
  );
}

export function Modal() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <>
      <ui.Button onClick={() => setOpen(true)}>Edit</ui.Button>
      <ui.Modal
        open={open}
        title="Changes"
        onClose={() => setOpen(false)}
        onOk={() => {
          setCount(count + 1);
          setOpen(false);
        }}
      >
        Save changes?
      </ui.Modal>
      <output>{count}</output>
    </>
  );
}

export function FloatButton() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.FloatButton.Group trigger="click" content="Actions">
        <ui.FloatButton content="Add" onClick={() => setValue('Added')} />
      </ui.FloatButton.Group>
      <output>{value}</output>
    </>
  );
}

export function Popconfirm() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.Popconfirm
        title="Delete item?"
        onConfirm={() => setValue('Confirmed')}
        onCancel={() => setValue('Cancelled')}
      >
        <ui.Button>Delete</ui.Button>
      </ui.Popconfirm>
      <output>{value}</output>
    </>
  );
}

export function Popover() {
  return (
    <ui.Popover trigger="click" title="Help" content="Instructions">
      <ui.Button>Help me</ui.Button>
    </ui.Popover>
  );
}

export function Sonner() {
  return (
    <>
      <ui.Sonner closeButton />
      <ui.Button
        onClick={() => ui.toast.success({ title: 'Export ready', duration: 0 })}
      >
        Export
      </ui.Button>
    </>
  );
}

export function Tooltip() {
  return (
    <ui.Tooltip title="Keyboard tip">
      <ui.Button>Info</ui.Button>
    </ui.Tooltip>
  );
}

export function Tour() {
  const [done, setDone] = useState(false);
  return (
    <>
      <ui.Tour
        defaultOpen
        steps={[{ title: 'Start' }, { title: 'Review' }]}
        onFinish={() => setDone(true)}
      />
      <output>{done ? 'Finished' : 'Active'}</output>
    </>
  );
}
