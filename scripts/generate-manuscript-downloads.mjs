import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { jsPDF } from 'jspdf';

const source = fileURLToPath(new URL('../docs/bd-cmr-research-manuscript.md', import.meta.url));
const output = fileURLToPath(new URL('../public/', import.meta.url));
const stem = 'bd-cmr-research-manuscript';
const markdown = readFileSync(source, 'utf8');
mkdirSync(output, { recursive: true });
writeFileSync(`${output}${stem}.md`, markdown);

// The Markdown file remains the exact, link-rich source. These print copies use
// portable PostScript/standard-PDF fonts, so mathematical glyphs are spelled out.
const ascii = (value) => value
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/—/g, '--').replace(/–/g, '-')
  .replace(/→/g, ' -> ').replace(/×/g, ' x ')
  .replace(/⁻/g, '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (digit) => '0123456789'['⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(digit)])
  .replace(/•/g, '*').replace(/…/g, '...')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\x20-\x7E\n]/g, '');
const plain = (value) => ascii(value
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/\*\*|`|\*/g, '')
  .replace(/<[^>]*>/g, ''));

const blocks = [];
let tableHeaders = null;
for (const raw of markdown.split(/\r?\n/)) {
  const line = raw.trim();
  if (!line) { tableHeaders = null; continue; }
  const heading = line.match(/^(#{1,3})\s+(.+)$/);
  if (heading) {
    blocks.push({ kind: `h${heading[1].length}`, text: plain(heading[2]) });
    continue;
  }
  if (line.startsWith('|')) {
    const cells = line.split('|').slice(1, -1).map((cell) => plain(cell.trim()));
    if (cells.every((cell) => /^[-: ]+$/.test(cell))) continue;
    if (!tableHeaders) { tableHeaders = cells; continue; }
    blocks.push({ kind: 'table', text: cells.map((cell, i) => `${tableHeaders[i] ?? `Field ${i + 1}`}: ${cell}`).join('  |  ') });
    continue;
  }
  const numbered = line.match(/^(\d+)\.\s+(.+)$/);
  if (numbered) { blocks.push({ kind: 'list', text: `${numbered[1]}. ${plain(numbered[2])}` }); continue; }
  blocks.push({ kind: 'body', text: plain(line) });
}

const pdf = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
pdf.setProperties({ title: 'BD-CMR Research Manuscript', subject: 'Software design and research perspective', creator: 'BD-CMR manuscript export' });
pdf.setCreationDate(new Date(0));
pdf.setFileId(createHash('sha256').update(markdown).digest('hex').slice(0, 32));
const pageWidth = 612;
const pageHeight = 792;
const margin = 54;
const contentWidth = pageWidth - margin * 2;
const pageTop = 62;
const pageBottom = pageHeight - 55;
const psPages = [[]];
let page = 1;
let y = pageTop;
const fonts = {
  h1: { size: 17, leading: 22, gap: 16, font: 'bold' },
  h2: { size: 13, leading: 17, gap: 13, font: 'bold' },
  h3: { size: 11, leading: 15, gap: 10, font: 'bold' },
  body: { size: 10, leading: 14, gap: 7, font: 'normal' },
  list: { size: 10, leading: 14, gap: 6, font: 'normal' },
  table: { size: 9, leading: 12.5, gap: 7, font: 'normal' },
};
function nextPage() {
  pdf.addPage();
  psPages.push([]);
  page += 1;
  y = pageTop;
}
for (const block of blocks) {
  const style = fonts[block.kind];
  pdf.setFont('times', style.font);
  pdf.setFontSize(style.size);
  const lines = pdf.splitTextToSize(block.text, contentWidth);
  if (block.kind.startsWith('h') && y + style.leading * Math.min(lines.length, 2) + style.gap > pageBottom) nextPage();
  for (const line of lines) {
    if (y + style.leading > pageBottom) nextPage();
    pdf.setFont('times', style.font);
    pdf.setFontSize(style.size);
    pdf.text(line, margin, y);
    psPages[page - 1].push({ text: line, y, font: style.font, size: style.size });
    y += style.leading;
  }
  y += style.gap;
}
for (let index = 1; index <= pdf.getNumberOfPages(); index += 1) {
  pdf.setPage(index);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text('BD-CMR research manuscript | Not peer reviewed', margin, pageHeight - 28);
  pdf.text(String(index), pageWidth - margin, pageHeight - 28, { align: 'right' });
}
writeFileSync(`${output}${stem}.pdf`, Buffer.from(pdf.output('arraybuffer')));

const psEscape = (value) => value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const ps = ['%!PS-Adobe-3.0', '%%Title: BD-CMR Research Manuscript', '%%Creator: BD-CMR manuscript export', `%%Pages: ${psPages.length}`, '%%BoundingBox: 0 0 612 792', '%%EndComments'];
for (let index = 0; index < psPages.length; index += 1) {
  ps.push(`%%Page: ${index + 1} ${index + 1}`);
  for (const item of psPages[index]) {
    ps.push(`/Times-${item.font === 'bold' ? 'Bold' : 'Roman'} findfont ${item.size} scalefont setfont`);
    ps.push(`${margin} ${pageHeight - item.y} moveto (${psEscape(item.text)}) show`);
  }
  ps.push('/Helvetica findfont 8 scalefont setfont');
  ps.push(`${margin} 28 moveto (BD-CMR research manuscript | Not peer reviewed) show`);
  ps.push(`${pageWidth - margin - 10} 28 moveto (${index + 1}) show`);
  ps.push('showpage');
}
ps.push('%%EOF');
writeFileSync(`${output}${stem}.ps`, `${ps.join('\n')}\n`);
console.log(`Generated ${psPages.length}-page PDF and PostScript plus exact Markdown source.`);
