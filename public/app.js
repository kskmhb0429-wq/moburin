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
  const keyword = keywordInput.value.trim();
  const limit = limitInput.value;
  const sort = sortSelect.value;
  const price = priceSelect.value;
  const minPrice = minPriceInput.value;
  const maxPrice = maxPriceInput.value;
  const startDate = startDateInput.value;
  const endDate = endDateInput.value;

  if (!keyword) {
    showStatus("検索キーワードを入力してください。", true);
    keywordInput.focus();
    return;
  }

  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    showStatus("最低価格は最高価格以下で入力してください。", true);
    minPriceInput.focus();
    return;
  }

  if (startDate && endDate && startDate > endDate) {
    showStatus("開始日は終了日以前で入力してください。", true);
    startDateInput.focus();
    return;
  }

  currentKeyword = keyword;
  setLoading(true);
  showStatus("noteを検索しています...");

  try {
    const params = new URLSearchParams({ keyword, limit, sort, price });
    if (minPrice !== "") params.set("minPrice", minPrice);
    if (maxPrice !== "") params.set("maxPrice", maxPrice);
    if (startDate !== "") params.set("startDate", startDate);
    if (endDate !== "") params.set("endDate", endDate);

    const response = await fetch(`/api/search?${params.toString()}`);
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "検索に失敗しました。");
    }

    setRows(payload.items || []);
    setSummary(payload.count || 0, payload.maxLikes || 0);
    if ((payload.items || []).length === 0) {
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
