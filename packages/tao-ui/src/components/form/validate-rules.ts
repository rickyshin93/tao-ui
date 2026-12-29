import { isValidElement, type ReactNode } from 'react';
import { arrayValidationConcurrency } from '../../form-parameters';
import type {
  InternalNamePath,
  RuleObject,
  RuleType,
  StandardSchemaV1,
  ValidateMessage,
  ValidateMessages,
} from './form-types';

const TYPE_TEMPLATE = `'\${name}' is not a valid \${type}`;

export const DEFAULT_VALIDATE_MESSAGES: ValidateMessages = {
  default: `Validation error on field '\${name}'`,
  required: `'\${name}' is required`,
  enum: `'\${name}' must be one of [\${enum}]`,
  whitespace: `'\${name}' cannot be empty`,
  date: {
    format: `'\${name}' date is invalid for format \${format}`,
    parse: `'\${name}' could not be parsed as date`,
    invalid: `'\${name}' is invalid date`,
  },
  types: {
    string: TYPE_TEMPLATE,
    method: TYPE_TEMPLATE,
    array: TYPE_TEMPLATE,
    object: TYPE_TEMPLATE,
    number: TYPE_TEMPLATE,
    date: TYPE_TEMPLATE,
    boolean: TYPE_TEMPLATE,
    integer: TYPE_TEMPLATE,
    float: TYPE_TEMPLATE,
    regexp: TYPE_TEMPLATE,
    email: TYPE_TEMPLATE,
    url: TYPE_TEMPLATE,
    hex: TYPE_TEMPLATE,
    tel: TYPE_TEMPLATE,
  },
  string: {
    len: `'\${name}' must be exactly \${len} characters`,
    min: `'\${name}' must be at least \${min} characters`,
    max: `'\${name}' cannot be longer than \${max} characters`,
    range: `'\${name}' must be between \${min} and \${max} characters`,
  },
  number: {
    len: `'\${name}' must equal \${len}`,
    min: `'\${name}' cannot be less than \${min}`,
    max: `'\${name}' cannot be greater than \${max}`,
    range: `'\${name}' must be between \${min} and \${max}`,
  },
  array: {
    len: `'\${name}' must be exactly \${len} in length`,
    min: `'\${name}' cannot be less than \${min} in length`,
    max: `'\${name}' cannot be greater than \${max} in length`,
    range: `'\${name}' must be between \${min} and \${max} in length`,
  },
  pattern: {
    mismatch: `'\${name}' does not match pattern \${pattern}`,
  },
};

function resolveMessageTemplate(
  template: ValidateMessage | undefined,
  fallback?: ValidateMessage,
): string {
  const chosen = template ?? fallback ?? '';
  return typeof chosen === 'function' ? chosen() : chosen;
}

export function formatMessage(
  template: ValidateMessage | undefined,
  variables: Record<string, unknown>,
  fallback?: ValidateMessage,
): string {
  const raw = resolveMessageTemplate(template, fallback);
  return raw.replace(/\$\{(\w+)\}/g, (match, key) => {
    if (!Object.hasOwn(variables, key) || variables[key] === undefined) {
      return match;
    }
    return String(variables[key]);
  });
}

function isEmptyForRule(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'string' && value.length === 0) return true;
  return false;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_RE = /^#?([a-f0-9]{6}|[a-f0-9]{3})$/i;
const TEL_RE = /^[+\d().\-\s]{5,}$/;

function isValidUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !value) return false;
  try {
    const parsed = new URL(value);
    return Boolean(parsed.protocol && parsed.host);
  } catch {
    return false;
  }
}

function isValidDateValue(value: unknown): boolean {
  if (value instanceof Date) return !Number.isNaN(value.getTime());
  if (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { isValid?: () => boolean }).isValid === 'function'
  ) {
    return (value as { isValid: () => boolean }).isValid();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return !Number.isNaN(new Date(value).getTime());
  }
  return false;
}

function matchesRuleType(value: unknown, type: RuleType | 'array'): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'method':
      return typeof value === 'function';
    case 'regexp':
      if (value instanceof RegExp) return true;
      if (typeof value === 'string') {
        try {
          new RegExp(value);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'float':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        !Number.isInteger(value)
      );
    case 'object':
      return (
        typeof value === 'object' && value !== null && !Array.isArray(value)
      );
    case 'array':
      return Array.isArray(value);
    case 'date':
      return isValidDateValue(value);
    case 'email':
      return typeof value === 'string' && EMAIL_RE.test(value);
    case 'url':
      return isValidUrl(value);
    case 'hex':
      return typeof value === 'string' && HEX_RE.test(value);
    case 'tel':
      return typeof value === 'string' && TEL_RE.test(value);
    case 'enum':
      return true;
    default:
      return true;
  }
}

export type RuleMessage = NonNullable<RuleObject['message']>;

