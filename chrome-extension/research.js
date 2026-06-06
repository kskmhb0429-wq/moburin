const form = document.querySelector("#searchForm");
const keywordInput = document.querySelector("#keywordInput");
const limitInput = document.querySelector("#limitInput");
const sortSelect = document.querySelector("#sortSelect");
const priceSelect = document.querySelector("#priceSelect");
const minPriceInput = document.querySelector("#minPriceInput");
const maxPriceInput = document.querySelector("#maxPriceInput");
const startDateInput = document.querySelector("#startDateInput");
const endDateInput = document.querySelector("#endDateInput");
const resultsBody = document.querySelector("#resultsBody");
const resultCount = document.querySelector("#resultCount");
const maxLikes = document.querySelector("#maxLikes");
const statusBox = document.querySelector("#status");
const downloadButton = document.querySelector("#downloadButton");
const xlsxButton = document.querySelector("#xlsxButton");
const clearButton = document.querySelector("#clearButton");

let currentRows = [];
let currentKeyword = "";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await search();
});

downloadButton.addEventListener("click", () => {
  if (currentRows.length === 0) return;
  downloadCsv(currentRows, currentKeyword);
});

xlsxButton.addEventListener("click", () => {
  if (currentRows.length === 0) return;
  downloadXlsx(currentRows, currentKeyword);
});

clearButton.addEventListener("click", () => {
  keywordInput.value = "";
  limitInput.value = "30";
  sortSelect.value = "likes_desc";
  priceSelect.value = "paid";
  minPriceInput.value = "";
  maxPriceInput.value = "";
  startDateInput.value = "";
  endDateInput.value = "";
  setRows([]);
  setSummary(0, "-");
  showStatus("キーワードを入力して検索してください。");
  keywordInput.focus();
});

async function search() {
  const payload = {
    keyword: keywordInput.value.trim(),
    limit: limitInput.value,
    sort: sortSelect.value,
    price: priceSelect.value,
    minPrice: minPriceInput.value,
    maxPrice: maxPriceInput.value,
    startDate: startDateInput.value,
    endDate: endDateInput.value
  };

  if (!payload.keyword) {
    showStatus("検索キーワードを入力してください。", true);
    keywordInput.focus();
    return;
  }

  if (payload.minPrice && payload.maxPrice && Number(payload.minPrice) > Number(payload.maxPrice)) {
    showStatus("最低価格は最高価格以下で入力してください。", true);
    minPriceInput.focus();
    return;
  }

  if (payload.startDate && payload.endDate && payload.startDate > payload.endDate) {
    showStatus("開始日は終了日以前で入力してください。", true);
    startDateInput.focus();
    return;
  }

  currentKeyword = payload.keyword;
  setLoading(true);
  showStatus("noteを検索しています...");

  try {
    const response = await chrome.runtime.sendMessage({
      type: "searchNotes",
      payload
    });

    if (!response?.ok) {
      throw new Error(response?.error || "検索に失敗しました。");
    }

    const result = response.payload;
    setRows(result.items || []);
    setSummary(result.count || 0, result.maxLikes || 0);

    if ((result.items || []).length === 0) {
      showStatus("条件に一致するnoteが見つかりませんでした。");
    } else {
      hideStatus();
    }
  } catch (error) {
    setRows([]);
    setSummary(0, "-");
    showStatus(error.message, true);
  } finally {
    setLoading(false);
  }
}

function setRows(rows) {
  currentRows = rows;
  resultsBody.innerHTML = rows
    .map(
      (row) => `
        <tr>
          <td><div class="title-cell" title="${escapeHtml(row.title)}">${escapeHtml(row.title)}</div></td>
          <td>${formatNumber(row.likes)}</td>
          <td><span class="badge ${row.isPaid ? "" : "free"}">${escapeHtml(row.paidStatus)}</span></td>
          <td>${formatYen(row.price)}</td>
          <td>${escapeHtml(row.publishedAt)}</td>
          <td><a class="open-link" href="${escapeAttribute(row.link)}" target="_blank" rel="noreferrer">開く</a></td>
          <td><div class="author-cell" title="${escapeHtml(row.author)}">${escapeHtml(row.author)}</div></td>
        </tr>
      `
    )
    .join("");
  downloadButton.disabled = rows.length === 0;
  xlsxButton.disabled = rows.length === 0;
}

function setSummary(count, likes) {
  resultCount.textContent = `検索結果: ${formatNumber(count)}件`;
  maxLikes.textContent = `最大スキ数: ${likes === "-" ? "-" : formatNumber(likes)}`;
}

