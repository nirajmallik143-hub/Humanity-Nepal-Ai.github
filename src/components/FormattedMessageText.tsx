import React from 'react';

interface FormattedMessageTextProps {
  text: string;
}

function renderInlineFormatting(line: string): React.ReactNode[] {
  // Split on **bold** and `code/formula` spans safely without raw HTML injection
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-950/80 border border-cyan-500/20 font-mono text-[11px] sm:text-xs text-cyan-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export const FormattedMessageText: React.FC<FormattedMessageTextProps> = ({ text }) => {
  const blocks = text.split(/\n{2,}/);

  return (
    <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed" dir="auto">
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trimEnd())
          .filter((l) => l.trim().length > 0);

        if (lines.length === 0) return null;

        const isBulletList = lines.every((l) => /^[-*•]\s+/.test(l.trim()));
        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-cyan-400">
              {lines.map((l, lIdx) => (
                <li key={lIdx} dir="auto">
                  {renderInlineFormatting(l.trim().replace(/^[-*•]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        const isNumberedList = lines.every((l) => /^\d+[.)]\s+/.test(l.trim()));
        if (isNumberedList) {
          return (
            <ol key={bIdx} className="space-y-1.5 pl-5 list-decimal marker:text-emerald-300 marker:font-semibold">
              {lines.map((l, lIdx) => (
                <li key={lIdx} dir="auto">
                  {renderInlineFormatting(l.trim().replace(/^\d+[.)]\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (/^#{1,3}\s+/.test(trimmed)) {
                return (
                  <p key={lIdx} dir="auto" className="font-bold text-cyan-200 text-xs sm:text-sm pt-0.5">
                    {renderInlineFormatting(trimmed.replace(/^#{1,3}\s+/, ''))}
                  </p>
                );
              }
              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <p key={lIdx} dir="auto" className="pl-3 flex items-start gap-2">
                    <span className="text-cyan-400 mt-0.5">•</span>
                    <span>{renderInlineFormatting(trimmed.replace(/^[-*•]\s+/, ''))}</span>
                  </p>
                );
              }
              return (
                <p key={lIdx} dir="auto">
                  {renderInlineFormatting(trimmed)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
