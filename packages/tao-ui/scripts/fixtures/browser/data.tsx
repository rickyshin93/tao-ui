import { useState } from 'react';
import * as ui from '../../../src';

export function Affix() {
  return (
    <div style={{ paddingTop: 140, height: 1400 }}>
      <ui.Affix offsetTop={12}>
        <div style={{ height: 40 }}>Toolbar</div>
      </ui.Affix>
      <div>Content</div>
    </div>
  );
}

export function ScrollArea() {
  const [ends, setEnds] = useState(0);
  return (
    <>
      <ui.ScrollArea
        maxHeight={140}
        scrollEndThreshold={0}
        onScrollEnd={() => setEnds((n) => n + 1)}
      >
        <div style={{ height: 700 }}>Start</div>
        <div style={{ height: 22.5 }}>End</div>
      </ui.ScrollArea>
      <output>{ends}</output>
    </>
  );
}

export function Splitter() {
  return (
    <ui.Splitter styles={{ root: { height: 160, width: 600 } }}>
      <ui.Splitter.Panel defaultSize={200} min={100} max={280}>
        Left
      </ui.Splitter.Panel>
      <ui.Splitter.Panel>Right</ui.Splitter.Panel>
    </ui.Splitter>
  );
}

export function Masonry() {
  const items = [100, 40, 60, 20].map((height, key) => ({
    height,
    key,
    data: `Item ${key}`,
  }));
  return (
    <ui.Masonry
      columns={2}
      gutter={[10, 8]}
      items={items}
      itemRender={({ data, height }) => <div style={{ height }}>{data}</div>}
    />
  );
}

export function List() {
  const [current, setCurrent] = useState(1);
  const names = ['Alpha', 'Beta', 'Gamma'];
  return (
    <>
      <ui.List
        dataSource={names.slice((current - 1) * 2, current * 2)}
        renderItem={(item) => <ui.List.Item>{item}</ui.List.Item>}
      />
      <ui.Pagination
        current={current}
        total={names.length}
        pageSize={2}
        onChange={setCurrent}
      />
    </>
  );
}

export function Listy() {
  return (
    <ui.Listy
      items={Array.from({ length: 250 }, (_, id) => ({ id }))}
      virtual
      height={138}
      rowKey="id"
      itemRender={(item) => <span>Row {item.id}</span>}
    />
  );
}

export function Table() {
  return (
    <ui.Table
      rowKey="id"
      pagination={false}
      dataSource={[
        { id: 'a', score: 42 },
        { id: 'b', score: 7 },
      ]}
      columns={[
        {
          title: 'Score',
          key: 'score',
          dataIndex: 'score',
          sorter: (a, b) => a.score - b.score,
        },
      ]}
    />
  );
}

export function Tree() {
  const treeData = [
    {
      key: 'team',
      title: 'Team',
      children: [{ key: 'ada', title: 'Ada', isLeaf: true }],
    },
  ];
  const [selected, setSelected] = useState('');
  return (
    <>
      <section aria-label="Hierarchy">
        <ui.Tree treeData={treeData} />
      </section>
      <section aria-label="Folders">
        <ui.DirectoryTree
          treeData={treeData}
          onSelect={(keys) => setSelected(keys.join())}
        />
      </section>
      <output>{selected}</output>
    </>
  );
}

export function Transfer() {
  const [keys, setKeys] = useState<ui.TransferKey[]>([]);
  return (
    <ui.Transfer
      dataSource={[
        { key: 'a', title: 'Alpha' },
        { key: 'b', title: 'Beta', disabled: true },
      ]}
      targetKeys={keys}
      render={(row) => row.title}
      onChange={setKeys}
    />
  );
}

export function Tabs() {
  return (
    <ui.Tabs
      items={[
        { key: 'a', label: 'First', children: 'First panel' },
        { key: 'b', label: 'Locked', disabled: true },
        { key: 'c', label: 'Last', children: 'Last panel' },
      ]}
    />
  );
}

export function Steps() {
  const [current, setCurrent] = useState(0);
  return (
    <ui.Steps
      current={current}
      onChange={setCurrent}
      items={[
        { title: 'Draft' },
        { title: 'Review' },
        { title: 'Send', disabled: true },
      ]}
    />
  );
}

export function Collapse() {
  return (
    <ui.Collapse>
      <ui.Collapse.Trigger>Details</ui.Collapse.Trigger>
      <ui.Collapse.Content>Record body</ui.Collapse.Content>
    </ui.Collapse>
  );
}
