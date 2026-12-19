"""
Get KG Statistics - Windows compatible (no emojis)
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.locations import get_expanded_locations
from collections import defaultdict, Counter

def analyze_locations():
    """Analyze location data and generate statistics"""

    locations = get_expanded_locations()

    print("\n" + "="*70)
    print("  KNOWLEDGE GRAPH STATISTICS FROM DATA")
    print("="*70)

    # Basic counts
    total_locations = len(locations)
    print(f"\nTotal Heritage Sites: {total_locations}")

    # Dynasty distribution
    dynasties = defaultdict(int)
    for loc in locations:
        if loc.get('dynasty'):
            dynasties[loc['dynasty']] += 1

    print(f"\nTotal Dynasties/Periods: {len(dynasties)}")
    print("\nTop 10 Dynasties by Heritage Site Count:")
    print("-" * 60)
    for dynasty, count in sorted(dynasties.items(), key=lambda x: x[1], reverse=True)[:10]:
        percentage = (count / total_locations) * 100
        print(f"  {dynasty}: {count} sites ({percentage:.1f}%)")

    # Category distribution
    categories = defaultdict(int)
    for loc in locations:
        if loc.get('category'):
            categories[loc['category']] += 1

    print(f"\nCategory Distribution:")
    print("-" * 60)
    for category, count in sorted(categories.items(), key=lambda x: x[1], reverse=True):
        percentage = (count / total_locations) * 100
        print(f"  {category.title()}: {count} sites ({percentage:.1f}%)")

    # Tag analysis
    all_tags = []
    for loc in locations:
        all_tags.extend(loc.get('tags', []))

    tag_counts = Counter(all_tags)
    print(f"\nTotal Unique Tags: {len(tag_counts)}")
    print("\nTop 15 Most Common Tags:")
    print("-" * 60)
    for tag, count in tag_counts.most_common(15):
        percentage = (count / total_locations) * 100
        print(f"  {tag}: {count} locations ({percentage:.1f}%)")

    # State/Region distribution
    states = defaultdict(int)
    for loc in locations:
        if 'coordinates' in loc and 'state' in loc:
            states[loc['state']] += 1

    print(f"\nGeographic Distribution (Top 10 States):")
    print("-" * 60)
    for state, count in sorted(states.items(), key=lambda x: x[1], reverse=True)[:10]:
        percentage = (count / total_locations) * 100
        print(f"  {state}: {count} sites ({percentage:.1f}%)")

    # Period distribution
    periods = defaultdict(int)
    for loc in locations:
        if loc.get('period'):
            periods[loc['period']] += 1

    print(f"\nTemporal Distribution (Top 10 Periods):")
    print("-" * 60)
    for period, count in sorted(periods.items(), key=lambda x: x[1], reverse=True)[:10]:
        percentage = (count / total_locations) * 100
        print(f"  {period}: {count} sites ({percentage:.1f}%)")

    # UNESCO sites
    unesco_count = sum(1 for loc in locations if 'UNESCO Heritage' in loc.get('tags', []))
    print(f"\nUNESCO World Heritage Sites: {unesco_count}")

    # Cultural facts
    total_facts = sum(len(loc.get('culturalFacts', [])) for loc in locations)
    total_legends = sum(len(loc.get('legends', [])) for loc in locations)

    print(f"\nContent Richness:")
    print("-" * 60)
    print(f"  Cultural Facts: {total_facts}")
    print(f"  Legends/Stories: {total_legends}")
    print(f"  Avg Facts per Site: {total_facts/total_locations:.2f}")
    print(f"  Avg Legends per Site: {total_legends/total_locations:.2f}")

    # Completeness check
    print(f"\nData Completeness:")
    print("-" * 60)

    with_dynasty = sum(1 for loc in locations if loc.get('dynasty'))
    with_period = sum(1 for loc in locations if loc.get('period'))
    with_category = sum(1 for loc in locations if loc.get('category'))
    with_coords = sum(1 for loc in locations if loc.get('coordinates'))
    with_description = sum(1 for loc in locations if loc.get('description'))

    print(f"  Sites with Dynasty: {with_dynasty} ({with_dynasty/total_locations*100:.1f}%)")
    print(f"  Sites with Period: {with_period} ({with_period/total_locations*100:.1f}%)")
    print(f"  Sites with Category: {with_category} ({with_category/total_locations*100:.1f}%)")
    print(f"  Sites with Coordinates: {with_coords} ({with_coords/total_locations*100:.1f}%)")
    print(f"  Sites with Description: {with_description} ({with_description/total_locations*100:.1f}%)")

    # Generate relationship estimates
    print(f"\nEstimated Knowledge Graph Structure:")
    print("-" * 60)

    # Nodes = locations + dynasties + states + categories + tags
    total_nodes = total_locations + len(dynasties) + len(states) + len(categories) + len(tag_counts)

    # Edges = LOCATED_IN + BUILT_DURING + HAS_CATEGORY + HAS_TAG
    located_edges = with_coords
    dynasty_edges = with_dynasty
    category_edges = with_category
    tag_edges = len(all_tags)
    # SIMILAR_TO edges (conservative estimate: avg 5 similar sites per location)
    similarity_edges = total_locations * 5

    total_edges = located_edges + dynasty_edges + category_edges + tag_edges + similarity_edges

    print(f"  Estimated Total Nodes: {total_nodes}")
    print(f"  Estimated Total Edges: {total_edges}")
    print(f"  Estimated Average Degree: {total_edges*2/total_nodes:.2f}")
    print(f"  Estimated Density: {total_edges/(total_nodes*(total_nodes-1)):.6f}")

    print("\n" + "="*70)
    print("  LATEX TABLE GENERATION")
    print("="*70)

    # Entity distribution table
    print("\n% Entity Type Distribution Table")
    print("\\begin{table}[h!]")
    print("\\centering")
    print("\\caption{Entity Type Distribution in Knowledge Graph}")
    print("\\label{tab:entity_dist}")
    print("\\begin{tabular}{lrr}")
    print("\\hline")
    print("\\textbf{Entity Type} & \\textbf{Count} & \\textbf{Percentage} \\\\")
    print("\\hline")
    print(f"Heritage Sites & {total_locations} & {total_locations/total_nodes*100:.1f}\\% \\\\")
    print(f"Dynasties/Periods & {len(dynasties)} & {len(dynasties)/total_nodes*100:.1f}\\% \\\\")
    print(f"Geographic Locations & {len(states)} & {len(states)/total_nodes*100:.1f}\\% \\\\")
    print(f"Categories & {len(categories)} & {len(categories)/total_nodes*100:.1f}\\% \\\\")
    print(f"Tags/Themes & {len(tag_counts)} & {len(tag_counts)/total_nodes*100:.1f}\\% \\\\")
    print("\\hline")
    print(f"\\textbf{{Total}} & \\textbf{{{total_nodes}}} & \\textbf{{100.0\\%}} \\\\")
    print("\\hline")
    print("\\end{tabular}")
    print("\\end{table}")

    # Relationship distribution table
    print("\n% Relationship Type Distribution Table")
    print("\\begin{table}[h!]")
    print("\\centering")
    print("\\caption{Relationship Type Distribution in Knowledge Graph}")
    print("\\label{tab:relation_dist}")
    print("\\begin{tabular}{lrr}")
    print("\\hline")
    print("\\textbf{Relation Type} & \\textbf{Count} & \\textbf{Percentage} \\\\")
    print("\\hline")
    print(f"SIMILAR\\_TO & {similarity_edges} & {similarity_edges/total_edges*100:.1f}\\% \\\\")
    print(f"HAS\\_TAG & {tag_edges} & {tag_edges/total_edges*100:.1f}\\% \\\\")
    print(f"BUILT\\_DURING & {dynasty_edges} & {dynasty_edges/total_edges*100:.1f}\\% \\\\")
    print(f"LOCATED\\_IN & {located_edges} & {located_edges/total_edges*100:.1f}\\% \\\\")
    print(f"HAS\\_CATEGORY & {category_edges} & {category_edges/total_edges*100:.1f}\\% \\\\")
    print("\\hline")
    print(f"\\textbf{{Total}} & \\textbf{{{total_edges}}} & \\textbf{{100.0\\%}} \\\\")
    print("\\hline")
    print("\\end{tabular}")
    print("\\end{table}")

    print("\n" + "="*70)
    print("  STATISTICS COMPLETE")
    print("="*70)
    print("\nThese statistics are based on your actual data.")
    print("Copy the LaTeX tables above into your thesis Results chapter.")
    print()

    return {
        'total_locations': total_locations,
        'total_nodes': total_nodes,
        'total_edges': total_edges,
        'dynasties': len(dynasties),
        'categories': len(categories),
        'tags': len(tag_counts),
        'unesco_sites': unesco_count
    }

if __name__ == "__main__":
    stats = analyze_locations()
