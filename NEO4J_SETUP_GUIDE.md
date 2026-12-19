# Neo4j Setup & Graph Visualization Guide

Complete step-by-step instructions to install Neo4j, build your knowledge graph, and visualize it.

---

## Part 1: Install Neo4j Desktop

### Step 1: Download Neo4j Desktop

**Option A: Official Website (Recommended)**
1. Go to: https://neo4j.com/download/
2. Click **"Download Neo4j Desktop"**
3. Fill in the form (or skip with "No thanks")
4. Download for Windows
5. **File size:** ~250 MB

**Option B: Direct Download**
- Windows: https://neo4j.com/download-center/#desktop

### Step 2: Install Neo4j Desktop

1. **Run the installer:** `Neo4j Desktop Setup X.X.X.exe`
2. **Follow installation wizard:**
   - Accept license agreement
   - Choose installation location (default is fine)
   - Wait for installation (2-3 minutes)
3. **Launch Neo4j Desktop**

### Step 3: First-Time Setup

1. **Activation Key:**
   - You'll get an activation key after downloading
   - Or click "Use offline" to skip (works fine for local development)

2. **Create a Project:**
   - Click **"New"** in the Projects panel
   - Name it: `"CuPe-KG"` or any name you like

---

## Part 2: Create Database

### Step 4: Create Local Database

1. **In your project, click "Add" → "Local DBMS"**

2. **Configure the database:**
   ```
   Name: CupeKG Heritage
   Password: password
   Version: 5.x or 4.4.x (use latest stable)
   ```

   ⚠️ **Important:** Use password `"password"` to match your config.py!

3. **Click "Create"**

4. **Wait for database creation** (20-30 seconds)

### Step 5: Start the Database

1. **Click the "Start" button** on your database card
2. **Wait for status:** "Active" (green dot)
3. **You should see:**
   - Status: Active
   - Bolt Port: 7687
   - HTTP Port: 7474

---

## Part 3: Build Your Knowledge Graph

### Step 6: Prepare Python Environment

Open a **new terminal/command prompt** in your project directory:

```bash
cd "D:\MY projects\CupeKG\cupe-kg-backend"

# Activate virtual environment (if you have one)
# Windows:
..\venv\Scripts\activate

# Verify neo4j package is installed
pip list | grep neo4j
# If not installed:
pip install neo4j
```

### Step 7: Test Connection

```bash
python test_kg.py
```

**Expected output:**
```
============================================================
  TESTING INDIAN HERITAGE KNOWLEDGE GRAPH
============================================================

Test 1: Neo4j Connection
✓ Neo4j connection successful!

Test 2: Knowledge Graph Status
✗ Knowledge Graph is empty

Run this to build KG:
   python scripts/build_kg_enhanced.py
```

✅ If you see "connection successful" → Neo4j is ready!
❌ If you see connection errors → Check Neo4j Desktop is running

### Step 8: Build the Knowledge Graph

**Option A: Simple Build (Recommended for first time)**
```bash
python scripts/build_kg_simple.py
```

**Option B: Enhanced Build (More features)**
```bash
python scripts/build_kg_enhanced.py
```

**What this does:**
- Loads your 36 heritage sites
- Creates nodes (Heritage Sites, Dynasties, Locations, Tags, Categories)
- Creates relationships (LOCATED_IN, BUILT_DURING, SIMILAR_TO, etc.)
- Takes 30-60 seconds

**Expected output:**
```
Building Knowledge Graph...
✓ Created 36 Heritage Sites
✓ Created 32 Dynasties
✓ Created 147 Tags
✓ Created relationships
✓ Knowledge Graph built successfully!

Total Nodes: 220
Total Relationships: 469
```

### Step 9: Verify the Build

```bash
python test_kg.py
```

**Expected output:**
```
Test 2: Knowledge Graph Status
✓ Knowledge Graph exists!
   Nodes: 220
   Relationships: 469

Test 3: Sample Query
✓ Sample query works!
   Found locations: Taj Mahal, Red Fort, Hampi, ...
```

