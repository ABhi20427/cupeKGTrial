"""
Quick test script to verify KG is working
"""

from neo4j import GraphDatabase
from config import Config

def test_connection():
    """Test Neo4j connection"""
    try:
        driver = GraphDatabase.driver(
            Config.NEO4J_URI,
            auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD)
        )
        driver.verify_connectivity()
        print("✅ Neo4j connection successful!")
        driver.close()
        return True
    except Exception as e:
        print(f"❌ Neo4j connection failed: {e}")
        print("\nTroubleshooting:")
        print("1. Make sure Neo4j Desktop is running")
        print("2. Check Neo4j is accessible at http://localhost:7474")
        print("3. Verify credentials in config.py")
        return False

def test_kg_exists():
    """Test if KG has been built"""
    try:
        driver = GraphDatabase.driver(
            Config.NEO4J_URI,
            auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD)
        )

        with driver.session() as session:
            # Count nodes
            result = session.run("MATCH (n) RETURN COUNT(n) as count")
            node_count = result.single()['count']

            # Count relationships
            result = session.run("MATCH ()-[r]->() RETURN COUNT(r) as count")
            rel_count = result.single()['count']

            if node_count > 0:
                print(f"✅ Knowledge Graph exists!")
                print(f"   Nodes: {node_count}")
                print(f"   Relationships: {rel_count}")
                driver.close()
                return True
            else:
                print("❌ Knowledge Graph is empty")
                print("\nRun this to build KG:")
                print("   python scripts/build_kg_enhanced.py")
                driver.close()
                return False

    except Exception as e:
        print(f"❌ Error checking KG: {e}")
        return False

def test_sample_query():
    """Test a sample query"""
    try:
        driver = GraphDatabase.driver(
            Config.NEO4J_URI,
            auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD)
        )

        with driver.session() as session:
            # Find some locations
            result = session.run("""
                MATCH (l:Location)
                RETURN l.name as name
                LIMIT 5
            """)

            locations = [record['name'] for record in result]

            if locations:
                print(f"✅ Sample query works!")
                print(f"   Found locations: {', '.join(locations)}")
                driver.close()
                return True
            else:
                print("❌ No locations found")
                driver.close()
                return False

    except Exception as e:
        print(f"❌ Query failed: {e}")
        return False

def main():
    print("\n" + "="*60)
    print("  TESTING INDIAN HERITAGE KNOWLEDGE GRAPH")
    print("="*60 + "\n")

    # Test 1: Connection
    print("Test 1: Neo4j Connection")
    if not test_connection():
        print("\n⚠️  Fix connection issues before proceeding\n")
        return

    print()

    # Test 2: KG exists
    print("Test 2: Knowledge Graph Status")
    if not test_kg_exists():
        print("\n⚠️  Build the KG first\n")
        return

    print()

    # Test 3: Query works
    print("Test 3: Sample Query")
    test_sample_query()

    print("\n" + "="*60)
    print("  ALL TESTS COMPLETED!")
    print("="*60)
    print("\nNext steps:")
    print("1. Run queries: python scripts/kg_query_examples.py")
    print("2. Visualize: Open http://localhost:7474 in browser")
    print("3. Explore: Try custom Cypher queries")
    print()

if __name__ == "__main__":
    main()
