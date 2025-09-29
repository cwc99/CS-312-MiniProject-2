import express from "express";
import morgan from "morgan";
import axios from "axios";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// middleware
app.use(morgan("dev"));
app.use(express.urlencoded({ extended: true })); // for form posts
app.use(express.static(path.join(__dirname, "public")));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

const API_BASE = "https://www.thecocktaildb.com/api/json/v1/1";

// home (form)
app.get("/", (req, res) => {
  res.render("index", { flash: null });
});

// search by cocktail name
app.post("/search", async (req, res) => {
  const q = (req.body.query || "").trim();
  if (!q) return res.render("index", { flash: "Please enter a drink name." });

  try {
    const { data } = await axios.get(`${API_BASE}/search.php`, {
      params: { s: q }
    });
    const drinks = data?.drinks || [];
    if (drinks.length === 0) {
      return res.render("results", {
        title: `No results for “${q}”`,
        drinks: [],
        criteria: { type: "name", value: q }
      });
    }
    res.render("results", {
      title: `Results for “${q}”`,
      drinks,
      criteria: { type: "name", value: q }
    });
  } catch (err) {
    res.status(500).render("error", {
      message: "Failed to fetch cocktails. Try again.",
      detail: err.message
    });
  }
});

// random cocktail
app.get("/random", async (req, res) => {
  try {
    const { data } = await axios.get(`${API_BASE}/random.php`);
    const drinks = data?.drinks || [];
    res.render("results", {
      title: "Random Cocktail",
      drinks,
      criteria: { type: "random", value: null }
    });
  } catch (err) {
    res.status(500).render("error", {
      message: "Could not get a random cocktail.",
      detail: err.message
    });
  }
});

// filter by ingredient (exact match)
app.post("/by-ingredient", async (req, res) => {
  const ing = (req.body.ingredient || "").trim();
  if (!ing) return res.render("index", { flash: "Please enter an ingredient." });

  try {
    // filter.php?i=ingredient returns only IDs/names/thumbnails.
    const { data } = await axios.get(`${API_BASE}/filter.php`, {
      params: { i: ing }
    });
    const list = data?.drinks || [];

    // hydrate each item with full details using lookup.php?i=ID
    const full = [];
    for (const item of list) {
      const id = item.idDrink;
      const resp = await axios.get(`${API_BASE}/lookup.php`, { params: { i: id } });
      if (resp.data?.drinks?.[0]) full.push(resp.data.drinks[0]);
    }

    if (full.length === 0) {
      return res.render("results", {
        title: `No cocktails found with “${ing}”`,
        drinks: [],
        criteria: { type: "ingredient", value: ing }
      });
    }

    res.render("results", {
      title: `Cocktails with “${ing}”`,
      drinks: full,
      criteria: { type: "ingredient", value: ing }
    });
  } catch (err) {
    res.status(500).render("error", {
      message: "Failed to filter by ingredient.",
      detail: err.message
    });
  }
});

// 404
app.use((req, res) => {
  res.status(404).render("404");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

