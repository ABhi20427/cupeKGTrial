# Building Your Indian Heritage Knowledge Graph

## Prerequisites

1. **Neo4j Desktop** installed and running
   - Default credentials: `neo4j` / `password`
   - Running on: `bolt://localhost:7687`
   - Or update `config.py` with your credentials

2. **Python dependencies** installed:
   ```bash
   pip install neo4j python-dotenv
   ```

## Step 1: Build the Knowledge Graph

Run the enhanced KG builder:

```bash
cd cupe-kg-backend
python scripts/build_kg_enhanced.py
```

**What this does:**
- Clears existing Neo4j database
- Creates ~30 Indian heritage location nodes
- Creates Dynasty, Category, Tag, TimePeriod nodes
- Creates Cultural Facts and Legends
- Builds relationships between locations
- Prints statistics

**Expected output:**
```
🏗️  Building Indian Heritage Knowledge Graph...

✓ Database cleared
✓ Created location: Taj Mahal
✓ Created location: Hampi
... (30+ locations)
✓ Created 12 dynasty nodes
✓ Created 5 category nodes
✓ Created time period nodes
✓ Created same dynasty relationships
✓ Created same category relationships
✓ Created shared tags relationships
✓ Created UNESCO heritage network

📊 Knowledge Graph Statistics:
----------------------------------------
  Location: 30
  CulturalFact: 150+
  Legend: 60+
  Tag: 50+
  Dynasty: 12
  Category: 5

🔗 Relationships:
----------------------------------------
  HAS_CULTURAL_FACT: 150+
  HAS_LEGEND: 60+
  TAGGED_AS: 120+
  BELONGS_TO_DYNASTY: 30
  SHARES_DYNASTY: 45+
  SHARES_TAGS: 80+
  ...

========================================
  TOTAL NODES: 300+
  TOTAL RELATIONSHIPS: 500+
========================================

✅ Knowledge Graph built successfully!
```

## Step 2: Query Your Knowledge Graph

Run example queries:

```bash
python scripts/kg_query_examples.py
```

**This will show you:**

1. 🕌 **Mughal Heritage Sites** - All Mughal dynasty locations
2. 🌍 **UNESCO Sites** - World Heritage locations
3. 🔗 **Related Sites** - Find connections (e.g., sites related to Taj Mahal)
4. 📊 **Category Analysis** - Religious vs Historical vs Natural sites
5. 👑 **Dynasty Influence** - Which dynasties have most sites
6. 🛤️  **Cultural Routes** - Buddhist trail, Mughal circuit, etc.
7. 📍 **Geographical Clusters** - Sites in Delhi, Karnataka, etc.
8. 📜 **Legends Analysis** - Most interesting stories
9. 🏷️  **Popular Themes** - Most common tags
10. 💡 **Recommendations** - "If you liked X, try Y"

## Step 3: Visualize in Neo4j Browser

1. Open Neo4j Desktop
2. Go to Neo4j Browser: `http://localhost:7474`
3. Run these queries:

### View all locations with their dynasties:
```cypher
MATCH (l:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty)
RETURN l, d
LIMIT 50
```

### Mughal heritage network:
```cypher
MATCH path = (l1:Location)-[:SHARES_DYNASTY]-(l2:Location)
WHERE l1.dynasty = 'Mughal Empire'
RETURN path
LIMIT 20
```

### UNESCO heritage connections:
```cypher
MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
WHERE t.name CONTAINS 'UNESCO'
MATCH (l)-[r]-(connected)
RETURN l, r, connected
LIMIT 30
```

### Buddhist heritage trail:
```cypher
MATCH (l:Location)-[:TAGGED_AS]->(t:Tag {name: 'Buddhist'})
MATCH (l)-[r]-(related)
RETURN l, r, related
```

### Architectural masterpieces network:
```cypher
MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
WHERE t.name IN ['Architecture', 'Dravidian Architecture', 'Indo-Saracenic']
MATCH path = (l)-[:SHARES_TAGS]-(similar)
RETURN path
LIMIT 25
```

## Step 4: What You Can Do Next

### Immediate (with current data):
- ✅ Visualize heritage networks
- ✅ Build cultural route recommendations
- ✅ Create dynasty-based tours
- ✅ Analyze geographical clusters
- ✅ Extract legends and stories

### Phase 2 (enhancements):
- 📝 Add historical figures as nodes
- 📅 Add historical events
- 🎨 Add architectural styles as entities
- 📍 Enhance with state/city hierarchy
- 💰 Add tourism info (tickets, hours)
- 🤖 Add BERT-based cultural type classification

## Example Use Cases

### 1. Planning a Mughal Heritage Tour
```cypher
MATCH (l:Location {dynasty: 'Mughal Empire'})
RETURN l.name, l.lat, l.lng, l.period
ORDER BY l.period
```

### 2. Find temples from same time period
```cypher
MATCH (l1:Location {category: 'religious'})-[:BUILT_IN_PERIOD]->(p:TimePeriod)<-[:BUILT_IN_PERIOD]-(l2:Location)
WHERE l1.id < l2.id
RETURN l1.name, l2.name, p.name
```

### 3. Discover hidden connections
```cypher
MATCH path = (start:Location {id: 'hampi'})-[*1..2]-(related:Location)
WHERE start.id <> related.id
RETURN path
LIMIT 20
```

## Troubleshooting

**Issue: Neo4j connection refused**
- Make sure Neo4j Desktop is running
- Check `config.py` has correct URI and credentials

**Issue: No data returned**
- Run `build_kg_enhanced.py` first
- Check Neo4j Browser for data

**Issue: Import errors**
- Make sure you're in `cupe-kg-backend` directory
- Install dependencies: `pip install neo4j python-dotenv`

## Next Steps

Once you have the basic KG working:
1. Explore queries in Neo4j Browser
2. Add more locations from your research
3. Start planning Phase 2 enhancements
4. Begin working on BERT model for cultural classification

---

**You now have a functional Knowledge Graph! 🎉**
