import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Checkbox,
  Dialog,
  Dropdown,
  EmptyState,
  ErrorState,
  FormField,
  Heading,
  IconButton,
  Input,
  Label,
  LoadingState,
  PageHeader,
  Pagination,
  Progress,
  Radio,
  Select,
  StatCard,
  Table,
  Tabs,
  Text,
  Textarea,
  Tooltip,
} from '../src/components/common';

describe('ZHIQ Design System Tokens & Shared Primitives', () => {
  it('defines semantic color, typography scale, spacing, and radius tokens in tokens.css and base.css', () => {
    const tokensCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/tokens.css'),
      'utf8'
    );
    const baseCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/base.css'),
      'utf8'
    );

    for (const token of [
      '--primary:',
      '--primary-hover:',
      '--primary-active:',
      '--secondary:',
      '--accent:',
      '--bg:',
      '--surface:',
      '--surface-elevated:',
      '--border:',
      '--success:',
      '--warning:',
      '--error:',
      '--info:',
      '--font-family-base:',
      '--type-display:',
      '--type-h1:',
      '--type-h2:',
      '--type-body:',
      '--radius-card:',
      '--radius-dialog:',
    ]) {
      expect(tokensCss).toContain(token);
    }

    for (const cls of [
      '.type-display',
      '.type-h1',
      '.type-h2',
      '.type-h3',
      '.type-body',
      '.type-caption',
      '.type-label',
    ]) {
      expect(baseCss).toContain(cls);
    }
  });

  it('renders Typography, Buttons, Form Controls, Cards, Feedback, and Navigation primitives with accessible roles', () => {
    const html = renderToStaticMarkup(
      <div>
        <PageHeader title="匯入題庫" description="上傳教材並解析題目" />
        <Heading level="h1">主標題</Heading>
        <Text variant="body">標準內文段落</Text>
        <Label required>題庫名稱</Label>
        <Button variant="primary" loading>
          儲存題庫
        </Button>
        <Button variant="destructive">刪除題庫</Button>
        <IconButton label="說明">?</IconButton>
        <FormField label="電子郵件" htmlFor="email-input" required error="格式不正確">
          <Input id="email-input" hasError defaultValue="bad" />
        </FormField>
        <Select aria-label="科目">
          <option value="math">數學</option>
        </Select>
        <Textarea aria-label="備註" defaultValue="測試" />
        <Checkbox label="同意規範" defaultChecked />
        <Radio label="私人題庫" name="vis" defaultChecked />
        <Card variant="elevated">
          <Badge tone="gold">公開</Badge>
          <StatCard label="題目數" value={12} />
        </Card>
        <Alert tone="success" title="操作成功">
          已建立題庫
        </Alert>
        <Progress value={60} label="解析進度" />
        <LoadingState />
        <ErrorState message="載入失敗" onRetry={vi.fn()} />
        <EmptyState title="尚無題庫" description="請先匯入教材" />
        <Tabs
          items={[
            { id: 'all', label: '全部', badge: 5 },
            { id: 'mine', label: '我的' },
          ]}
          activeId="all"
          onChange={vi.fn()}
        />
        <Breadcrumb items={[{ label: '首頁', onClick: vi.fn() }, { label: '題庫中心' }]} />
        <Pagination page={1} totalPages={3} onPageChange={vi.fn()} />
        <Table>
          <thead>
            <tr>
              <th>名稱</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>微積分</td>
            </tr>
          </tbody>
        </Table>
        <Dialog open onClose={vi.fn()} title="確認動作">
          內容
        </Dialog>
        <Tooltip content="提示">
          <span>資訊</span>
        </Tooltip>
        <Dropdown trigger={<button type="button">選單</button>} items={[{ label: '編輯', onClick: vi.fn() }]} />
      </div>
    );

    expect(html).toContain('type-h1');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('zhiq-table');
  });
});
