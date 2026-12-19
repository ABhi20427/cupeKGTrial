"""
Enhanced Knowledge Graph Builder for Indian Heritage Sites
Builds a rich KG from existing location data with multiple entity types and relationships
"""

from neo4j import GraphDatabase
import sys
import os

# Add parent directory to path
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
        """Clear all existing data"""
        with self.driver.session() as session:
            session.run("MATCH (n) DETACH DELETE n")
            print("✓ Database cleared")

    def create_location_nodes(self):
        """Create Location nodes with all properties"""
        with self.driver.session() as session:
            for loc in self.locations:
                # Create location node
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

                # Create cultural facts
                for fact in loc.get('culturalFacts', []):
                    session.run("""
                        MATCH (l:Location {id: $loc_id})
                        CREATE (f:CulturalFact {text: $fact})
                        CREATE (l)-[:HAS_CULTURAL_FACT]->(f)
                    """, loc_id=loc['id'], fact=fact)

                # Create legends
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

                # Create tags
                for tag in loc.get('tags', []):
                    session.run("""
                        MERGE (t:Tag {name: $tag})
                        WITH t
                        MATCH (l:Location {id: $loc_id})
                        CREATE (l)-[:TAGGED_AS]->(t)
                    """, loc_id=loc['id'], tag=tag)

                print(f"✓ Created location: {loc['name']}")

    def create_dynasty_nodes(self):
        """Create Dynasty nodes and link locations"""
        with self.driver.session() as session:
            # Get unique dynasties
            dynasties = set()
            for loc in self.locations:
                if loc.get('dynasty'):
                    dynasties.add(loc['dynasty'])

            # Create dynasty nodes
            for dynasty in dynasties:
                session.run("""
                    MERGE (d:Dynasty {name: $name})
                """, name=dynasty)

            # Link locations to dynasties
            for loc in self.locations:
                if loc.get('dynasty'):
                    session.run("""
                        MATCH (l:Location {id: $loc_id})
                        MATCH (d:Dynasty {name: $dynasty})
                        CREATE (l)-[:BELONGS_TO_DYNASTY]->(d)
                    """, loc_id=loc['id'], dynasty=loc['dynasty'])

            print(f"✓ Created {len(dynasties)} dynasty nodes")

    def create_category_nodes(self):
        """Create Category nodes"""
        with self.driver.session() as session:
            categories = set(loc['category'] for loc in self.locations)

            for category in categories:
                session.run("""
                    MERGE (c:Category {name: $name})
                """, name=category)

            for loc in self.locations:
                session.run("""
                    MATCH (l:Location {id: $loc_id})
                    MATCH (c:Category {name: $category})
                    CREATE (l)-[:OF_CATEGORY]->(c)
                """, loc_id=loc['id'], category=loc['category'])

            print(f"✓ Created {len(categories)} category nodes")

    def create_relationships(self):
        """Create relationships between locations"""
        with self.driver.session() as session:
            # Same dynasty relationships
            session.run("""
                MATCH (l1:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty)<-[:BELONGS_TO_DYNASTY]-(l2:Location)
                WHERE l1.id < l2.id
                CREATE (l1)-[:SHARES_DYNASTY {dynasty: d.name}]->(l2)
            """)
            print("✓ Created same dynasty relationships")

            # Same category relationships
            session.run("""
                MATCH (l1:Location)-[:OF_CATEGORY]->(c:Category)<-[:OF_CATEGORY]-(l2:Location)
                WHERE l1.id < l2.id
                CREATE (l1)-[:SAME_CATEGORY {category: c.name}]->(l2)
            """)
            print("✓ Created same category relationships")

            # Shared tags relationships
            session.run("""
                MATCH (l1:Location)-[:TAGGED_AS]->(t:Tag)<-[:TAGGED_AS]-(l2:Location)
                WHERE l1.id < l2.id
                WITH l1, l2, COUNT(t) as sharedTags, COLLECT(t.name) as tags
                WHERE sharedTags > 0
                CREATE (l1)-[:SHARES_TAGS {count: sharedTags, tags: tags}]->(l2)
            """)
            print("✓ Created shared tags relationships")

            # UNESCO heritage sites network
            session.run("""
                MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
                WHERE t.name CONTAINS 'UNESCO'
                WITH COLLECT(l) as unescoSites
                UNWIND unescoSites as l1
                UNWIND unescoSites as l2
                WHERE l1.id < l2.id
                CREATE (l1)-[:FELLOW_UNESCO_SITE]->(l2)
            """)
            print("✓ Created UNESCO heritage network")

    def create_time_period_analysis(self):
        """Extract and create time period nodes"""
        with self.driver.session() as session:
            # Create period nodes (simplified - you can enhance this)
            for loc in self.locations:
                if loc.get('period'):
                    # Extract century or era from period
                    period_str = loc['period']

                    # Try to extract century
                    if 'century' in period_str.lower():
                        # Extract like "7th century", "12th century"
                        import re
                        centuries = re.findall(r'(\d+(?:st|nd|rd|th)\s+century)', period_str, re.IGNORECASE)
                        for century in centuries:
                            session.run("""
                                MERGE (p:TimePeriod {name: $period})
                                WITH p
                                MATCH (l:Location {id: $loc_id})
                                CREATE (l)-[:BUILT_IN_PERIOD]->(p)
                            """, period=century, loc_id=loc['id'])

            print("✓ Created time period nodes")

    def build_kg(self):
        """Main build process"""
        print("\n🏗️  Building Indian Heritage Knowledge Graph...\n")

        # Clear existing data
        self.clear_database()

        # Build KG
        self.create_location_nodes()
        self.create_dynasty_nodes()
        self.create_category_nodes()
        self.create_time_period_analysis()
        self.create_relationships()

        # Print statistics
        self.print_statistics()

        print("\n✅ Knowledge Graph built successfully!\n")

    def print_statistics(self):
        """Print KG statistics"""
        with self.driver.session() as session:
            # Count nodes by type
            result = session.run("""
                MATCH (n)
                RETURN labels(n)[0] as label, COUNT(n) as count
                ORDER BY count DESC
            """)

            print("\n📊 Knowledge Graph Statistics:")
            print("-" * 40)
            for record in result:
                print(f"  {record['label']}: {record['count']}")

            # Count relationships
            result = session.run("""
                MATCH ()-[r]->()
                RETURN type(r) as relType, COUNT(r) as count
                ORDER BY count DESC
            """)

            print("\n🔗 Relationships:")
            print("-" * 40)
            for record in result:
                print(f"  {record['relType']}: {record['count']}")

            # Total counts
            nodes = session.run("MATCH (n) RETURN COUNT(n) as count").single()['count']
            rels = session.run("MATCH ()-[r]->() RETURN COUNT(r) as count").single()['count']

            print("\n" + "=" * 40)
            print(f"  TOTAL NODES: {nodes}")
            print(f"  TOTAL RELATIONSHIPS: {rels}")
            print("=" * 40)

def main():
    builder = HeritageKGBuilder()
    try:
        builder.build_kg()
    finally:
        builder.close()

if __name__ == "__main__":
    main()
