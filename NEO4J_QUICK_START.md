# Neo4j Quick Start Checklist ✅

Fast track to visualizing your knowledge graph in 10 minutes!

---

## ⚡ Quick Steps

### 1. Install Neo4j Desktop (5 min)
```
□ Download from: https://neo4j.com/download/
□ Run installer
□ Launch Neo4j Desktop
□ Create project: "CuPe-KG"
```

### 2. Create Database (2 min)
```
□ Click "Add" → "Local DBMS"
□ Name: CupeKG Heritage
□ Password: password
□ Click "Create"
□ Click "Start" (wait for green "Active")
```

### 3. Build Knowledge Graph (2 min)
```bash
cd "D:\MY projects\CupeKG\cupe-kg-backend"

# Test connection
python test_kg.py

# Build the graph
python scripts/build_kg_simple.py

# Verify
python test_kg.py
# Should show: Nodes: 220, Relationships: 469
```

### 4. Visualize! (1 min)
```
□ In Neo4j Desktop, click "Open" button
□ Or go to: http://localhost:7474
□ Login: neo4j / password
```

---

## 🎨 Top 5 Visualization Queries

### 1. See Everything
```cypher
MATCH (h:HeritageSite)-[r]->(n)
RETURN h, r, n
LIMIT 100
```

### 2. UNESCO Sites
```cypher
MATCH (h:HeritageSite)-[:HAS_TAG]->(t:Tag {name: 'UNESCO Heritage'})
MATCH (h)-[r]-(related)
RETURN h, t, r, related
```

### 3. Mughal Empire
```cypher
MATCH (h:HeritageSite)-[:BUILT_DURING]->(d:Dynasty)
WHERE d.name CONTAINS 'Mughal'
MATCH (h)-[r]-(n)
RETURN h, d, r, n
```

### 4. Varanasi Network
```cypher
MATCH (v:HeritageSite {name: 'Varanasi'})
MATCH (v)-[r]-(n)
RETURN v, r, n
```

### 5. Similar Sites
```cypher
MATCH (taj:HeritageSite {name: 'Taj Mahal'})
MATCH (taj)-[:SIMILAR_TO]->(similar)
RETURN taj, similar
```

---

## 💾 Take Screenshots

1. Run a query
2. Click camera icon 📷 (top-right)
3. Choose PNG or SVG
4. Use in your thesis!

---

## ⚠️ Quick Fixes

**"Connection refused"**
→ Make sure Neo4j Desktop shows "Active"

**"Authentication failed"**
→ Check password is "password"

**"Empty graph"**
→ Run: `python scripts/build_kg_simple.py`

---

## 📖 Full Guide

See `NEO4J_SETUP_GUIDE.md` for detailed instructions!
