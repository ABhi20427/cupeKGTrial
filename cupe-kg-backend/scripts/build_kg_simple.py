"""
Simple Knowledge Graph Builder (Windows-compatible)
"""

from neo4j import GraphDatabase
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import Config
from data.locations import get_expanded_locations

class HeritageKGBuilder:
    def __init__(self):
        self.driver = GraphDatabase.driver(
            Config.NEO4J_URI,
            auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD)
        )
        self.locations = get_expanded_locations()

    def close(self):
        self.driver.close()

    def clear_database(self):
        with self.driver.session() as session:
            session.run("MATCH (n) DETACH DELETE n")
            print("[OK] Database cleared")

    def create_location_nodes(self):
        with self.driver.session() as session:
            for loc in self.locations:
                session.run("""
                    CREATE (l:Location {
                        id: $id,
                        name: $name,
                        description: $description,
                        category: $category,
                        history: $history,
                        period: $period,
                        dynasty: $dynasty,
                        lat: $lat,
                        lng: $lng
                    })
                """,
                    id=loc['id'],
                    name=loc['name'],
                    description=loc['description'],
                    category=loc['category'],
                    history=loc['history'],
                    period=loc['period'],
                    dynasty=loc['dynasty'],
                    lat=loc['coordinates']['lat'],
                    lng=loc['coordinates']['lng']
                )

                for fact in loc.get('culturalFacts', []):
                    session.run("""
                        MATCH (l:Location {id: $loc_id})
                        CREATE (f:CulturalFact {text: $fact})
                        CREATE (l)-[:HAS_CULTURAL_FACT]->(f)
                    """, loc_id=loc['id'], fact=fact)

                for legend in loc.get('legends', []):
                    session.run("""
                        MATCH (l:Location {id: $loc_id})
                        CREATE (leg:Legend {
                            title: $title,
                            description: $description
                        })
                        CREATE (l)-[:HAS_LEGEND]->(leg)
                    """,
                        loc_id=loc['id'],
                        title=legend['title'],
                        description=legend['description']
                    )

                for tag in loc.get('tags', []):
                    session.run("""
                        MERGE (t:Tag {name: $tag})
                        WITH t
                        MATCH (l:Location {id: $loc_id})
                        CREATE (l)-[:TAGGED_AS]->(t)
                    """, loc_id=loc['id'], tag=tag)

                print(f"[OK] Created location: {loc['name']}")

    def create_dynasty_nodes(self):
        with self.driver.session() as session:
            dynasties = set()
            for loc in self.locations:
                if loc.get('dynasty'):
                    dynasties.add(loc['dynasty'])

            for dynasty in dynasties:
                session.run("MERGE (d:Dynasty {name: $name})", name=dynasty)

            for loc in self.locations:
                if loc.get('dynasty'):
                    session.run("""
                        MATCH (l:Location {id: $loc_id})
                        MATCH (d:Dynasty {name: $dynasty})
                        CREATE (l)-[:BELONGS_TO_DYNASTY]->(d)
                    """, loc_id=loc['id'], dynasty=loc['dynasty'])

            print(f"[OK] Created {len(dynasties)} dynasty nodes")

    def create_category_nodes(self):
        with self.driver.session() as session:
            categories = set(loc['category'] for loc in self.locations)

            for category in categories:
                session.run("MERGE (c:Category {name: $name})", name=category)

            for loc in self.locations:
                session.run("""
                    MATCH (l:Location {id: $loc_id})
                    MATCH (c:Category {name: $category})
                    CREATE (l)-[:OF_CATEGORY]->(c)
                """, loc_id=loc['id'], category=loc['category'])

            print(f"[OK] Created {len(categories)} category nodes")

    def create_relationships(self):
        with self.driver.session() as session:
            session.run("""
                MATCH (l1:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty)<-[:BELONGS_TO_DYNASTY]-(l2:Location)
                WHERE l1.id < l2.id
                CREATE (l1)-[:SHARES_DYNASTY {dynasty: d.name}]->(l2)
            """)
            print("[OK] Created same dynasty relationships")

            session.run("""
                MATCH (l1:Location)-[:OF_CATEGORY]->(c:Category)<-[:OF_CATEGORY]-(l2:Location)
                WHERE l1.id < l2.id
                CREATE (l1)-[:SAME_CATEGORY {category: c.name}]->(l2)
            """)
            print("[OK] Created same category relationships")

            session.run("""
                MATCH (l1:Location)-[:TAGGED_AS]->(t:Tag)<-[:TAGGED_AS]-(l2:Location)
                WHERE l1.id < l2.id
                WITH l1, l2, COUNT(t) as sharedTags, COLLECT(t.name) as tags
                WHERE sharedTags > 0
                CREATE (l1)-[:SHARES_TAGS {count: sharedTags, tags: tags}]->(l2)
            """)
            print("[OK] Created shared tags relationships")

            session.run("""
                MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
                WHERE t.name CONTAINS 'UNESCO'
                WITH COLLECT(l) as unescoSites
                UNWIND unescoSites as l1
                UNWIND unescoSites as l2
                WITH l1, l2
                WHERE l1.id < l2.id
                CREATE (l1)-[:FELLOW_UNESCO_SITE]->(l2)
            """)
            print("[OK] Created UNESCO heritage network")

    def print_statistics(self):
        with self.driver.session() as session:
            result = session.run("""
                MATCH (n)
                RETURN labels(n)[0] as label, COUNT(n) as count
                ORDER BY count DESC
            """)

            print("\n" + "="*60)
            print("KNOWLEDGE GRAPH STATISTICS")
            print("="*60)
            for record in result:
                print(f"  {record['label']}: {record['count']}")

            result = session.run("""
                MATCH ()-[r]->()
                RETURN type(r) as relType, COUNT(r) as count
                ORDER BY count DESC
            """)

            print("\nRELATIONSHIPS:")
            print("-"*60)
            for record in result:
                print(f"  {record['relType']}: {record['count']}")

            nodes = session.run("MATCH (n) RETURN COUNT(n) as count").single()['count']
            rels = session.run("MATCH ()-[r]->() RETURN COUNT(r) as count").single()['count']

            print("\n" + "="*60)
            print(f"  TOTAL NODES: {nodes}")
            print(f"  TOTAL RELATIONSHIPS: {rels}")
            print("="*60)

    def build_kg(self):
        print("\nBuilding Indian Heritage Knowledge Graph...\n")

        self.clear_database()
        self.create_location_nodes()
        self.create_dynasty_nodes()
        self.create_category_nodes()
        self.create_relationships()
        self.print_statistics()

        print("\n[SUCCESS] Knowledge Graph built successfully!\n")

def main():
    builder = HeritageKGBuilder()
    try:
        builder.build_kg()
    finally:
        builder.close()

if __name__ == "__main__":
    main()
