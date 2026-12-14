import { Alert, Platform, Share } from 'react-native';

export interface PdfDocumentSpec {
  title: string;
  subtitle?: string;
  subject?: string;
  level?: string;
  sections: { heading: string; body: string }[];
  footerNote?: string;
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPrintableHtml(doc: PdfDocumentSpec): string {
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const sectionsHtml = doc.sections
    .filter((s) => s.heading || s.body)
    .map(
      (s) => `
      <section class="sec">
        <h2>${escapeHtml(s.heading)}</h2>
        <div class="body">${escapeHtml(s.body).replace(/\n/g, '<br/>')}</div>
      </section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(doc.title)}</title>
<style>
  @page { margin: 20mm 18mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    color: #1F2937;
    line-height: 1.58;
    font-size: 13px;
    margin: 0;
    padding: 0;
  }
  header {
    border-bottom: 2.5px solid #579A70;
    padding-bottom: 12px;
    margin-bottom: 18px;
  }
  .brand {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #579A70;
  }
  h1 {
    font-size: 22px;
    font-weight: 800;
    margin: 4px 0 6px;
    color: #111827;
  }
  .meta {
    font-size: 12px;
    color: #4B5563;
  }
  .sec {
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  h2 {
    font-size: 14.5px;
    font-weight: 800;
    color: #245B3B;
    margin: 0 0 6px;
    padding-left: 8px;
    border-left: 3.5px solid #F07867;
  }
  .body {
    white-space: normal;
    color: #1F2937;
  }
  footer {
    margin-top: 26px;
    padding-top: 10px;
    border-top: 1px solid #E5E7EB;
    font-size: 10.5px;
    color: #6B7280;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>
  <header>
    <div class="brand">LearnyMol Teacher Studio</div>
    <h1>${escapeHtml(doc.title)}</h1>
    <div class="meta">
      ${doc.subject ? `${escapeHtml(doc.subject)}` : ''}
      ${doc.level ? ` · ${escapeHtml(doc.level)}` : ''}
      ${doc.subtitle ? ` · ${escapeHtml(doc.subtitle)}` : ''}
      · Generated ${escapeHtml(dateStr)}
    </div>
  </header>
  ${sectionsHtml}
  <footer>
    <span>${escapeHtml(doc.footerNote || 'Prepared with LearnyMol Teacher Studio')}</span>
    <span>${escapeHtml(dateStr)}</span>
  </footer>
</body>
</html>`;
}

/**
 * Exports any Teacher Studio document (Lesson Notes, Scheme of Work, Exam Paper)
 * as a clean formatted PDF on both Mobile (Android/iOS via expo-print + expo-sharing)
 * and Web (formatted print-to-PDF document window).
 */
export async function exportDocumentAsPdf(doc: PdfDocumentSpec): Promise<void> {
  const html = buildPrintableHtml(doc);

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      const win = window.open('', '_blank', 'width=860,height=920');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => {
          try {
            win.print();
          } catch {
            // User can use Ctrl+P / Save as PDF in the opened preview tab
          }
        }, 250);
        return;
      }
      // Fallback if popup blocked: download printable HTML file
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 48)}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Print = require('expo-print');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sharing = require('expo-sharing');
    const result = await Print.printToFileAsync({ html });
    if (result?.uri) {
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(result.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Export ${doc.title} (PDF)`,
          UTI: 'com.adobe.pdf',
        });
        return;
      }
    }
    throw new Error('Sharing unavailable');
  } catch {
    // Graceful text fallback if native print module is unavailable in Expo Go
    const plain = [
      doc.title,
      doc.subtitle ?? '',
      '',
      ...doc.sections.map((s) => `${s.heading}\n${s.body}\n`),
    ].join('\n');
    try {
      await Share.share({ title: doc.title, message: plain });
    } catch {
      Alert.alert('Export Error', 'Could not export the PDF document right now.');
    }
  }
}
