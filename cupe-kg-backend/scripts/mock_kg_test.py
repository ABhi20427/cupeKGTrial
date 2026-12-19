"""
Mock Knowledge Graph - Test without Neo4j
Demonstrates KG concepts using in-memory data structures
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.locations import get_expanded_locations
from collections import defaultdict

class MockKnowledgeGraph:
    def __init__(self):
        self.locations = get_expanded_locations()
        self.dynasties = defaultdict(list)
        self.categories = defaultdict(list)
        self.tags = defaultdict(list)
        self._build_indexes()

    def _build_indexes(self):
        """Build indexes for quick lookups"""
        for loc in self.locations:
            # Index by dynasty
            if loc.get('dynasty'):
                self.dynasties[loc['dynasty']].append(loc)

            # Index by category
            self.categories[loc['category']].append(loc)

            # Index by tags
            for tag in loc.get('tags', []):
                self.tags[tag].append(loc)

    def get_location_by_id(self, loc_id):
        """Find location by ID"""
        for loc in self.locations:
            if loc['id'] == loc_id:
                return loc
        return None

    def find_by_dynasty(self, dynasty_name):
        """Find all locations from a dynasty"""
        return self.dynasties.get(dynasty_name, [])

    def find_by_category(self, category):
        """Find all locations by category"""
        return self.categories.get(category, [])

    def find_by_tag(self, tag):
        """Find all locations with a tag"""
        return self.tags.get(tag, [])

    def find_related(self, loc_id):
        """Find locations related to given location"""
        loc = self.get_location_by_id(loc_id)
        if not loc:
            return []

        related = []

        # Same dynasty
        if loc.get('dynasty'):
            for other in self.dynasties[loc['dynasty']]:
                if other['id'] != loc_id:
                    related.append({
                        'location': other,
                        'relationship': 'SAME_DYNASTY',
                        'reason': loc['dynasty']
                    })

        # Shared tags
        for tag in loc.get('tags', []):
            for other in self.tags[tag]:
                if other['id'] != loc_id and other not in [r['location'] for r in related]:
                    related.append({
                        'location': other,
                        'relationship': 'SHARES_TAG',
                        'reason': tag
                    })

        return related[:10]  # Limit to 10

    def get_stats(self):
        """Get KG statistics"""
        return {
            'total_locations': len(self.locations),
            'total_dynasties': len(self.dynasties),
            'total_categories': len(self.categories),
            'total_tags': len(self.tags),
            'total_cultural_facts': sum(len(loc.get('culturalFacts', [])) for loc in self.locations),
            'total_legends': sum(len(loc.get('legends', [])) for loc in self.locations)
        }

def demo_queries(kg):
    """Run demo queries"""

    print("\n" + "="*70)
    print("  MOCK KNOWLEDGE GRAPH DEMO (No Neo4j Required!)")
    print("="*70)

    # Query 1: Mughal sites
    print("\n🕌 Mughal Heritage Sites:")
    print("-" * 60)
    mughal_sites = kg.find_by_dynasty('Mughal Empire')
    for site in mughal_sites[:5]:
        print(f"  • {site['name']} ({site['period']})")

    # Query 2: UNESCO sites
    print("\n🌍 UNESCO World Heritage Sites:")
    print("-" * 60)
    unesco_sites = kg.find_by_tag('UNESCO Heritage')
    for site in unesco_sites[:5]:
        print(f"  • {site['name']} ({site['dynasty']})")

    # Query 3: Religious sites
    print("\n🛕 Religious Heritage Sites:")
    print("-" * 60)
    religious_sites = kg.find_by_category('religious')
    for site in religious_sites[:5]:
        print(f"  • {site['name']} - {site['dynasty']}")

    # Query 4: Related to Taj Mahal
    print("\n🔗 Sites Related to Taj Mahal:")
    print("-" * 60)
    related = kg.find_related('taj-mahal')
    for item in related[:5]:
        loc = item['location']
        print(f"  • {loc['name']} - {item['relationship']} ({item['reason']})")

    # Query 5: Buddhist heritage
    print("\n🛤️  Buddhist Heritage Trail:")
    print("-" * 60)
    buddhist_sites = kg.find_by_tag('Buddhist')
    for site in buddhist_sites:
        coords = site['coordinates']
        print(f"  • {site['name']} - [{coords['lat']}, {coords['lng']}]")

    # Query 6: Dynasty influence
    print("\n👑 Top Dynasties by Heritage Sites:")
    print("-" * 60)
    dynasty_counts = [(d, len(locs)) for d, locs in kg.dynasties.items()]
    dynasty_counts.sort(key=lambda x: x[1], reverse=True)
    for dynasty, count in dynasty_counts[:10]:
        print(f"  {dynasty}: {count} sites")

    # Query 7: Tag popularity
    print("\n🏷️  Most Popular Heritage Themes:")
    print("-" * 60)
    tag_counts = [(tag, len(locs)) for tag, locs in kg.tags.items()]
    tag_counts.sort(key=lambda x: x[1], reverse=True)
    for tag, count in tag_counts[:10]:
        print(f"  {tag}: {count} locations")

    # Stats
    print("\n📊 Knowledge Graph Statistics:")
    print("-" * 60)
    stats = kg.get_stats()
    for key, value in stats.items():
        print(f"  {key.replace('_', ' ').title()}: {value}")

    # Recommendations
    print("\n💡 Recommendation Example:")
    print("-" * 60)
    print("  If you visited Hampi, you might also like:")
    related_hampi = kg.find_related('hampi')
    for item in related_hampi[:5]:
        loc = item['location']
        print(f"    • {loc['name']} ({loc['category']})")

    print("\n" + "="*70)
    print("  Demo Complete!")
    print("="*70)
    print("\n✅ This proves your data is ready for a real Knowledge Graph!")
    print("📌 Install Neo4j to unlock full graph capabilities:")
    print("   - Graph visualizations")
    print("   - Advanced path queries")
    print("   - Graph algorithms (shortest path, centrality, etc.)")
    print()

def main():
    # Build mock KG
    print("\n🏗️  Building Mock Knowledge Graph from your data...")
    kg = MockKnowledgeGraph()
    print(f"✅ Loaded {len(kg.locations)} locations")

    # Run demos
    demo_queries(kg)

if __name__ == "__main__":
    main()
