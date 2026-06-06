import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4189;
const NOTE_SEARCH_URL = "https://note.com/api/v3/searches";

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/search", async (req, res) => {
  const keyword = String(req.query.keyword || "").trim();
  const limit = clampNumber(req.query.limit, 1, 100, 30);
  const price = ["all", "paid", "free"].includes(req.query.price)
    ? req.query.price
    : "paid";
  const sort = ["likes_desc", "latest", "price_desc", "price_asc"].includes(req.query.sort)
    ? req.query.sort
    : "likes_desc";
  const minPrice = parseOptionalNumber(req.query.minPrice, 0, 999999);
  const maxPrice = parseOptionalNumber(req.query.maxPrice, 0, 999999);
  const startDate = parseOptionalDate(req.query.startDate);
  const endDate = parseOptionalDate(req.query.endDate);

  if (!keyword) {
    return res.status(400).json({ error: "検索キーワードを入力してください。" });
  }

  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    return res.status(400).json({ error: "最低価格は最高価格以下で入力してください。" });
  }

  if (startDate !== null && endDate !== null && startDate > endDate) {
    return res.status(400).json({ error: "開始日は終了日以前で入力してください。" });
  }

  try {
    const hasRangeFilter =
      minPrice !== null || maxPrice !== null || startDate !== null || endDate !== null;
    const fetchLimit = hasRangeFilter ? Math.min(100, Math.max(limit * 4, limit)) : limit;
    const rawItems = await fetchNotes({ keyword, limit: fetchLimit, price, sort });
    const items = rawItems
      .map(normalizeNote)
      .filter((item) => {
        if (price === "paid") return item.isPaid;
        if (price === "free") return !item.isPaid;
        return true;
      })
      .filter((item) => matchesPriceRange(item.price, minPrice, maxPrice))
      .filter((item) => matchesDateRange(item.publishedAt, startDate, endDate))
      .sort((a, b) => compareItems(a, b, sort))
      .slice(0, limit);

    res.json({
      keyword,
      count: items.length,
      maxLikes: Math.max(0, ...items.map((item) => item.likes)),
      fetchedAt: new Date().toISOString(),
      items
    });
  } catch (error) {
    res.status(502).json({
      error: "noteの検索データを取得できませんでした。",
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

async function fetchNotes({ keyword, limit, price, sort }) {
  const context = price === "paid" ? "note_for_sale" : "note";
  const apiSort = sort === "latest" ? "new" : "popular";
  const collected = [];
  let start = 0;

  while (collected.length < limit && start < 200) {
    const size = Math.min(20, Math.max(10, limit - collected.length));
    const url = new URL(NOTE_SEARCH_URL);
    url.searchParams.set("q", keyword);
    url.searchParams.set("context", context);
    url.searchParams.set("size", String(size));
    url.searchParams.set("start", String(start));
    url.searchParams.set("sort", apiSort);

    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "accept-language": "ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7",
        origin: "https://note.com",
        referer: `https://note.com/search?q=${encodeURIComponent(keyword)}&context=note&sort=${apiSort}`,
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
        "x-requested-with": "XMLHttpRequest",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
      }
    });

    if (!response.ok) {
      throw new Error(`note API returned ${response.status}`);
    }

    const payload = await response.json();
    const bucket = context === "note_for_sale" ? payload?.data?.notes_for_sale : payload?.data?.notes;
    const contents = Array.isArray(bucket?.contents) ? bucket.contents : [];

    collected.push(...contents);
    if (contents.length === 0 || bucket?.is_last_page === true) break;
    start += contents.length;
  }

  return collected;
}

function normalizeNote(note) {
  const author = note.user || {};
  const publishAt = note.publish_at || "";
  const isFree = note.price_info?.is_free === true || Number(note.price || 0) === 0;
  const key = note.key || "";
  const urlname = author.urlname || "";

  return {
    title: note.name || "",
    likes: Number(note.like_count || 0),
    paidStatus: isFree ? "無料" : "有料",
    isPaid: !isFree,
    price: Number(note.price || note.price_info?.oneshot_lowest_price || 0),
    publishedAt: publishAt ? publishAt.slice(0, 10) : "",
    link: key && urlname ? `https://note.com/${urlname}/n/${key}` : "https://note.com",
    author: author.nickname || author.name || "",
    authorId: urlname,
    comments: Number(note.comment_count || 0),
    description: stripLineBreaks(note.description || note.highlight || ""),
    key,
    eyecatch: note.eyecatch || note.sp_eyecatch || ""
  };
}

function compareItems(a, b, sort) {
  if (sort === "latest") return b.publishedAt.localeCompare(a.publishedAt);
  if (sort === "price_desc") return b.price - a.price;
  if (sort === "price_asc") return a.price - b.price;
  return b.likes - a.likes;
}

function clampNumber(value, min, max, fallback) {
  const number = Number.parseInt(value, 10);
  if (Number.isNaN(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function parseOptionalNumber(value, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number.parseInt(value, 10);
  if (Number.isNaN(number)) return null;
  return Math.min(max, Math.max(min, number));
}

function matchesPriceRange(price, minPrice, maxPrice) {
  if (minPrice !== null && price < minPrice) return false;
  if (maxPrice !== null && price > maxPrice) return false;
  return true;
}

function parseOptionalDate(value) {
  if (value === undefined || value === null || value === "") return null;
  const text = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  return text;
}

function matchesDateRange(publishedAt, startDate, endDate) {
  if (!publishedAt) return false;
  if (startDate !== null && publishedAt < startDate) return false;
  if (endDate !== null && publishedAt > endDate) return false;
  return true;
}

function stripLineBreaks(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

app.listen(PORT, () => {
  console.log(`Golden note research is running at http://localhost:${PORT}`);
});
