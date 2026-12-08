"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import type { AiTableColumn, AiTableRow } from "./types";
import { InteractiveDataTable } from "./ai-visuals";

export function renderInlineMarkdown(line: string): ReactNode {
  const parts = line.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s](?:[^*]*[^*\s])?\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
      return (
        <strong key={index}>
          <em>{part.slice(3, -3)}</em>
        </strong>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

type MarkdownBlock =
  | { type: "heading"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "blockquote"; lines: string[] }
  | { type: "code"; code: string }
  | { type: "hr" }
  | { type: "table"; columns: AiTableColumn[]; rows: AiTableRow[] }
  | { type: "p"; lines: string[] };

function stripInlineMarkers(cell: string): string {
  return cell
    .replace(/^\*\*(.+)\*\*$/, "$1")
    .replace(/^`(.+)`$/, "$1")
    .trim();
}

function splitMarkdownTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, "|").trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = splitMarkdownTableRow(trimmed);
  return cells.length >= 2 && cells.every((cell) => /^:?-{1,}:?$/.test(cell));
}

function parseCellAlignments(separatorLine: string): Array<"left" | "right" | "center" | undefined> {
  return splitMarkdownTableRow(separatorLine).map((cell) => {
    const startsColon = cell.startsWith(":");
    const endsColon = cell.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    if (startsColon) return "left";
    return undefined;
  });
}

function looksLikeTableHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitMarkdownTableRow(trimmed);
  return cells.length >= 2 && cells.some((c) => c.length > 0);
}

export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const rawLines = content.replace(/\r\n/g, "\n").split("\n");
  let sawBlankLine = true;
  let index = 0;

  while (index < rawLines.length) {
    const rawLine = rawLines[index] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      sawBlankLine = true;
      index += 1;
      continue;
    }

    // 1. Fenced code blocks (``` ... ```)
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < rawLines.length) {
        const current = rawLines[index] ?? "";
        if (current.trim().startsWith("```")) {
          index += 1;
          break;
        }
        codeLines.push(current);
        index += 1;
      }
      if (codeLines.length > 0) {
        blocks.push({ type: "code", code: codeLines.join("\n") });
      }
      sawBlankLine = false;
      continue;
    }

    // 2. GFM Markdown Table (header row followed immediately by |---|---:| separator row)
    const nextLine = rawLines[index + 1];
    if (nextLine !== undefined && looksLikeTableHeaderLine(trimmed) && isTableSeparatorLine(nextLine)) {
      const headerCells = splitMarkdownTableRow(trimmed).map(stripInlineMarkers);
      const alignments = parseCellAlignments(nextLine);
      const columns: AiTableColumn[] = headerCells.map((label, colIdx) => ({
        label: label || `Cột ${colIdx + 1}`,
        align: alignments[colIdx],
      }));

      index += 2;
      const rows: AiTableRow[] = [];
      while (index < rawLines.length) {
        const candidate = (rawLines[index] ?? "").trim();
        if (!candidate || !candidate.includes("|")) break;
        if (isTableSeparatorLine(candidate)) {
          index += 1;
          continue;
        }
        const rawCells = splitMarkdownTableRow(candidate).map(stripInlineMarkers);
        if (rawCells.length === 0 || rawCells.every((c) => !c)) break;
        const normalizedCells = columns.map((_, colIdx) => rawCells[colIdx] ?? "—");
        rows.push({ cells: normalizedCells });
        index += 1;
      }

      if (columns.length >= 2 && rows.length > 0) {
        blocks.push({ type: "table", columns, rows });
        sawBlankLine = true;
        continue;
      }
    }

    // 3. Horizontal rule (--- or ***)
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      sawBlankLine = true;
      index += 1;
      continue;
    }

    // 4. Headings (# .. ####)
    const headingMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
    if (headingMatch?.[1]) {
      blocks.push({ type: "heading", text: headingMatch[1].trim() });
      sawBlankLine = false;
      index += 1;
      continue;
    }

    // 5. Blockquote / Insight Callout (> ...)
    const quoteMatch = /^>\s?(.*)$/.exec(trimmed);
    if (quoteMatch) {
      const lineText = quoteMatch[1]?.trim() ?? "";
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "blockquote" && !sawBlankLine) {
        if (lineText) prev.lines.push(lineText);
      } else if (lineText) {
        blocks.push({ type: "blockquote", lines: [lineText] });
      }
      sawBlankLine = false;
      index += 1;
      continue;
    }

    // 6. Unordered bullet list
    const bulletMatch = /^[-•*]\s+(.+)$/.exec(trimmed);
    if (bulletMatch?.[1]) {
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "ul" && !sawBlankLine) {
        prev.items.push(bulletMatch[1]);
      } else {
        blocks.push({ type: "ul", items: [bulletMatch[1]] });
      }
      sawBlankLine = false;
      index += 1;
      continue;
    }

    // 7. Ordered numbered list
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (orderedMatch?.[1]) {
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "ol" && !sawBlankLine) {
        prev.items.push(orderedMatch[1]);
      } else {
        blocks.push({ type: "ol", items: [orderedMatch[1]] });
      }
      sawBlankLine = false;
      index += 1;
      continue;
    }

    // 8. Standard paragraph
    const prev = blocks[blocks.length - 1];
    if (prev?.type === "p" && !sawBlankLine) {
      prev.lines.push(rawLine.trimEnd());
    } else {
      blocks.push({ type: "p", lines: [rawLine.trimEnd()] });
    }
    sawBlankLine = false;
    index += 1;
  }

  return blocks;
}

export function AiMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  return (
    <div className="gis-ai-markdown">
      {blocks.map((block, blockIndex) => {
        if (block.type === "heading") {
          return (
            <h4 key={blockIndex} className="gis-ai-heading">
              {renderInlineMarkdown(block.text)}
            </h4>
          );
        }
        if (block.type === "hr") {
          return <hr key={blockIndex} className="gis-ai-divider" />;
        }
        if (block.type === "blockquote") {
          return (
            <blockquote key={blockIndex} className="gis-ai-callout">
              {block.lines.map((line, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {renderInlineMarkdown(line)}
                </Fragment>
              ))}
            </blockquote>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={blockIndex} className="gis-ai-codeblock">
              <code>{block.code}</code>
            </pre>
          );
        }
        if (block.type === "table") {
          return (
            <InteractiveDataTable
              key={blockIndex}
              columns={block.columns}
              rows={block.rows}
              allowChartToggle
            />
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={blockIndex}>
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={blockIndex}>
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={blockIndex}>
            {block.lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {renderInlineMarkdown(line)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
