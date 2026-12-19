"""
Example queries for the Indian Heritage Knowledge Graph
Shows various insights you can extract from your KG
"""

from neo4j import GraphDatabase
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import Config

class HeritageKGQuerier:
    def __init__(self):
        self.driver = GraphDatabase.driver(
            Config.NEO4J_URI,
            auth=(Config.NEO4J_USER, Config.NEO4J_PASSWORD)
        )

    def close(self):
        self.driver.close()

    def query_1_mughal_heritage_sites(self):
        """Find all Mughal dynasty heritage sites"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty {name: 'Mughal Empire'})
                RETURN l.name as name, l.period as period, l.category as category
                ORDER BY l.name
            """)

            print("\n🕌 Mughal Heritage Sites:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['name']} ({record['period']}) - {record['category']}")

    def query_2_unesco_network(self):
        """Find UNESCO heritage sites and their connections"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
                WHERE t.name CONTAINS 'UNESCO'
                RETURN l.name as name, l.dynasty as dynasty
                ORDER BY l.name
            """)

            print("\n🌍 UNESCO World Heritage Sites in India:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['name']} ({record['dynasty']})")

    def query_3_related_sites(self):
        """Find sites related to a specific location (e.g., Taj Mahal)"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (taj:Location {id: 'taj-mahal'})-[r]-(related:Location)
                RETURN related.name as name, type(r) as relationship,
                       related.dynasty as dynasty
                LIMIT 10
            """)

            print("\n🔗 Sites Related to Taj Mahal:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['name']} - {record['relationship']} ({record['dynasty']})")

    def query_4_temples_vs_forts(self):
        """Compare religious vs historical sites"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:OF_CATEGORY]->(c:Category)
                WITH c.name as category, COUNT(l) as count
                RETURN category, count
                ORDER BY count DESC
            """)

            print("\n📊 Sites by Category:")
            print("-" * 60)
            for record in result:
                print(f"  {record['category']}: {record['count']} sites")

    def query_5_dynasty_influence(self):
        """Which dynasties have the most heritage sites?"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:BELONGS_TO_DYNASTY]->(d:Dynasty)
                WITH d.name as dynasty, COUNT(l) as siteCount
                RETURN dynasty, siteCount
                ORDER BY siteCount DESC
                LIMIT 10
            """)

            print("\n👑 Top Dynasties by Heritage Sites:")
            print("-" * 60)
            for record in result:
                print(f"  {record['dynasty']}: {record['siteCount']} sites")

    def query_6_cultural_routes(self):
        """Suggest cultural routes based on shared characteristics"""
        with self.driver.session() as session:
            # Buddhist heritage route
            result = session.run("""
                MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
                WHERE t.name = 'Buddhist'
                RETURN l.name as name, l.period as period,
                       l.lat as lat, l.lng as lng
                ORDER BY l.period
            """)

            print("\n🛤️  Buddhist Heritage Route:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['name']} ({record['period']}) - [{record['lat']}, {record['lng']}]")

    def query_7_geographical_clusters(self):
        """Find heritage sites in similar geographical areas"""
        with self.driver.session() as session:
            # Sites near Delhi (simplified)
            result = session.run("""
                MATCH (l:Location)
                WHERE l.lat > 28 AND l.lat < 29 AND l.lng > 77 AND l.lng < 78
                RETURN l.name as name, l.category as category
            """)

            print("\n📍 Heritage Sites in Delhi Region:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['name']} ({record['category']})")

    def query_8_legends_analysis(self):
        """Analyze legends and stories"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:HAS_LEGEND]->(leg:Legend)
                RETURN l.name as location, leg.title as legend,
                       SIZE(leg.description) as storyLength
                ORDER BY storyLength DESC
                LIMIT 5
            """)

            print("\n📜 Top Legends by Story Length:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['location']}: \"{record['legend']}\"")

    def query_9_tag_popularity(self):
        """Which tags/themes are most common?"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (l:Location)-[:TAGGED_AS]->(t:Tag)
                WITH t.name as tag, COUNT(l) as locations
                RETURN tag, locations
                ORDER BY locations DESC
                LIMIT 10
            """)

            print("\n🏷️  Most Popular Heritage Themes:")
            print("-" * 60)
            for record in result:
                print(f"  {record['tag']}: {record['locations']} locations")

    def query_10_recommendation_engine(self):
        """Recommend sites based on user interest (e.g., visited Hampi)"""
        with self.driver.session() as session:
            result = session.run("""
                MATCH (visited:Location {id: 'hampi'})
                MATCH (visited)-[:SHARES_TAGS]->(similar:Location)
                WHERE visited.id <> similar.id
                RETURN DISTINCT similar.name as recommendation,
                       similar.category as category,
                       similar.dynasty as dynasty
                LIMIT 5
            """)

            print("\n💡 If you liked Hampi, you might also like:")
            print("-" * 60)
            for record in result:
                print(f"  • {record['recommendation']} ({record['dynasty']}) - {record['category']}")

    def run_all_queries(self):
        """Run all example queries"""
        print("\n" + "=" * 70)
        print("  INDIAN HERITAGE KNOWLEDGE GRAPH - QUERY EXAMPLES")
        print("=" * 70)

        self.query_1_mughal_heritage_sites()
        self.query_2_unesco_network()
        self.query_3_related_sites()
        self.query_4_temples_vs_forts()
        self.query_5_dynasty_influence()
        self.query_6_cultural_routes()
        self.query_7_geographical_clusters()
        self.query_8_legends_analysis()
        self.query_9_tag_popularity()
        self.query_10_recommendation_engine()

        print("\n" + "=" * 70)
        print("  Query examples completed!")
        print("=" * 70 + "\n")

def main():
    querier = HeritageKGQuerier()
    try:
        querier.run_all_queries()
    finally:
        querier.close()

if __name__ == "__main__":
    main()