function setLoading(isLoading) {
  const button = form.querySelector("button[type='submit']");
  button.disabled = isLoading;
  button.innerHTML = isLoading
    ? "検索中"
    : `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m21 20.3-4.8-4.8a8 8 0 1 0-1.4 1.4l4.8 4.8 1.4-1.4ZM4 10.5a6 6 0 1 1 12 0 6 6 0 0 1-12 0Z" />
      </svg>
      検索`;
}

function showStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle("error", isError);
  statusBox.classList.add("visible");
}

function hideStatus() {
  statusBox.classList.remove("visible", "error");
}

function downloadCsv(rows, keyword) {
  const headers = [
    "タイトル",
    "スキ数",
    "有料/無料",
    "価格",
    "公開日",
    "リンク",
    "著者",
    "著者ID",
    "コメント数",
    "説明",
    "noteキー",
    "アイキャッチ画像"
  ];
  const body = rows.map((row) => [
    row.title,
    row.likes,
    row.paidStatus,
    row.price,
    row.publishedAt,
    row.link,
    row.author,
    row.authorId,
    row.comments,
    row.description,
    row.key,
    row.eyecatch
  ]);
  const csv = [headers, ...body].map((line) => line.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `golden-note-research-${sanitizeFileName(keyword)}-${dateStamp()}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function downloadXlsx(rows, keyword) {
  const headers = [
    "タイトル",
    "スキ数",
    "有料/無料",
    "価格",
    "公開日",
    "リンク",
    "著者",
    "著者ID",
    "コメント数",
    "説明",
    "noteキー",
    "アイキャッチ画像"
  ];
  const body = rows.map((row) => [
    row.title,
    Number(row.likes || 0),
    row.paidStatus,
    Number(row.price || 0),
    row.publishedAt,
    row.link,
    row.author,
    row.authorId,
    Number(row.comments || 0),
    row.description,
    row.key,
    row.eyecatch
  ]);
  const sheetRows = [headers, ...body];
  const lastCell = `${columnName(headers.length)}${sheetRows.length}`;
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="noteリサーチ" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1"><font><sz val="11"/><name val="Yu Gothic"/></font></fonts>
  <fills count="1"><fill><patternFill patternType="none"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`,
    "xl/worksheets/sheet1.xml": createSheetXml(sheetRows, `A1:${lastCell}`)
  };
  const blob = new Blob([zipFiles(files)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `golden-note-research-${sanitizeFileName(keyword)}-${dateStamp()}.xlsx`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createSheetXml(rows, filterRef) {
  const sheetData = rows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row
        .map((value, colIndex) => {
          const ref = `${columnName(colIndex + 1)}${rowNumber}`;
          if (typeof value === "number" && Number.isFinite(value)) {
            return `<c r="${ref}"><v>${value}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNumber}">${cells}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="${filterRef}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>
    <col min="1" max="1" width="48" customWidth="1"/>
    <col min="2" max="4" width="12" customWidth="1"/>
    <col min="5" max="5" width="14" customWidth="1"/>
    <col min="6" max="6" width="44" customWidth="1"/>
    <col min="7" max="8" width="20" customWidth="1"/>
    <col min="9" max="9" width="12" customWidth="1"/>
    <col min="10" max="12" width="36" customWidth="1"/>
  </cols>
  <sheetData>${sheetData}</sheetData>
  <autoFilter ref="${filterRef}"/>
</worksheet>`;
}

function zipFiles(files) {
  const encoder = new TextEncoder();
  const fileRecords = [];
  const centralRecords = [];
  let offset = 0;

  Object.entries(files).forEach(([name, content]) => {
    const nameBytes = encoder.encode(name);
    const data = encoder.encode(content);
    const crc = crc32(data);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, dosTime(), true);
    localView.setUint16(12, dosDate(), true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);
    fileRecords.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, dosTime(), true);
    centralView.setUint16(14, dosDate(), true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralRecords.push(centralHeader);
    offset += localHeader.length + data.length;
  });

  const centralSize = centralRecords.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  const fileCount = Object.keys(files).length;
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, fileCount, true);
  endView.setUint16(10, fileCount, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  const zip = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  [...fileRecords, ...centralRecords, end].forEach((part) => {
    zip.set(part, cursor);
    cursor += part.length;
  });
  return zip;
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let i = 0; i < 8; i += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function dosTime() {
  const now = new Date();
  return (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
}

function dosDate() {
  const now = new Date();
  return ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
}

function columnName(index) {
  let name = "";
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function csvEscape(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("ja-JP");
}

function formatYen(value) {
  const price = Number(value || 0);
  return price === 0 ? "-" : `¥${price.toLocaleString("ja-JP")}`;
}

function sanitizeFileName(value) {
  return String(value || "note").replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
}

function dateStamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}
