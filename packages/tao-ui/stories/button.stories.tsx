import { Button, Stack } from '@rockshin/tao-ui';
import type { Meta, StoryObj } from '@storybook/react';

const meta: Meta = {
  title: '通用 General/Button',
};
export default meta;

export const Variants: StoryObj = {
  render: () => (
    <Stack direction="horizontal" gap="sm" style={{ flexWrap: 'wrap' }}>
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outlined">Outlined</Button>
      <Button variant="dashed">Dashed</Button>
      <Button variant="filled">Filled</Button>
      <Button variant="text">Text</Button>
      <Button variant="link">Link</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="bare">Bare</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="primary" disabled>
        Disabled
      </Button>
      <Button variant="primary" loading>
        Loading
      </Button>
    </Stack>
  ),
};

export const Danger: StoryObj = {
  render: () => (
    <Stack direction="horizontal" gap="sm" style={{ flexWrap: 'wrap' }}>
      <Button variant="primary" danger>
        Primary
      </Button>
      <Button variant="secondary" danger>
        Secondary
      </Button>
      <Button variant="outlined" danger>
        Outlined
      </Button>
      <Button variant="dashed" danger>
        Dashed
      </Button>
      <Button variant="filled" danger>
        Filled
      </Button>
      <Button variant="text" danger>
        Text
      </Button>
      <Button variant="link" danger>
        Link
      </Button>
    </Stack>
  ),
};

export const ShapesAndBlock: StoryObj = {
  render: () => (
    <Stack direction="vertical" gap="md">
      <Stack
        direction="horizontal"
        gap="sm"
        align="center"
        style={{ flexWrap: 'wrap' }}
      >
        <Button shape="default">Default</Button>
        <Button shape="round">Round</Button>
        <Button variant="outlined" shape="round">
          Outlined Round
        </Button>
        <Button shape="circle" aria-label="Add">
          +
        </Button>
        <Button variant="outlined" shape="circle" aria-label="Search">
          ?
        </Button>
      </Stack>
      <Stack direction="vertical" gap="sm" style={{ maxWidth: 320 }}>
        <Button block>Primary Block</Button>
        <Button variant="outlined" block>
          Outlined Block
        </Button>
        <Button variant="dashed" block>
          Dashed Block
        </Button>
      </Stack>
    </Stack>
  ),
};

export const Sizes: StoryObj = {
  render: () => (
    <Stack direction="horizontal" gap="sm" align="center">
      <Button size="small">Small</Button>
      <Button size="medium">Medium</Button>
      <Button size="large">Large</Button>
    </Stack>
  ),
};

export const WithIcon: StoryObj = {
  render: () => (
    <Stack direction="horizontal" gap="sm" align="center">
      <Button icon={<span>⬇</span>}>Icon</Button>
      <Button icon={<span>⬇</span>} loading>
        Loading
      </Button>
    </Stack>
  ),
};
