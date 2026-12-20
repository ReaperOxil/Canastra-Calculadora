import express from "express";
import cors from "cors";
import { MongoClient } from "mongodb";

const POINTS_PER_CARD = 10;
const POINTS_CLEAN = 200;
const POINTS_DIRTY = 100;

function makeKey(player1, player2) {
    return [player1, player2]
        .filter(Boolean)
        .map((n) => n.trim().toLowerCase())
        .sort()
        .join("|");
}

const app = express();
app.use(cors());          // only needed if the frontend is served from a different origin
app.use(express.json());

const uri = process.env.MONGO_URI || "mongodb://localhost:27017";
const client = new MongoClient(uri);
let teams;

async function start() {
    await client.connect();
    teams = client.db("game").collection("teams");

    // Unique index: MongoDB itself rejects duplicates.
    // partialFilterExpression ignores old documents that don't have a key yet.
    await teams.createIndex(
        { key: 1 },
        { unique: true, partialFilterExpression: { key: { $type: "string" } } }
    );

    app.listen(3000, () => console.log("Server on http://localhost:3000"));
}

// Save a team
app.post("/api/teams", async (req, res) => {
    const { player1, player2, cards1, cards2, cleanCanastras, dirtyCanastras } = req.body;

    if (!player1 || typeof player1 !== "string" || !player1.trim()) {
        return res.status(400).json({ error: "player1 is required" });
    }

    const p1 = player1.trim();
    const p2 = player2 ? String(player2).trim() : null;

    const isValidCount = (n) => Number.isInteger(n) && n >= 0;

    if (!isValidCount(cards1)) {
        return res.status(400).json({ error: "cards1 must be a whole number >= 0" });
    }
    if (p2 && !isValidCount(cards2)) {
        return res.status(400).json({ error: "cards2 must be a whole number >= 0" });
    }
    if (!isValidCount(cleanCanastras) || !isValidCount(dirtyCanastras)) {
        return res.status(400).json({ error: "canastra counts must be whole numbers >= 0" });
    }

    const totalCards = cards1 + (p2 ? cards2 : 0);
    const score =
        totalCards * POINTS_PER_CARD +
        cleanCanastras * POINTS_CLEAN +
        dirtyCanastras * POINTS_DIRTY;

    const doc = {
        player1: p1,
        player2: p2,
        cards1,
        cards2: p2 ? cards2 : null,
        cleanCanastras,
        dirtyCanastras,
        key: makeKey(p1, p2),
        score,   // calculated here, never taken from the client
        createdAt: new Date(),
    };

    try {
        const result = await teams.insertOne(doc);
        res.status(201).json({ id: result.insertedId, ...doc });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "Esse time já existe." });
        }
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
});

// Get the top scores
app.get("/api/teams", async (req, res) => {
    const list = await teams.find().sort({ score: -1 }).limit(10).toArray();
    res.json(list);
});

start().catch(console.error);