function textContent(node: ReactNode): string {
  if (isValidElement<{ children?: ReactNode; 'aria-label'?: string }>(node)) {
    return node.props['aria-label'] ?? textContent(node.props.children);
  }
  if (Array.isArray(node)) return node.map(textContent).join('');
  return node == null || typeof node === 'boolean' || typeof node === 'object'
    ? ''
    : String(node);
}

// Form.Item renders the original element. Public field snapshots use strings.
export function messageText(message: RuleMessage): string {
  return typeof message === 'string'
    ? message
    : textContent(message) || 'Validation failed';
}

function getExplicitMessage(
  rule: RuleObject,
  variables: Record<string, unknown>,
): RuleMessage | null {
  if (rule.message == null) return null;
  if (typeof rule.message === 'string') {
    return formatMessage(rule.message, variables);
  }
  return rule.message;
}

function inferRangeCategory(
  value: unknown,
  type?: RuleType | 'array',
): 'string' | 'number' | 'array' | null {
  if (type === 'number' || type === 'integer' || type === 'float') {
    return typeof value === 'number' ? 'number' : null;
  }
  if (type === 'array') return Array.isArray(value) ? 'array' : null;
  if (type === 'string') return typeof value === 'string' ? 'string' : null;
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'string') return 'string';
  return null;
}

async function runCustomValidator(
  rule: RuleObject,
  value: unknown,
): Promise<string[]> {
  if (!rule.validator) return [];
  const validator = rule.validator;
  if (validator.length >= 3) {
    return new Promise<string[]>((resolve) => {
      let settled = false;
      const done = (error?: string | Error) => {
        if (settled) return;
        settled = true;
        if (!error) resolve([]);
        else resolve([error instanceof Error ? error.message : String(error)]);
      };
      const fail = (error: unknown) =>
        done(error instanceof Error ? error : new Error(String(error)));
      try {
        const ret = validator(rule, value, done);
        if (ret && typeof (ret as Promise<unknown>).then === 'function') {
          (ret as Promise<unknown>).then(
            (result) => done(result instanceof Error ? result : undefined),
            fail,
          );
        }
      } catch (err) {
        fail(err);
      }
    });
  }

  try {
    const ret = await validator(rule, value, () => {});
    if (ret instanceof Error) return [ret.message];
    return [];
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
}

export async function validateSingleRule(
  namePath: InternalNamePath,
  rawValue: unknown,
  rule: RuleObject,
  messages: ValidateMessages,
  messageVariables?: Record<string, string>,
): Promise<RuleMessage[]> {
  const fieldName = namePath.join('.');
  const variables: Record<string, unknown> = {
    label: messageVariables?.label ?? fieldName,
    ...messageVariables,
    name: fieldName,
    type: rule.type,
    min: rule.min,
    max: rule.max,
    len: rule.len,
    enum: rule.enum?.join(', '),
    pattern: rule.pattern?.toString(),
  };

  const explicit = getExplicitMessage(rule, variables);
  let value = rawValue;
  if (rule.transform) {
    try {
      value = rule.transform(rawValue);
    } catch (error) {
      return [
        explicit ?? (error instanceof Error ? error.message : String(error)),
      ];
    }
  }
  const pickMessage = (
    template: ValidateMessage | undefined,
    fallback: ValidateMessage | undefined,
  ) => explicit ?? formatMessage(template, variables, fallback);

  // 1. Custom validator takes full ownership when provided (matching async-validator).
  if (rule.validator) {
    if (rule.required && isEmptyForRule(value)) {
      return [
        pickMessage(messages.required, DEFAULT_VALIDATE_MESSAGES.required),
      ];
    }
    const customErrors = await runCustomValidator(rule, value);
    if (customErrors.length > 0) {
      return explicit ? [explicit] : customErrors;
    }
    return [];
  }

  // 2. Required check
  if (rule.required && isEmptyForRule(value)) {
    return [pickMessage(messages.required, DEFAULT_VALIDATE_MESSAGES.required)];
  }

  // Optional empty values skip remaining built-in checks (unless whitespace applies).
  if (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.length === 0)
  ) {
    return [];
  }

  // 3. Whitespace check
  if (rule.whitespace && typeof value === 'string' && value.trim() === '') {
    return [
      pickMessage(messages.whitespace, DEFAULT_VALIDATE_MESSAGES.whitespace),
    ];
  }

  // 4. Type check
  if (rule.type && !matchesRuleType(value, rule.type)) {
    const typeKey = rule.type as keyof NonNullable<ValidateMessages['types']>;
    if (rule.type === 'date') {
      return [
        pickMessage(
          messages.date?.invalid ?? messages.types?.date,
          DEFAULT_VALIDATE_MESSAGES.date?.invalid,
        ),
      ];
    }
    return [
      pickMessage(
        messages.types?.[typeKey],
        DEFAULT_VALIDATE_MESSAGES.types?.[typeKey] ??
          DEFAULT_VALIDATE_MESSAGES.default,
      ),
    ];
  }

  // 5. Enum check
  if (rule.enum && !rule.enum.includes(value)) {
    return [pickMessage(messages.enum, DEFAULT_VALIDATE_MESSAGES.enum)];
  }

  // 6. Pattern check
  if (rule.pattern && typeof value === 'string') {
    const pattern =
      rule.pattern.global || rule.pattern.sticky
        ? new RegExp(rule.pattern)
        : rule.pattern;
    if (!pattern.test(value)) {
      return [
        pickMessage(
          messages.pattern?.mismatch,
          DEFAULT_VALIDATE_MESSAGES.pattern?.mismatch,
        ),
      ];
    }
  }

  // 7. Length / numeric range check
  const category = inferRangeCategory(value, rule.type);
  if (
    category &&
    (rule.len !== undefined || rule.min !== undefined || rule.max !== undefined)
  ) {
    const measure =
      typeof value === 'string'
        ? Array.from(value).length
        : Array.isArray(value)
          ? value.length
          : (value as number);
    const catMessages = messages[category];
    const defaultCat = DEFAULT_VALIDATE_MESSAGES[category];

    if (rule.len !== undefined && measure !== rule.len) {
      return [pickMessage(catMessages?.len, defaultCat?.len)];
    }
    if (rule.min !== undefined && rule.max !== undefined) {
      if (measure < rule.min || measure > rule.max) {
        return [pickMessage(catMessages?.range, defaultCat?.range)];
      }
    } else if (rule.min !== undefined && measure < rule.min) {
      return [pickMessage(catMessages?.min, defaultCat?.min)];
    } else if (rule.max !== undefined && measure > rule.max) {
      return [pickMessage(catMessages?.max, defaultCat?.max)];
    }
  }

  // 8. Array defaultField validation
  if (
    rule.type === 'array' &&
    'defaultField' in rule &&
    rule.defaultField &&
    Array.isArray(value)
  ) {
    const itemRule = rule.defaultField;
    const items = value;
    const itemErrors: RuleMessage[][] = new Array(items.length);
    let nextIndex = 0;
    async function validateItems() {
      while (nextIndex < itemErrors.length) {
        const index = nextIndex++;
        itemErrors[index] = await validateSingleRule(
          [...namePath, index],
          items[index],
          itemRule,
          messages,
          messageVariables,
        );
      }
    }
    await Promise.all(
      Array.from(
        { length: Math.min(items.length, arrayValidationConcurrency) },
        validateItems,
      ),
    );
    return itemErrors.flat();
  }

  return [];
}