---

## Part 4: Visualize Your Knowledge Graph 🎨

### Step 10: Open Neo4j Browser

**Option A: From Neo4j Desktop**
1. Click **"Open"** button on your database card
2. This opens Neo4j Browser in a new window

**Option B: Direct URL**
1. Open browser
2. Go to: http://localhost:7474
3. **Login:**
   - Username: `neo4j`
   - Password: `password`

### Step 11: Basic Visualization Queries

Copy and paste these queries into the Neo4j Browser query bar:

#### Query 1: See All Heritage Sites
```cypher
MATCH (h:HeritageSite)
RETURN h
LIMIT 36
```
**Click:** The blue "play" button or press `Ctrl + Enter`

**You'll see:** All 36 heritage sites as nodes!

---

#### Query 2: See Sites with Relationships
```cypher
MATCH (h:HeritageSite)-[r]->(n)
RETURN h, r, n
LIMIT 100
```
**You'll see:** Heritage sites connected to dynasties, locations, tags!

---

#### Query 3: UNESCO Sites Network
```cypher
MATCH (h:HeritageSite)-[:HAS_TAG]->(t:Tag {name: 'UNESCO Heritage'})
MATCH (h)-[r]-(related)
RETURN h, t, r, related
LIMIT 50
```
**You'll see:** Network of UNESCO World Heritage Sites!

---

#### Query 4: Mughal Empire Heritage
```cypher
MATCH (h:HeritageSite)-[:BUILT_DURING]->(d:Dynasty)
WHERE d.name CONTAINS 'Mughal'
MATCH (h)-[r]-(n)
RETURN h, d, r, n
```
**You'll see:** All Mughal monuments connected!

---

#### Query 5: Similar Sites (Recommendation)
```cypher
MATCH (taj:HeritageSite {name: 'Taj Mahal'})
MATCH (taj)-[:SIMILAR_TO]->(similar:HeritageSite)
RETURN taj, similar
```
**You'll see:** Sites similar to Taj Mahal based on semantic analysis!

---

#### Query 6: Full Dynasty Network
```cypher
MATCH (d:Dynasty)<-[:BUILT_DURING]-(h:HeritageSite)
RETURN d, h
```
**You'll see:** All dynasties and their monuments!

---

#### Query 7: Religious Sites
```cypher
MATCH (h:HeritageSite {category: 'religious'})
MATCH (h)-[r]-(n)
RETURN h, r, n
LIMIT 100
```
**You'll see:** Network of religious heritage sites (temples, mosques, etc.)

---

#### Query 8: Varanasi and Connections
```cypher
MATCH (v:HeritageSite {name: 'Varanasi'})
MATCH (v)-[r]-(n)
RETURN v, r, n
```
**You'll see:** Varanasi connected to tags, dynasty, similar sites!

---

### Step 12: Customize Visualization

**In Neo4j Browser:**

1. **Click the gear icon** (⚙️) at the top
2. **Choose colors for node types:**
   - HeritageSite → Orange
   - Dynasty → Blue
   - Tag → Green
   - Location → Red

3. **Change node size:**
   - Based on number of relationships

4. **Add labels:**
   - Show "name" property on nodes

**Example styling:**
```
Node color: <grass>
Node size: 50
Caption: {name}
```

---

## Part 5: Advanced Visualizations

### Query 9: Path Between Two Sites
```cypher
MATCH path = shortestPath(
  (taj:HeritageSite {name: 'Taj Mahal'})-[*]-(hampi:HeritageSite {name: 'Hampi'})
)
RETURN path
```
**You'll see:** How Taj Mahal connects to Hampi through shared dynasties/tags!

---

### Query 10: Most Connected Sites
```cypher
MATCH (h:HeritageSite)-[r]-()
RETURN h.name AS Site, count(r) AS Connections
ORDER BY Connections DESC
LIMIT 10
```
**You'll see:** Table showing most connected heritage sites!

---

