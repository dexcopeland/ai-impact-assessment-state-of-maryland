import type { ReactNode } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  contentsEntries,
  metaPair,
  type Block,
  type ReportDoc,
  type SignField,
  type TableRow,
} from "../engine/report";
import { DatePicker } from "./DatePicker";

export type SignoffEdit = (signId: string, fieldName: string, value: string) => void;

function fieldLabel(field: SignField): string {
  if (field.kind === "text" && field.label.startsWith("Title")) return "Title";
  return field.label;
}

function SignatureSpace() {
  return <div className="sign-write sign-signature" aria-hidden="true" />;
}

function SignControl({
  field,
  signId,
  onEdit,
}: {
  field: SignField;
  signId: string;
  onEdit: SignoffEdit;
}) {
  const id = `sign-${field.name}`;
  if (field.kind === "signature") return <SignatureSpace />;
  if (field.kind === "date") {
    return (
      <DatePicker
        id={id}
        className="sign-date w-auto min-w-44"
        value={/^\d{4}-\d{2}-\d{2}$/.test(field.value ?? "") ? (field.value ?? "") : ""}
        onChange={(value) => onEdit(signId, field.name, value)}
      />
    );
  }
  if (field.kind === "text") {
    return (
      <Input
        id={id}
        name={field.name}
        className="sign-text"
        type={field.name === "lead_email" ? "email" : "text"}
        autoComplete={
          field.name === "lead_name"
            ? "name"
            : field.name === "lead_email"
              ? "email"
              : field.name === "lead_title"
                ? "organization-title"
                : undefined
        }
        spellCheck={field.name === "lead_name" || field.name === "lead_email" ? false : undefined}
        autoCapitalize={field.name === "lead_email" ? "off" : undefined}
        autoCorrect={field.name === "lead_email" ? "off" : undefined}
        value={field.value ?? ""}
        onChange={(event) => onEdit(signId, field.name, event.target.value)}
      />
    );
  }
  const unexpected: never = field.kind;
  return unexpected;
}

function LeadSign({ block, onEdit }: { block: Block; onEdit: SignoffEdit }) {
  const fields = block.fields ?? [];
  const signId = block.signId ?? "";
  const signature = fields.find((field) => field.kind === "signature");
  return (
    <div className="sign-group">
      <section className="sign-box" id={signId === "lead" ? "lead-signoff" : undefined}>
        {block.text ? <p className="sign-label">{block.text}</p> : null}
        <div className="sign-inline">
          {fields
            .filter((field) => field.kind !== "signature")
            .map((field) => (
              <Field key={field.name} className="sign-inline-item">
                <FieldLabel htmlFor={`sign-${field.name}`} className="sign-label">
                  {fieldLabel(field)}
                </FieldLabel>
                <SignControl field={field} signId={signId} onEdit={onEdit} />
              </Field>
            ))}
        </div>
        {signature ? (
          <>
            <p className="sign-label" id="lead-signature-label">
              {signature.label}
            </p>
            <p className="sign-hint">
              Leave this blank. Sign it by hand on the printed copy, or in the PDF.
            </p>
            <SignatureSpace />
          </>
        ) : null}
      </section>
    </div>
  );
}

