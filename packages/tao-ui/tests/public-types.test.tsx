import { createRef } from 'react';
import {
  Button,
  type ButtonShape,
  type ButtonVariant,
  Checkbox,
  DatePicker,
  Drawer,
  Form,
  type FormInstance,
  type FormScrollOptions,
  Input,
  InputNumber,
  Modal,
  type PickerRef,
  Popover,
  Radio,
  RangePicker,
  Select,
  type SelectRef,
  Spinner,
  Switch,
  Table,
  type TableColumn,
  Tabs,
  type TaoLocale,
  TaoProvider,
  Textarea,
  zhCN,
} from '../src';
import type {
  FormInstance as SubpathFormInstance,
  FormScrollOptions as SubpathFormScrollOptions,
} from '../src/entries/form';

interface ClaimValues {
  claimant: { email: string };
  documents: { title: string }[];
  attachments: (string | { pages: number[] })[];
}
const formRef = createRef<FormInstance<ClaimValues>>();
<Form<ClaimValues> ref={formRef} />;
const scrollOptions: FormScrollOptions = {
  focus: true,
  behavior: 'smooth',
  block: 'center',
  scrollMode: 'if-needed',
  boundary: () => true,
};
formRef.current?.scrollToField(['claimant', 'email'], scrollOptions);
formRef.current?.scrollToField(['documents', 0, 'title'], {
  behavior: (actions) => {
    void actions;
  },
});
formRef.current?.getFieldValue(['attachments', 0, 'pages', 1]);
// @ts-expect-error a union member must still declare the nested field
formRef.current?.getFieldValue(['attachments', 0, 'missing', 1]);
<Form.List name="attachments" rules={[{ type: 'array', max: 3 }]} />;
// @ts-expect-error unknown field names must not compile
formRef.current?.scrollToField(['claimant', 'missing']);
const subpathForm: SubpathFormInstance<ClaimValues> | null = formRef.current;
const subpathOptions: SubpathFormScrollOptions = scrollOptions;
subpathForm?.scrollToField(['claimant', 'email'], subpathOptions);

// Existing callers may omit the value generic, as with rc-form's original hook.
function useDefaultFormContract() {
  const [form] = Form.useForm();
  const email: string = form.getFieldsValue().claimant.email;
  return email;
}
void useDefaultFormContract;

const buttonRef = createRef<HTMLButtonElement>();
const inputRef = createRef<HTMLInputElement>();
const textareaRef = createRef<HTMLTextAreaElement>();
const switchRef = createRef<HTMLButtonElement>();
const selectRef = createRef<SelectRef>();
const pickerRef = createRef<PickerRef>();

const buttonVariant: ButtonVariant = 'outlined';
const buttonShape: ButtonShape = 'round';
<Button
  ref={buttonRef}
  variant={buttonVariant}
  shape={buttonShape}
  danger
  block
>
  Save
</Button>;
<Checkbox ref={inputRef} required>
  Accept
</Checkbox>;
<Radio ref={inputRef}>Option</Radio>;
<Input ref={inputRef} status="warning" />;
<InputNumber ref={inputRef} status="error" thousandsSeparator="::" />;
<Textarea ref={textareaRef} status="warning" />;
<Switch ref={switchRef} />;
<Select ref={selectRef} options={[]} />;
<DatePicker ref={pickerRef} />;
<RangePicker ref={pickerRef} />;

interface Person {
  id: number;
  name: string;
}

const columns: TableColumn<Person>[] = [
  { dataIndex: 'name', title: 'Name', render: (value) => String(value) },
];
<Table columns={columns} dataSource={[]} rowKey="id" />;

const invalidColumns: TableColumn<Person>[] = [
  // @ts-expect-error unknown record keys must not compile
  { dataIndex: 'missing', title: 'Missing' },
];
void invalidColumns;

// Field semantics must remain public in both React type environments.
const fieldAria = {
  id: 'booking',
  'aria-label': 'Booking',
  'aria-labelledby': 'booking-label',
  'aria-describedby': 'booking-help',
  'aria-errormessage': 'booking-error',
  'aria-invalid': true,
  'aria-required': true,
} as const;
<InputNumber {...fieldAria} />;
<DatePicker {...fieldAria} />;
<RangePicker {...fieldAria} />;
<Checkbox {...fieldAria} />;
<Radio {...fieldAria} />;
<Radio required aria-label="Choice" />;
<Switch {...fieldAria} />;
<Spinner aria-label="Loading results" />;
<Tabs aria-label="Details" items={[]} />;
<Modal
  open
  aria-label="Review"
  aria-describedby="review-help"
  okButtonProps={{ 'data-testid': 'approve' }}
/>;
<Drawer open aria-label="Details" aria-describedby="details-help" />;
<Popover aria-label="Actions" content="Details">
  <button type="button">Open</button>
</Popover>;

const customLocale: Partial<TaoLocale> = { ...zhCN, done: 'Confirm' };
<TaoProvider locale={customLocale}>
  <Select options={[]} mode="tags" maxTagCount="responsive" />
</TaoProvider>;

<TaoProvider
  locale={{
    messages: { loading: 'Loading records' },
    form: { string: { min: 'Too short' } },
  }}
>
  <InputNumber locale="fr-FR" value="1234567.89" />
</TaoProvider>;
