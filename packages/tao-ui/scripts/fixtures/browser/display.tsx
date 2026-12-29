import { useState } from 'react';
import * as ui from '../../../src';

export function Badge() {
  const [read, setRead] = useState(false);
  return (
    <>
      <ui.Badge count={read ? 0 : 101}>
        <ui.Avatar size={48}>Ada</ui.Avatar>
      </ui.Badge>
      <button type="button" onClick={() => setRead(true)}>
        Read all
      </button>
    </>
  );
}

export function BorderBeam() {
  const [clicked, setClicked] = useState(false);
  return (
    <ui.BorderBeam count={2} size={60} lineWidth={2}>
      <button
        type="button"
        style={{ width: 160, height: 52 }}
        onClick={() => setClicked(true)}
      >
        {clicked ? 'Opened' : 'Open'}
      </button>
    </ui.BorderBeam>
  );
}

export function Card() {
  const [tab, setTab] = useState('contact');
  return (
    <ui.Card
      title="Account"
      tabList={[
        { key: 'contact', label: 'Contact' },
        { key: 'history', label: 'History' },
      ]}
      onTabChange={setTab}
    >
      {tab === 'contact' ? (
        <ui.Descriptions
          column={3}
          bordered
          items={[
            { label: 'Name', children: 'Ada' },
            { label: 'Plan', children: 'Team', span: 2 },
          ]}
        />
      ) : (
        <>
          <ui.Divider>Activity</ui.Divider>
          <ui.Timeline
            items={[{ content: 'Created' }, { content: 'Approved' }]}
          />
        </>
      )}
    </ui.Card>
  );
}

export function Alert() {
  const [sent, setSent] = useState(false);
  return sent ? (
    <ui.Alert title="Submitted" closable />
  ) : (
    <ui.Result
      status="success"
      title="Ready"
      subTitle="Draft saved"
      extra={
        <button type="button" onClick={() => setSent(true)}>
          Send
        </button>
      }
    />
  );
}

export function Skeleton() {
  const [busy, setBusy] = useState(true);
  return (
    <>
      <ui.Spinner spinning={busy} aria-label="Retrieving">
        <ui.Skeleton loading={busy}>
          <ui.Empty />
        </ui.Skeleton>
      </ui.Spinner>
      <button type="button" onClick={() => setBusy(false)}>
        Finish
      </button>
    </>
  );
}

export function Progress() {
  const [finished, setFinished] = useState(false);
  return (
    <>
      <ui.Progress
        aria-label="Import"
        status="normal"
        percent={finished ? 120 : 37}
      />
      <ui.Statistic
        title="Records"
        value={finished ? '12345678901234567890.9876' : '0'}
        precision={2}
      />
      <button type="button" onClick={() => setFinished(true)}>
        Finish
      </button>
    </>
  );
}

export function QRCode() {
  const [value, setValue] = useState('First');
  return (
    <>
      <ui.QRCode value={value} type="svg" aria-label="Contact code" />
      <button type="button" onClick={() => setValue('Second')}>
        Replace
      </button>
    </>
  );
}

export function Watermark() {
  const [removed, setRemoved] = useState(0);
  return (
    <ui.Watermark content="Private" onRemove={() => setRemoved((n) => n + 1)}>
      <div style={{ height: 260 }}>Preview</div>
      <output>{removed}</output>
    </ui.Watermark>
  );
}

const picture = (color: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="${color}"/></svg>`,
  );
export function Image() {
  return (
    <ui.ImagePreviewGroup>
      <ui.Image src={picture('teal')} alt="Teal" />
      <ui.Image src={picture('navy')} alt="Navy" />
    </ui.ImagePreviewGroup>
  );
}

export function Carousel() {
  return (
    <ui.Carousel arrows adaptiveHeight infinite={false} speed={0}>
      <div style={{ height: 84 }}>Sun</div>
      <div style={{ height: 186 }}>Moon</div>
    </ui.Carousel>
  );
}

export function Breadcrumb() {
  return (
    <ui.Breadcrumb
      items={[
        { title: 'Home', href: '#home' },
        { title: 'Projects', href: '#projects' },
        { title: 'Current' },
      ]}
    />
  );
}
