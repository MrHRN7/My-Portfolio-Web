import '@fontsource/jetbrains-mono/latin-400.css';
import { ArrowUpLeft, Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { parseMarkdownBlocks, type InlineNode } from '../lib/markdown';
import type { ChatLanguage } from '../types/chat';
import type { PageId } from '../types/portfolio';

interface MarkdownMessageProps {
  content: string;
  lang: ChatLanguage;
  onJump: (page: PageId, slug?: string) => void;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      dir="ltr"
      className="my-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-zinc-800 bg-zinc-900/90 text-[11px] text-zinc-400">
        <span className="font-mono-num">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="کپی کد"
          className="inline-flex items-center gap-1 text-zinc-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono-num">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineNodes(
  nodes: InlineNode[],
  onJump: (page: PageId, slug?: string) => void,
  keyPrefix: string
): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.text}</span>;
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-zinc-950 dark:text-white">
            {renderInlineNodes(node.children, onJump, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInlineNodes(node.children, onJump, key)}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            dir="ltr"
            className="px-1.5 py-0.5 rounded bg-zinc-200/75 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-[12px] font-mono-num inline-block"
          >
            {node.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-violet-600 dark:text-violet-400 underline underline-offset-2 hover:text-violet-500"
          >
            {node.label}
          </a>
        );
      case 'jump':
        return (
          <button
            key={key}
            type="button"
            onClick={() => onJump(node.page, node.slug)}
            className="inline-flex items-center gap-0.5 text-violet-600 dark:text-violet-400 underline underline-offset-2 decoration-violet-500/50 hover:text-violet-500 font-medium cursor-pointer"
          >
            <span>{node.label}</span>
            <ArrowUpLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
          </button>
        );
    }
  });
}

export function MarkdownMessage({ content, lang, onJump }: MarkdownMessageProps) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div dir={lang === 'en' ? 'ltr' : 'rtl'} className="space-y-2 text-[13.5px] leading-[1.75]">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;
        switch (block.type) {
          case 'heading': {
            const Tag = block.level <= 2 ? 'h3' : 'h4';
            return (
              <Tag
                key={key}
                className="font-bold text-zinc-900 dark:text-white text-[13.5px] pt-1"
              >
                {renderInlineNodes(block.children, onJump, key)}
              </Tag>
            );
          }
          case 'paragraph':
            return (
              <p key={key} className="whitespace-pre-wrap break-words">
                {renderInlineNodes(block.children, onJump, key)}
              </p>
            );
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="px-3 py-2 rounded-lg bg-zinc-200/50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 text-[12.5px]"
              >
                {renderInlineNodes(block.children, onJump, key)}
              </blockquote>
            );
          case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag
                key={key}
                className={`space-y-1 ${
                  block.ordered ? 'list-decimal' : 'list-disc'
                } ${lang === 'en' ? 'pl-5' : 'pr-5'}`}
              >
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-i-${itemIdx}`} className="break-words">
                    {renderInlineNodes(item, onJump, `${key}-i-${itemIdx}`)}
                  </li>
                ))}
              </ListTag>
            );
          }
          case 'codeblock':
            return <CodeBlock key={key} code={block.code} lang={block.lang} />;
          case 'hr':
            return <hr key={key} className="my-2 border-zinc-200 dark:border-zinc-800" />;
        }
      })}
    </div>
  );
}