### Query 11: Dynasty Influence
```cypher
MATCH (d:Dynasty)<-[:BUILT_DURING]-(h:HeritageSite)
WITH d, count(h) AS siteCount
RETURN d.name AS Dynasty, siteCount AS HeritageCount
ORDER BY siteCount DESC
```
**You'll see:** Which dynasties built the most monuments!

---

### Query 12: Tag Popularity
```cypher
MATCH (t:Tag)<-[:HAS_TAG]-(h:HeritageSite)
WITH t, count(h) AS tagCount
RETURN t.name AS Tag, tagCount AS SiteCount
ORDER BY tagCount DESC
LIMIT 15
```
**You'll see:** Most common heritage themes!

---

## Part 6: Export Visualizations

### Step 13: Save Visualizations

**Take Screenshots:**
1. Run your favorite query
2. **Click camera icon** 📷 in top-right
3. Choose:
   - **PNG** - For presentations
   - **SVG** - For papers (scalable)

**Export to file:**
- Saves to your Downloads folder
- Filename: `graph-visualization-YYYY-MM-DD.png`

---

### Step 14: Interactive Exploration

**Click nodes to:**
- Expand connections
- See properties
- Follow relationships

**Right-click nodes:**
- Expand / Collapse
- Dismiss
- Show specific relationship types

**Mouse controls:**
- **Scroll:** Zoom in/out
- **Drag:** Pan around
- **Click + Drag node:** Rearrange layout

---

## Troubleshooting

### Problem: "Connection refused"
**Solution:**
1. Check Neo4j Desktop shows "Active" status
2. Verify Bolt port is 7687
3. Restart database in Neo4j Desktop

### Problem: "Authentication failed"
**Solution:**
1. Check password is `"password"` (as set in Step 4)
2. Or update `config.py` line 14 to match your password

### Problem: "Empty graph"
**Solution:**
1. Run build script again: `python scripts/build_kg_simple.py`
2. Check for errors in output
3. Verify test_kg.py shows nodes count

### Problem: "Too many nodes to display"
**Solution:**
1. Add `LIMIT 25` to your query
2. Example: `MATCH (n) RETURN n LIMIT 25`

### Problem: Neo4j Desktop won't start
**Solution:**
1. Close and reopen Neo4j Desktop
2. Check Windows Firewall isn't blocking it
3. Try running as Administrator

---

## Quick Reference Card

### Essential Cypher Commands

| Command | What It Does |
|---------|-------------|
| `MATCH (n) RETURN n LIMIT 25` | Show 25 random nodes |
| `MATCH (h:HeritageSite) RETURN h` | Show all heritage sites |
| `MATCH (n)-[r]->(m) RETURN n,r,m LIMIT 50` | Show nodes with relationships |
| `MATCH (n) DETACH DELETE n` | ⚠️ Delete everything (careful!) |
| `CALL db.schema.visualization()` | Show database schema |

### Database Stats
```cypher
// Count all nodes
MATCH (n) RETURN count(n)

// Count all relationships
MATCH ()-[r]->() RETURN count(r)

// Count by type
MATCH (h:HeritageSite) RETURN count(h)
MATCH (d:Dynasty) RETURN count(d)
MATCH (t:Tag) RETURN count(t)
```

---

## Next Steps

Once your graph is visualized:

1. **For your thesis:**
   - Take screenshots of interesting patterns
   - Export specific query results as CSV
   - Use in Results chapter

2. **For presentations:**
   - Show live queries during demo
   - Export high-res SVG images
   - Create video walkthrough

3. **For development:**
   - Test query performance
   - Validate data quality
   - Find missing relationships

---

## Summary

✅ **Step 1-3:** Install Neo4j Desktop
✅ **Step 4-5:** Create and start database
✅ **Step 6-9:** Build knowledge graph
✅ **Step 10-12:** Visualize and customize
✅ **Step 13-14:** Export and explore

**Your graph is now live at:** http://localhost:7474

**Enjoy exploring your Cultural Heritage Knowledge Graph! 🏛️**