function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: TableRow[];
}) {
  const risk = columns[0] === "Priority";
  return (
    <table className={risk ? "inventory-table risk-table" : "inventory-table"}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={row.anchor ?? rowIndex} id={row.anchor}>
            {row.cells.map((cell, cellIndex) =>
              cell.scope === "row" ? (
                <th key={cellIndex} scope="row">
                  {cell.text}
                </th>
              ) : (
                <td key={cellIndex}>{cell.text}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AlertBlock({ block }: { block: Block }) {
  const variant = block.variant === "warning" ? "warning" : "info";
  return (
    <p className={`r-alert r-alert-${variant}`} role="note">
      {block.text}
    </p>
  );
}

function MetaList({ rows }: { rows: Block[] }) {
  return (
    <dl className="r-meta">
      {rows.map((row) => {
        const pair = metaPair(row);
        return (
          <div key={pair.label}>
            <dt>{pair.label}</dt>
            <dd>{pair.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function ContentsList({ title, blocks }: { title: string; blocks: Block[] }) {
  const entries = contentsEntries(blocks);
  return (
    <nav className="r-toc" aria-label={title}>
      <p className="r-toc-title">{title}</p>
      <ol>
        {entries.map((entry) => (
          <li key={entry.anchor} className={entry.type === "h3" ? "r-toc-sub" : undefined}>
            <a href={`#${entry.anchor}`}>{entry.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function BlockNode({
  block,
  blocks,
  onEdit,
}: {
  block: Block;
  blocks: Block[];
  onEdit: SignoffEdit;
}) {
  if (block.type === "sign") return <LeadSign block={block} onEdit={onEdit} />;
  if (block.type === "step") return null;
  if (block.type === "break") return <div className="sheet-break" />;
  if (block.type === "table")
    return <DataTable caption={block.text} columns={block.columns ?? []} rows={block.rows ?? []} />;
  if (block.type === "alert") return <AlertBlock block={block} />;
  if (block.type === "meta") return <MetaList rows={[block]} />;
  if (block.type === "toc") return <ContentsList title={block.text} blocks={blocks} />;
  const className = block.text.startsWith("Aligned to:")
    ? `r-${block.type} r-aligned`
    : `r-${block.type}`;
  const content = block.text;
  if (block.type === "h1")
    return (
      <h1 id={block.anchor} className={`${className} report-title`}>
        {content}
      </h1>
    );
  if (block.type === "h2")
    return (
      <h2 id={block.anchor} className={className}>
        {content}
      </h2>
    );
  if (block.type === "h3")
    return (
      <h3 id={block.anchor} className={className}>
        {content}
      </h3>
    );
  if (
    block.type === "p" ||
    block.type === "label" ||
    block.type === "field" ||
    block.type === "note" ||
    block.type === "qa" ||
    block.type === "bullet" ||
    block.type === "sub"
  ) {
    return (
      <p id={block.anchor} className={className}>
        {content}
      </p>
    );
  }
  const unexpected: never = block.type;
  return unexpected;
}

function Blocks({ blocks, onEdit }: { blocks: Block[]; onEdit: SignoffEdit }) {
  const nodes: ReactNode[] = [];
  let steps: Block[] = [];
  const flush = () => {
    if (steps.length === 0) return;
    const items = steps;
    steps = [];
    nodes.push(
      <ol key={`steps-${nodes.length}`} className="r-steps">
        {items.map((block, index) => (
          <li key={`${block.text}-${index}`}>
            {block.link ? <a href={`#${block.link}`}>{block.text}</a> : block.text}
            {(block.aside ?? "")
              .split("\n")
              .filter(Boolean)
              .map((line) => (
                <div key={line} className="r-aside">
                  {line}
                </div>
              ))}
          </li>
        ))}
      </ol>,
    );
  };
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block.type === "step") {
      steps.push(block);
      continue;
    }
    flush();
    if (block.type === "meta") {
      const rows = [block];
      while (blocks[index + 1]?.type === "meta") {
        index += 1;
        rows.push(blocks[index]);
      }
      nodes.push(<MetaList key={`meta-${index}`} rows={rows} />);
      continue;
    }
    nodes.push(
      <BlockNode key={`${block.type}-${index}`} block={block} blocks={blocks} onEdit={onEdit} />,
    );
  }
  flush();
  return <>{nodes}</>;
}

export function ReportArticle({ doc, onEdit }: { doc: ReportDoc; onEdit: SignoffEdit }) {
  return (
    <article className="sheet" id="report">
      {doc.documents.map((part, index) => (
        <section key={part.key} className="doc-part" aria-label={part.title}>
          {index > 0 ? <hr className="doc-rule" /> : null}
          <Blocks blocks={part.blocks} onEdit={onEdit} />
        </section>
      ))}
    </article>
  );
}