export async function validateStandardSchema(
  schema: StandardSchemaV1,
  value: unknown,
): Promise<string[]> {
  try {
    const result = await schema['~standard'].validate(value);
    return result.issues?.map((issue) => issue.message) ?? [];
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
}

export async function validateFieldRules(options: {
  namePath: InternalNamePath;
  value: unknown;
  rules: RuleObject[];
  messages: ValidateMessages;
  validateFirst?: boolean | 'parallel';
  messageVariables?: Record<string, string>;
  schema?: StandardSchemaV1;
}): Promise<{ errors: RuleMessage[]; warnings: RuleMessage[] }> {
  const {
    namePath,
    value,
    rules,
    messages,
    validateFirst = false,
    messageVariables,
    schema,
  } = options;
  const validate = (rule: RuleObject) =>
    validateSingleRule(namePath, value, rule, messages, messageVariables);

  if (validateFirst === 'parallel') {
    return new Promise((resolve, reject) => {
      const warnings: RuleMessage[][] = [];
      const onErrors = (errors: RuleMessage[]) => {
        if (errors.length) resolve({ errors, warnings: warnings.flat() });
      };
      const checks = rules.map(async (rule, index) => {
        const result = await validate(rule);
        if (rule.warningOnly) warnings[index] = result;
        else onErrors(result);
      });
      if (schema)
        checks.push(validateStandardSchema(schema, value).then(onErrors));
      Promise.all(checks).then(
        () => resolve({ errors: [], warnings: warnings.flat() }),
        reject,
      );
    });
  }

  const errors: RuleMessage[] = [];
  const warnings: RuleMessage[] = [];

  if (schema) {
    const schemaErrors = await validateStandardSchema(schema, value);
    errors.push(...schemaErrors);
    if (validateFirst === true && errors.length > 0) {
      return { errors, warnings };
    }
  }

  for (const rule of rules) {
    const ruleMsgs = await validate(rule);
    if (!ruleMsgs.length) continue;
    if (rule.warningOnly) {
      warnings.push(...ruleMsgs);
    } else {
      errors.push(...ruleMsgs);
      if (validateFirst === true) break;
    }
  }

  return { errors, warnings };
}
