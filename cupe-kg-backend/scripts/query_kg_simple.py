"""
Simple KG Query Examples (Windows-compatible)
"""

from neo4j import GraphDatabase
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import Config

driver = GraphDatabase.driver(Config.NEO4J_URI, auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD))

print("\n" + "="*60)
print("INDIAN HERITAGE KNOWLEDGE GRAPH - QUERY EXAMPLES")
print("="*60)

with driver.session() as session:
    # Query 1: Mughal sites
    print("\n1. Mughal Heritage Sites:")
    print("-"*60)
    result = session.run("""
        MATCH (l:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty {name: 'Mughal Empire'})
        RETURN l.name as name, l.period as period
    """)
    for record in result:
        print(f"  - {record['name']} ({record['period']})")

    # Query 2: UNESCO sites
    print("\n2. UNESCO World Heritage Sites:")
    print("-"*60)
    result = session.run("""
        MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
        WHERE t.name CONTAINS 'UNESCO'
        RETURN l.name as name, l.dynasty as dynasty
        LIMIT 10
    """)
    for record in result:
        print(f"  - {record['name']} ({record['dynasty']})")

    # Query 3: Related to Taj Mahal
    print("\n3. Sites Related to Taj Mahal:")
    print("-"*60)
    result = session.run("""
        MATCH (taj:Location {id: 'taj-mahal'})-[r]-(related:Location)
        RETURN DISTINCT related.name as name, type(r) as relationship
        LIMIT 5
    """)
    for record in result:
        print(f"  - {record['name']} [{record['relationship']}]")

    # Query 4: Religious sites
    print("\n4. Religious Heritage Sites:")
    print("-"*60)
    result = session.run("""
        MATCH (l:Location)-[:OF_CATEGORY]->(c:Category {name: 'religious'})
        RETURN l.name as name
        LIMIT 10
    """)
    for record in result:
        print(f"  - {record['name']}")

    # Query 5: Dynasty counts
    print("\n5. Top Dynasties by Heritage Sites:")
    print("-"*60)
    result = session.run("""
        MATCH (l:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty)
        WITH d.name as dynasty, COUNT(l) as count
        RETURN dynasty, count
        ORDER BY count DESC
        LIMIT 10
    """)
    for record in result:
        print(f"  {record['dynasty']}: {record['count']} sites")

    # Query 6: Tag popularity
    print("\n6. Most Popular Tags:")
    print("-"*60)
    result = session.run("""
        MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
        WITH t.name as tag, COUNT(l) as count
        RETURN tag, count
        ORDER BY count DESC
        LIMIT 10
    """)
    for record in result:
        print(f"  {record['tag']}: {record['count']} locations")

    # Query 7: Recommendations
    print("\n7. If you liked Hampi, you might like:")
    print("-"*60)
    result = session.run("""
        MATCH (hampi:Location {id: 'hampi'})-[:SHARES_TAGS]-(similar:Location)
        RETURN DISTINCT similar.name as name, similar.category as category
        LIMIT 5
    """)
    for record in result:
        print(f"  - {record['name']} ({record['category']})")

print("\n" + "="*60)
print("QUERY EXAMPLES COMPLETED!")
print("="*60)
print("\nNext: Open http://localhost:7474 to visualize the graph!")
print()

driver.close()
