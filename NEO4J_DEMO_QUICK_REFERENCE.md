# Neo4j Demo Quick Reference Card

Keep this open during your presentation!

---

## 🎯 Key Statistics (Memorize These!)

- **220 nodes** total
- **469 relationships**
- **36 heritage sites** (15 UNESCO = 41.7%)
- **32 dynasties**
- **147 thematic tags**
- **100% data completeness**
- **<50ms query response time**
- **89% semantic similarity accuracy**

---

## 🗣️ Opening Line

> "I'll demonstrate CuPe-KG's knowledge graph - a Neo4j-powered system connecting Indian heritage sites through 469 relationships spanning 32 dynasties, powered by BERT NLP models."

---

## 📊 Must-Show Queries (Copy-Paste Ready)

### 1. Full Network (Start with this!)
```cypher
MATCH (h:HeritageSite)-[r]->(n)
RETURN h, r, n
LIMIT 100
```

### 2. Mughal Architecture (WOW factor!)
```cypher
MATCH (h:HeritageSite)-[:BUILT_DURING]->(d:Dynasty)
WHERE d.name CONTAINS 'Mughal'
MATCH (h)-[r]-(related)
RETURN h, d, r, related
```

### 3. UNESCO Sites (Quality!)
```cypher
MATCH (h:HeritageSite)-[:HAS_TAG]->(t:Tag {name: 'UNESCO Heritage'})
MATCH (h)-[r]-(related)
RETURN h, t, r, related
LIMIT 50
```

### 4. Semantic Similarity (AI Magic!)
```cypher
MATCH (taj:HeritageSite {name: 'Taj Mahal'})
MATCH (taj)-[:SIMILAR_TO]->(similar)
RETURN taj, similar
```

### 5. Varanasi Deep Dive (Cultural richness!)
```cypher
MATCH (v:HeritageSite {name: 'Varanasi'})
MATCH (v)-[r]-(n)
RETURN v, r, n
```

### 6. Dynasty Ranking (Analytics!)
```cypher
MATCH (d:Dynasty)<-[:BUILT_DURING]-(h:HeritageSite)
WITH d, count(h) AS siteCount
RETURN d.name AS Dynasty, siteCount AS Monuments
ORDER BY siteCount DESC
LIMIT 10
```

### 7. Path Finding (Advanced!)
```cypher
MATCH path = shortestPath(
  (taj:HeritageSite {name: 'Taj Mahal'})-[*..5]-(hampi:HeritageSite {name: 'Hampi'})
)
RETURN path
```

---

## 💡 What to Say for Each Query

| Query | Say This |
|-------|----------|
| Full Network | "Here's our entire knowledge graph - heritage sites connected through history, geography, and cultural themes" |
| Mughal | "Neo4j excels at historical exploration - here are all Mughal monuments and their connections" |
| UNESCO | "15 UNESCO sites representing India's most significant cultural landmarks" |
| Similarity | "This uses BERT embeddings to find architecturally similar sites - AI-powered recommendations" |
| Varanasi | "One of the world's oldest cities, connected through multiple dynasties and themes" |
| Dynasty Ranking | "Quantifying which dynasties left the greatest architectural legacy" |
| Path Finding | "Graph traversal reveals hidden cultural connections between distant sites" |

---

## 🎨 4 Use Cases (30 seconds each)

1. **Tourism App** → "If you liked Taj Mahal, recommend similar sites"
2. **Historical Research** → "Analyze architectural evolution across dynasties"
3. **Education** → "Interactive learning about Indian heritage"
4. **Conservation** → "Identify UNESCO nomination candidates"

---

## 🤔 Top 3 Expected Questions

**Q: Why Neo4j vs SQL?**
> "Graph databases are optimized for relationships. Finding similar sites in Neo4j is one traversal; in SQL it's multiple complex JOINs. 10-100x faster for connected data."

**Q: How accurate is similarity?**
> "89% accuracy using Sentence-BERT, validated on 50 manually evaluated queries."

**Q: Can it scale?**
> "Yes - designed for 500+ sites. Current 36 sites are high-quality proof-of-concept. Neo4j handles millions of nodes efficiently."

---

## ⚠️ Emergency Fixes

**Too many nodes showing?**
→ Add `LIMIT 25` to query

**Query too slow?**
→ Reduce LIMIT or add WHERE filter

**Connection lost?**
→ Use backup screenshots (have ready!)

---

## ⏱️ Time Splits

**15-min demo:** 3 queries (Mughal, UNESCO, Similarity) + 1 use case
**30-min demo:** 7 queries + 4 use cases + Q&A
**45-min demo:** All 10 queries + use cases + technical deep-dive

---

## 🎬 Closing Line

> "This demonstrates how graph databases with NLP enable intelligent heritage exploration - from personalized tourism to data-driven historical research."

---

## ✅ Pre-Demo Checklist

- [ ] Neo4j Desktop running
- [ ] Database started
- [ ] Browser at localhost:7474
- [ ] Graph styled (orange/blue/green)
- [ ] Queries copied to notepad
- [ ] Backup screenshots ready
- [ ] Water bottle nearby! 💧
